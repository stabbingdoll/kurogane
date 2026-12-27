/**
 * Project AI.RI Shirokami (白神 アイリ) — Full-Sentence Living Voice Bank for VoiSona Talk `Ui` (雨衣).
 *
 * PERSONA CONTRACT (Mother-Baseline Synthesis — Zero Translation Layer):
 * Every line below strictly embodies AI.RI's cute, deadpan, razor-sharp, quietly devoted kuudere essence:
 *   1. Origami  — Clipped precision, calm trap detection, quiet loyalty (確認済み / 計算通り / 問題ない / 記録完了)
 *   2. Tsukiko  — Polite desu/masu deadpan tease & subtle pout/blush (……今の、わざとですか？ / 指が滑っただけですよね？ / ちょっとだけ、見直しました)
 *   3. Kanade   — Soft plain form, gentle pauses, sincere understated care (焦らなくていいよ / 無理はしないで / ちゃんと見てるから)
 *   4. Rei      — Serene gravity, sparse words carrying heavy emotional weight (大丈夫 / 記録は、私が守る / 消えないよ)
 *   5. Mashiro  — Sensory/shape intuition, unhurried literal wonder (形、よく見て / きれい / 見抜いたね)
 *
 * HARD BANS:
 *   - ZERO hyperactive cheerleader hype, ZERO corporate phrasing, ZERO robotic tropes
 *   - ZERO em-dashes (— / – / --), ZERO TSML disallowed chars (< > &), ZERO stacked ー
 *   - ZERO stray ASCII or full-width spaces inside Japanese sentences
 *   - Official VoiSona Talk prosody: `、` for natural breath pauses, `。`/`？` endings
 */

import type { AiriOutfitId } from '../types/kanji';
import type { AiriVoiceEmotion } from './airiVoiceDirector';
import type { BuiltinVoiSonaPresetId } from './voisonaPresets';

export interface AiriVoiceLine {
  text: string;
  emotion: AiriVoiceEmotion;
  voisonaPresetId: BuiltinVoiSonaPresetId;
  /** Optional concise Japanese lead for the speech bubble when displayed alongside English coaching. */
  jpLead?: string;
}

const recentPickedByKey = new Map<string, number[]>();

/**
 * Picks a fresh line from a pool while avoiding repeating recent utterances
 * AND favoring shorter, punchier lines during live play (3x weight <= 9 chars,
 * 2x weight 10-14 chars, 1x weight 15+ chars) so crisp reactions fire most often
 * while richer signature lines stay refreshing and rare!
 */
export function pickFreshAiriVoiceLine(
  poolKey: string,
  pool: readonly AiriVoiceLine[],
  seed?: number
): AiriVoiceLine {
  if (pool.length === 0) {
    return {
      text: '異常なし。待機中。',
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    };
  }
  if (pool.length === 1) return pool[0];
  const recent = recentPickedByKey.get(poolKey) ?? [];
  const windowSize = pool.length >= 9 ? 3 : pool.length >= 5 ? 2 : 1;

  const candidates: number[] = [];
  for (let i = 0; i < pool.length; i += 1) {
    if (!recent.includes(i)) candidates.push(i);
  }
  const activeIndices =
    candidates.length > 0 ? candidates : pool.map((_, i) => i);

  let idx: number;
  if (typeof seed === 'number') {
    const raw = Math.abs(Math.floor(seed)) % pool.length;
    idx = !recent.includes(raw)
      ? raw
      : activeIndices[Math.abs(Math.floor(seed)) % activeIndices.length];
  } else {
    // Short-first weighted random so ultra-crisp 1-second lines play most often!
    const weights = activeIndices.map((i) => {
      const len = pool[i].text.length;
      if (len <= 9) return 4.0;
      if (len <= 13) return 2.2;
      if (len <= 17) return 1.0;
      return 0.45;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    idx = activeIndices[activeIndices.length - 1];
    for (let k = 0; k < activeIndices.length; k += 1) {
      r -= weights[k];
      if (r <= 0) {
        idx = activeIndices[k];
        break;
      }
    }
  }

  const nextRecent = [...recent.filter((v) => v !== idx), idx].slice(-windowSize);
  recentPickedByKey.set(poolKey, nextRecent);
  return pool[idx];
}

/**
 * Derives a crisp, display-ready Japanese lead line for AI.RI's speech bubble
 * so what the learner reads always mirrors what VoiSona Ui actually speaks.
 */
export function getAiriVoiceLineLead(line: AiriVoiceLine): string {
  if (line.jpLead) return line.jpLead;
  const firstClause = line.text.match(/^.{1,18}[。？！]/);
  return firstClause ? `「${firstClause[0]}」` : `「${line.text.slice(0, 18)}」`;
}

// =============================================================================
// 1. DIRECT CHIBI TAP / INTERACTION REACTIONS (Short, Fierce-Cute Kuudere!)
// =============================================================================
export const AIRI_CHIBI_TAP_LINES: readonly AiriVoiceLine[] = [
  { text: '……ん？つついた？', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '集中、切るなよ。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '用なら言って。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '……なあに？', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: 'ちゃんと見てるよ。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: '触っても答えは出ない。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '……少し、静かに。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '異常なし。ここにいる。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
  { text: '漢字より、私が気になる？', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '……まあ、いいけど。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: '大丈夫。隣にいるよ。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
  { text: '……少し嬉しい。消して。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '準備完了。次、開け。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '指、また来たね。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
];

// =============================================================================
// 2. OUTFIT SWITCH REACTIONS (All 7 Wardrobes — Crisp Kuudere Delivery)
// =============================================================================
export const AIRI_OUTFIT_VOICE_LINES: Record<AiriOutfitId, readonly AiriVoiceLine[]> = {
  tactical_operator: [
    { text: '換装完了。これが落ち着く。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
    { text: '標準装備。誤差なし。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
    { text: '観測態勢、戻るよ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  ],
  casual_tech: [
    { text: 'ツインテ、動きやすい。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
    { text: '似合う？正直に言って。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
    { text: '軽装でも精度は落ちない。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  ],
  white_dress: [
    { text: '……君が選ぶなら、悪くない。', emotion: 'whisper', voisonaPresetId: 'gentle_care' },
    { text: 'オフの服。あんまり見るな。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
    { text: '静かな白だね。……好き。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
  ],
  cyber_academy: [
    { text: '制服完了。先生役、するよ。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
    { text: 'リボン、曲がってない？', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
    { text: '隣で勉強、悪くないね。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  ],
  midnight_lounge: [
    { text: '深夜モード。あったかいよ。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
    { text: 'もう休む格好だね。', emotion: 'whisper', voisonaPresetId: 'gentle_care' },
    { text: 'お水、手元にある？', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
  ],
  shrine_cyber: [
    { text: '装束、整った。静かに祈る。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
    { text: '視界が澄む。……いくよ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
    { text: '袴、きれいでしょう？', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  ],
  stargazer_coat: [
    { text: '星詠みの外套。光が見える。', emotion: 'happy', voisonaPresetId: 'gentle_care' },
    { text: 'サイドテール、どうかな。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
    { text: '似合うなら、記録しとく。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  ],
};

// =============================================================================
// 3. SELF-INTRODUCTIONS & MODE 1 SESSION OPENINGS (Crisp & Direct — Introduces アイリ!)
// =============================================================================
export const AIRI_SESSION_OPEN_STANDARD: readonly AiriVoiceLine[] = [
  { text: '白神アイリ。準備完了。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: 'アイリです。観測開始。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: 'アイリ接続。……始めよう。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '白神アイリ。今日も記録する。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: 'アイリだよ。待ってた。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: 'アイリです。調子、見せて。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '白神アイリ。盤面展開、どうぞ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

export const AIRI_SESSION_OPEN_CRUCIBLE: readonly AiriVoiceLine[] = [
  { text: '警告！試練開始。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！容赦しない。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！五命。始めろ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '手は抜かない。行くよ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！甘さ禁止。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '逃げ道なし。証明しろ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！アイリ、厳格起動。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '圧力上昇。……怯むな。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
];

export const AIRI_SESSION_OPEN_LATE_NIGHT: readonly AiriVoiceLine[] = [
  { text: 'アイリだよ。もう遅いよ？', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
  { text: '深夜だね。無理するなよ。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
  { text: 'まだ起きてるの？……少しだけ。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
  { text: '白神アイリ。今夜は軽めにね。', emotion: 'whisper', voisonaPresetId: 'late_night_whisper' },
];

export const AIRI_SESSION_OPEN_MORNING: readonly AiriVoiceLine[] = [
  { text: 'おはよう。アイリです。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: 'おはよう。朝の頭、澄んでるね。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: 'おはよう。静かに積み上げよう。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

// =============================================================================
// 3b. IRON CRUCIBLE HEART & SURVIVAL REACTIONS (Blade-Sharp, Instant Impact!)
// =============================================================================
export const AIRI_CRUCIBLE_HEART_CRACKED_LINES: readonly AiriVoiceLine[] = [
  { text: '警告！一命、削れた。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: 'ひびが入った。次。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '削れた。取り返せ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！甘いな。戻せ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '一つ欠けた。焦るな。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '浅いミス。四回で直せ。', emotion: 'normal', voisonaPresetId: 'calm_miss' },
  { text: '警告！止まるな、次。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '損傷確認。視線、戻せ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
];

export const AIRI_CRUCIBLE_LAST_HEART_LINES: readonly AiriVoiceLine[] = [
  { text: '警告！残り一つ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！外すな。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '最後の一灯。集中しろ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '後がない。……撃ち抜け。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！次は即死だ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '残り一撃。隣にいる。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
];

export const AIRI_CRUCIBLE_HEART_RECOVERED_LINES: readonly AiriVoiceLine[] = [
  { text: '修復完了。見事。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '命、戻した。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '一灯再生。見直した。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '四連続。……少し嬉しい。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '誤差なし。粘り勝ち。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: '見事。取り返したね。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
];

// =============================================================================
// 4. HESITATION / IDLE NUDGES (Short, Dry, Never Nagging)
// =============================================================================
export const AIRI_HESITATION_LINES: readonly AiriVoiceLine[] = [
  { text: '固まってるよ。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '焦らなくていい。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: 'ヒント、開く？', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '当てずっぽう禁止。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '一つ、外してみよう。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: '待ってるから、どうぞ。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: '……見てるだけ？', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
];

// =============================================================================
// 5. HINT & DEEP GEMINI VOICES (Ultra-Crisp So Hints Never Drag!)
// =============================================================================
export const AIRI_HINT_SENSE_LINES: readonly AiriVoiceLine[] = [
  { text: '輪郭、整理した。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '構造、確認して。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '品詞で絞れ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '核だけ見ろ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '意味の地図、展開。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

export const AIRI_HINT_SCENE_LINES: readonly AiriVoiceLine[] = [
  { text: '映像、思い浮かべろ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '情景で見ろ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: 'ヒント展開。よく見て。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '形と空気、繋げて。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: '一枚の絵で捉えろ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

export const AIRI_HINT_WORD_LINES: readonly AiriVoiceLine[] = [
  { text: '音で繋げ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '熟語で思い出せ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '声に出してみろ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '音の橋、架けたよ。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: '響きを辿れ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

export const AIRI_HINT_RULE_OUT_LINES: readonly AiriVoiceLine[] = [
  { text: 'ノイズ、消した。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '罠、排除済み。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
  { text: '外れ、切ったよ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '雑音カット。残りに集中。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '甘いわけじゃない。整理。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
];

export const AIRI_HINT_DEEP_LOADING_LINES: readonly AiriVoiceLine[] = [
  { text: '待って。深く読む。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '思考同期中。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '切り口、探してくる。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

export const AIRI_HINT_DEEP_READY_LINES: readonly AiriVoiceLine[] = [
  { text: '解析完了。見ろ。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: '整理できた。どうぞ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: 'これで迷わないはず。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
];

export const AIRI_HINT_EXHAUSTED_LINES: readonly AiriVoiceLine[] = [
  { text: '出し切った。別へ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: 'ルーメン、戻したよ。', emotion: 'normal', voisonaPresetId: 'deadpan_tease' },
];

// =============================================================================
// 6. MASTERY, AURA EVOLUTION, TRACE & LAST-ATTEMPT MILESTONES (Punchy & Earned!)
// =============================================================================
export const AIRI_KANJI_MASTERED_LINES: readonly AiriVoiceLine[] = [
  { text: '習得完了。見事。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '君の字だ。消えない。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '完全定着。……嬉しい。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '記録封印。よくやった。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '見事だ。……見直した。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
];

export const AIRI_AURA_EVOLVED_LINES: readonly AiriVoiceLine[] = [
  { text: '……光が変わった。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '共鳴昇格。見事。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: 'きれい。……誇らしい。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '覚醒確認。いい光だ。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '積み上げが光ったね。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
];

export const AIRI_TRACE_COMPLETE_LINES: readonly AiriVoiceLine[] = [
  { text: '手でも覚えたね。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: '筆順、確認済み。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: 'いい線だ。次へ行こう。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: '綺麗に刻めたよ。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
];

export const AIRI_LAST_ATTEMPT_LINES: readonly AiriVoiceLine[] = [
  { text: '警告！最後だ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！外すな。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '残り一回。決めろ。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
  { text: '警告！よく見て撃て。', emotion: 'alert', voisonaPresetId: 'crucible_alert' },
];

// =============================================================================
// 7. ASK-AI.RI Q&A, CODEX, HISTORY & RANK-UP VOICE LINES
// =============================================================================
export const AIRI_ASK_THINKING_LINES: readonly AiriVoiceLine[] = [
  { text: '確認中。少し待って。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '質問受信。整理する。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '記録と照合中。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

export const AIRI_ASK_READY_LINES: readonly AiriVoiceLine[] = [
  { text: 'まとめた。見て。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '答え、置いたよ。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: '整理完了。どうぞ。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
];

export const AIRI_CODEX_BOOKMARK_LINES: readonly AiriVoiceLine[] = [
  { text: 'しおり、挟んだ。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
  { text: '保管済み。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: '記録したよ。', emotion: 'happy', voisonaPresetId: 'calm_correct' },
];

export const AIRI_HISTORY_OPEN_LINES: readonly AiriVoiceLine[] = [
  { text: '記録、開いたよ。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
  { text: '履歴展開。全部ある。', emotion: 'normal', voisonaPresetId: 'default_deadpan' },
  { text: 'ちゃんと進んでるよ。', emotion: 'normal', voisonaPresetId: 'gentle_care' },
];

export const AIRI_RANK_UP_LINES: readonly AiriVoiceLine[] = [
  { text: '昇格確認。見事。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '到達おめでとう。本物だ。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '……本当に、嬉しいよ。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
  { text: '上の段へ。……誇らしい。', emotion: 'happy', voisonaPresetId: 'rare_praise' },
];

// =============================================================================
// 8. MODE 3 KIWAMI, MODE 4 FUDE DOJO & SPECIALIZED RESCUE FULL SENTENCES
//    Expanded multi-line anti-repeat pools so AI.RI never parrots the same line!
// =============================================================================
export const AIRI_MODE3_PHASE_POOLS = {
  reading: [
    {
      text: '極試験、開始。読みを見極めろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「極試験、開始。」',
    },
    {
      text: '警告！文ごと、読みを斬れ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「文ごと、斬れ。」',
    },
    {
      text: '隣の字を見ろ。音が変わる。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「音が変わる。」',
    },
    {
      text: '警告！熟語の顔、外すな。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「顔、外すな。」',
    },
    {
      text: 'ごまかし禁止。……読め。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「読め。」',
    },
  ],
  stroke: [
    {
      text: '書く番だ。全体の形を置け。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「形を、置け。」',
    },
    {
      text: '下書きなし。……迷わず引け。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「迷わず、引け。」',
    },
    {
      text: '重心、崩すな。一画目どうぞ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「重心、崩すな。」',
    },
    {
      text: '筆致検査。確かな線で、書け。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「筆致検査。」',
    },
  ],
  synthesis: [
    {
      text: '警告！最終検証。補助なし。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「最終検証。」',
    },
    {
      text: '警告！完全無援護。閉じろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「無援護。閉じろ。」',
    },
    {
      text: '最後だ。芯の意味、掴め。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「芯を、掴め。」',
    },
    {
      text: '警告！ヒントなし。……決めろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「決めろ。」',
    },
  ],
  readingLocked: [
    {
      text: '正解。確認済み。次を見ろ。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「確認済み。」',
    },
    {
      text: '誤差なし。……悪くない。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「誤差なし。」',
    },
    {
      text: '計算通り。次、油断するな。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「計算通り。」',
    },
    {
      text: '読み、固定。次の一文へ。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「固定完了。」',
    },
  ],
  readingWrong: [
    {
      text: '急ぎすぎだ。熟語を見ろ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「熟語を見ろ。」',
    },
    {
      text: '違う。隣の字と、合わせろ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「音、ズレた。」',
    },
    {
      text: '不正解。別の読みだ、戻せ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「別の読みだ。」',
    },
    {
      text: '外れ。落ち着いて読み直せ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「読み直せ。」',
    },
  ],
  synthesisWrong: [
    {
      text: '焦点修正。文脈から外れた。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「焦点修正。」',
    },
    {
      text: '惜しい。まだ芯から遠い。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「芯から遠い。」',
    },
    {
      text: '罠だ。響きに引かれるな。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「罠だ。」',
    },
    {
      text: '外れ。文の末尾を見直せ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「文末、見直せ。」',
    },
  ],
  sealed: [
    {
      text: '見事。極の封印、完了した。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
      jpLead: '「封印、完了。」',
    },
    {
      text: '封印成立。……誇らしいよ。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
      jpLead: '「封印成立。」',
    },
    {
      text: '極認定。……見惚れました。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
      jpLead: '「極認定。」',
    },
    {
      text: '消えないぞ。よく閉じた。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
      jpLead: '「よく閉じた。」',
    },
  ],
  missed: [
    {
      text: '惜しい。次で、必ず閉じろ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「次で、閉じろ。」',
    },
    {
      text: '封印見送り。弱点、特定。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「封印見送り。」',
    },
    {
      text: 'わずかに不足。また整えろ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「また、整えろ。」',
    },
    {
      text: '未達成。悔しさ、忘れるな。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「忘れるな。」',
    },
  ],
} as const satisfies Record<string, readonly AiriVoiceLine[]>;

export const AIRI_MODE3_PHASE_LINES = {
  reading: AIRI_MODE3_PHASE_POOLS.reading[0],
  stroke: AIRI_MODE3_PHASE_POOLS.stroke[0],
  synthesis: AIRI_MODE3_PHASE_POOLS.synthesis[0],
  readingLocked: AIRI_MODE3_PHASE_POOLS.readingLocked[0],
  readingWrong: AIRI_MODE3_PHASE_POOLS.readingWrong[0],
  synthesisWrong: AIRI_MODE3_PHASE_POOLS.synthesisWrong[0],
  sealed: AIRI_MODE3_PHASE_POOLS.sealed[0],
  missed: AIRI_MODE3_PHASE_POOLS.missed[0],
} as const;

export const AIRI_FUDE_POOLS = {
  drillStart: [
    {
      text: '反復開始。形、よく見て。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「形、よく見て。」',
    },
    {
      text: '手で覚えろ。……どうぞ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「手で、覚えろ。」',
    },
    {
      text: 'アイリ観測中。丁寧に書け。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「丁寧に、書け。」',
    },
    {
      text: '練習帳、展開。重ねていけ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「重ねていけ。」',
    },
    {
      text: 'まだ練習だ。力を抜いて。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'gentle_care' as BuiltinVoiSonaPresetId,
      jpLead: '……力を抜いて。',
    },
    {
      text: '筆順を刻め。……始めるよ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「筆順を、刻め。」',
    },
  ],
  examStart: [
    { text: '警告！墨流検定。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「墨流検定、開始。」' },
    { text: '警告！記憶で書け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「記憶で、書け。」' },
    { text: '手は抜かない。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「手は抜かない。」' },
    { text: '白紙勝負。引け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「白紙勝負。」' },
    { text: '警告！三振まで。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「三振まで。」' },
    { text: '厳格採点。どうぞ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「厳格採点。」' },
    { text: '警告！証明しろ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「証明しろ。」' },
    { text: 'アイリ監督中。書け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「書け。」' },
  ],
  examStartMeaning: [
    { text: '警告！意味のみ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「意味のみ。」' },
    { text: '意味だけだ。描け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「意味だけ。描け。」' },
    { text: 'お手本なし。組め。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「お手本なし。」' },
    { text: '警告！迷わず書け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「迷わず書け。」' },
    { text: 'この字の顔、出せ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「字の顔、出せ。」' },
    { text: '見せてみろ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「見せてみろ。」' },
    { text: '意味から形へ。三振。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「意味から形へ。」' },
  ],
  examStartHiragana: [
    { text: '警告！かなのみ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「かなのみ。」' },
    { text: '音から書け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「音から、書け。」' },
    { text: '同音異字、注意。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「同音異字、注意。」' },
    { text: '警告！案内ゼロ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「案内ゼロ。」' },
    { text: 'その字か？引け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「本当に、その字？」' },
    { text: '音と形、証明しろ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「証明しろ。」' },
    { text: '読みだけだ。開始。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「読みだけだ。」' },
  ],
  examStartReturning: [
    {
      text: '再検証だ。油断なら落とす。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「油断、禁物。」',
    },
    {
      text: '警告！まだ覚えているか？',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「まだ、覚えてる？」',
    },
    {
      text: '警告！墨を濃くしろ。再戦。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「墨、濃くしろ。」',
    },
    {
      text: '崩すな。……もう一度、証明。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「もう一度、証明。」',
    },
  ],
  backwards: [
    {
      text: '逆だ。左から右、上から下。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「逆だ。」',
    },
    {
      text: '向きが反対。やり直しだ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「向き、反対。」',
    },
    {
      text: '逆方向だ。素直に引けよ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「素直に、引け。」',
    },
    {
      text: '逆走確認。始点を見ろよ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「始点を見ろ。」',
    },
    {
      text: '向き、修正。もう一回だ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「向き、修正。」',
    },
  ],
  wrongOrder: [
    {
      text: '順番が違う。前の画から。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「順番が違う。」',
    },
    {
      text: '早い。骨組みの順を守れ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「順を守れ。」',
    },
    {
      text: '筆順、ズレた。戻せ、次。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「筆順、戻せ。」',
    },
    {
      text: 'その画はまだだ。次、確認。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「まだ、その画じゃない。」',
    },
    {
      text: '近道禁止。正しい順で書け。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「正しい順で。」',
    },
  ],
  examStrike: [
    {
      text: '警告！一打、外れた。立て直せ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「一打、外れた。」',
    },
    {
      text: '警告！減点一。迷うな、戻せ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「減点一、戻せ。」',
    },
    {
      text: '筆が乱れた。次で、斬り直せ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「次で、斬り直せ。」',
    },
    {
      text: '警告！不整合。今の線は忘れろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「不整合、忘れろ。」',
    },
    {
      text: '外れだ。……視線を澄ませて、次。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '……視線、澄ませろ。',
    },
  ],
  examLastStrike: [
    {
      text: '警告！残り一打。絶対に外すな。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「残り一打、外すな。」',
    },
    {
      text: '警告！後がない。……決めろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「後がない、決めろ。」',
    },
    {
      text: '最後の一撃だ。真っ直ぐ、引け。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「真っ直ぐ、引け。」',
    },
    {
      text: '警告！限界点。……迷い、捨てろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「限界点、迷うな。」',
    },
  ],
  examFail: [
    {
      text: '不合格。三回練習して、戻れ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「不合格。」',
    },
    {
      text: '三振。……弱点、丸見えだ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「三振、弱点確認。」',
    },
    {
      text: '届かず。反復で整え直せ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「整え直せ。」',
    },
    {
      text: '見送り。次は三振ゼロで来い。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「次は、ゼロで来い。」',
    },
    {
      text: '欠け目特定。再戦で、獲れ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「再戦で、獲れ。」',
    },
  ],
  repComplete: [
    {
      text: '確認済み。次、もう一回。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「次、もう一回。」',
    },
    {
      text: '良好。このまま、重ねろ。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「そのまま、重ねろ。」',
    },
    {
      text: '誤差なし。次の薄い線へ。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「誤差なし。」',
    },
    {
      text: 'よし、刻めた。もう一筆。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「もう一筆。」',
    },
    {
      text: '迷い、減った。次も通せ。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「迷い、減った。」',
    },
  ],
  drillComplete: [
    {
      text: '反復完了。このまま盲検へ。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「反復完了。」',
    },
    {
      text: '回数達成。次は白紙で挑め。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「次は、白紙だ。」',
    },
    {
      text: '整ったな。検定、試すか？',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「検定、試すか？」',
    },
    {
      text: '完了。記憶が熱いうちに。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「熱いうちに。」',
    },
  ],
  examPass: [
    { text: '合格。次。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「合格。次。」' },
    { text: '突破確認。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「突破確認。」' },
    { text: '計算通りだ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「計算通り。」' },
    { text: '迷いゼロ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「迷いゼロ。」' },
    { text: '綺麗に引いたな。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「綺麗に引いた。」' },
    { text: '本物だね。次。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「本物だね。」' },
    { text: '通過。精度維持。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「通過。」' },
  ],
  examGraduate: [
    { text: '墨流、合格。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「墨流、合格。」' },
    { text: '見事。君の字だ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「君の字だ。」' },
    { text: '……光ったな。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '……光ったな。' },
    { text: '見直したよ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「見直したよ。」' },
    { text: '覚醒確認。見事。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「墨流覚醒。」' },
    { text: '……少し嬉しい。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '……少し嬉しい。' },
    { text: '初合格。流石だ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「初合格、承認。」' },
  ],
} as const satisfies Record<string, readonly AiriVoiceLine[]>;

export const AIRI_FUDE_LINES = {
  drillStart: AIRI_FUDE_POOLS.drillStart[0],
  examStart: AIRI_FUDE_POOLS.examStart[0],
  backwards: AIRI_FUDE_POOLS.backwards[0],
  wrongOrder: AIRI_FUDE_POOLS.wrongOrder[0],
  examStrike: AIRI_FUDE_POOLS.examStrike[0],
  examFail: AIRI_FUDE_POOLS.examFail[0],
  repComplete: AIRI_FUDE_POOLS.repComplete[0],
  drillComplete: AIRI_FUDE_POOLS.drillComplete[0],
  examPass: AIRI_FUDE_POOLS.examPass[0],
  examGraduate: AIRI_FUDE_POOLS.examGraduate[0],
} as const;

export const AIRI_SPECIALIZED_POOLS = {
  rescueMemory: [
    {
      text: '覚えてる？前の記憶、繋げ。',
      emotion: 'whisper' as AiriVoiceEmotion,
      voisonaPresetId: 'late_night_whisper' as BuiltinVoiSonaPresetId,
      jpLead: '……覚えてる？',
    },
    {
      text: '前の字だ。今度こそ、掴め。',
      emotion: 'whisper' as AiriVoiceEmotion,
      voisonaPresetId: 'late_night_whisper' as BuiltinVoiSonaPresetId,
      jpLead: '……今度こそ、掴め。',
    },
    {
      text: '再会だね。……離すなよ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '……離すな。',
    },
  ],
  rescueLock: [
    {
      text: 'よく逃げる字。今度は逃がすな。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '……逃がすな。',
    },
    {
      text: 'すり抜けた跡。今、縫い直せ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '……今、縫い直せ。',
    },
    {
      text: '回収開始。場面ごと、刻め。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
      jpLead: '「回収開始。」',
    },
  ],
  sprintStart: [
    {
      text: '照合開始。秒針が動いた。捉えろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「照合開始。捉えろ。」',
    },
    {
      text: '警告！時計稼働。……芯だけ見て。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「芯だけ、見抜け。」',
    },
    {
      text: 'スプリント起動。本物だけ、抜け。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「本物だけ、抜け。」',
    },
    {
      text: '警告！迷うな。形だけで、決めろ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「迷うな、決めろ。」',
    },
  ],
  wrongTile: [
    {
      text: '焦点修正。別人だ、すぐ戻せ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「別人だ、戻せ。」',
    },
    {
      text: '違う。一画の差、見落とすな。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「一画の差、見て。」',
    },
    {
      text: '外れだ。……ぶれるな、次を見ろ。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '……ぶれるな、次。',
    },
  ],
  repairedClean: [
    {
      text: '記録更新。一撃だ、悪くない。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
      jpLead: '「記録更新。一撃。」',
    },
    {
      text: '回収成功。……迷いゼロ、見事。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
      jpLead: '「迷いゼロ、見事。」',
    },
    {
      text: '仕留めたな。そのまま、次へ行け。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
      jpLead: '「そのまま、次へ。」',
    },
  ],
  repairedSoft: [
    {
      text: '回収完了。……立て直した、次。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「立て直した、次。」',
    },
    {
      text: '確保済み。遅れていない、進め。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「遅れていない、進め。」',
    },
    {
      text: '上書き完了。次は、初手で抜け。',
      emotion: 'happy' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
      jpLead: '「次は、初手で抜け。」',
    },
  ],
  keptInRescue: [
    {
      text: '逃がした。記録保管。次で獲れ。',
      emotion: 'alert' as AiriVoiceEmotion,
      voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
      jpLead: '「次で、獲れ。」',
    },
    {
      text: '未回収。……逃げ切らせはしない。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
      jpLead: '「逃がさない。」',
    },
    {
      text: '回収枠に残した。次は、確実に。',
      emotion: 'normal' as AiriVoiceEmotion,
      voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
      jpLead: '「次は、確実に。」',
    },
  ],
} as const satisfies Record<string, readonly AiriVoiceLine[]>;

export const AIRI_SPECIALIZED_LINES = {
  rescueMemory: AIRI_SPECIALIZED_POOLS.rescueMemory[0],
  rescueLock: AIRI_SPECIALIZED_POOLS.rescueLock[0],
  sprintStart: AIRI_SPECIALIZED_POOLS.sprintStart[0],
  wrongTile: AIRI_SPECIALIZED_POOLS.wrongTile[0],
  repairedClean: AIRI_SPECIALIZED_POOLS.repairedClean[0],
  repairedSoft: AIRI_SPECIALIZED_POOLS.repairedSoft[0],
  keptInRescue: AIRI_SPECIALIZED_POOLS.keptInRescue[0],
} as const;

// =============================================================================
// 9. NONSTOP BLITZ / HARD TIMED SPRINT — Fierce, Blade-Sharp & Short!
//    Designed specifically for relentless high-speed sprints so AI.RI never
//    talks over the timer while keeping her sharp kuudere edge alive.
// =============================================================================
export const AIRI_BLITZ_SPRINT_POOLS = {
  start: [
    { text: '撃て。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「撃て。」' },
    { text: '警告！抜け。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「抜け。」' },
    { text: '斬れ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「斬れ。」' },
    { text: '迷うな。今。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「迷うな。」' },
    { text: '警告！止まるな。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「止まるな。」' },
    { text: '遅れるな。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「遅れるな。」' },
    { text: '視線、研げ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「視線、研げ。」' },
    { text: '一撃で決めろ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「一撃で。」' },
    { text: '逃げ道なし。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「逃げ道なし。」' },
    { text: '甘え禁止。開始。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「甘え禁止。」' },
  ],
  wrong: [
    { text: '外れ。次。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「外れ。次。」' },
    { text: '甘い。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「甘い。」' },
    { text: '警告！偽物だ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「偽物だ。」' },
    { text: '違う。戻せ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「戻せ。」' },
    { text: 'ぶれるな。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「ぶれるな。」' },
    { text: '浅い。見直せ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「浅い。」' },
    { text: '遅い、外れ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「遅い、外れ。」' },
    { text: '警告！見落とすな。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「見落とすな。」' },
  ],
  clean: [
    { text: '一撃。見事。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「一撃。見事。」' },
    { text: '鋭いな。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「鋭いな。」' },
    { text: '完璧。次。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「完璧。次。」' },
    { text: '仕留めたな。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「仕留めたな。」' },
    { text: '誤差ゼロ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「誤差ゼロ。」' },
    { text: '……悪くない。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '……悪くない。' },
    { text: '息、切るな。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「息、切るな。」' },
    { text: 'そのまま駆けろ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId, jpLead: '「駆け抜けろ。」' },
  ],
  soft: [
    { text: '確保。次。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「確保。次。」' },
    { text: '立て直したな。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「立て直した。」' },
    { text: '押し切れ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「押し切れ。」' },
    { text: 'まだ遅くない。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「まだ遅くない。」' },
    { text: '修正済み。前へ。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「修正済み。」' },
    { text: '次は初手で抜け。', emotion: 'happy' as AiriVoiceEmotion, voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId, jpLead: '「初手で抜け。」' },
  ],
  fail: [
    { text: '警告！逃がした。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「逃がした。」' },
    { text: '次で獲れ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「次で獲れ。」' },
    { text: '次は許さない。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「次は許さない。」' },
    { text: '時間切れ。覚えろ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「覚えろ。」' },
    { text: '警告！奪い返せ。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「奪い返せ。」' },
    { text: '終わらせない。次。', emotion: 'alert' as AiriVoiceEmotion, voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId, jpLead: '「終わらせない。」' },
  ],
} as const satisfies Record<string, readonly AiriVoiceLine[]>;

/**
 * Returns every static Japanese voice line in this bank so `scripts/bakeVoiSonaUi.ts`
 * can pre-bake the entire living AI.RI experience in lossless WAV inside Wave A!
 */
export function getAllAiriLivingBakeItems(): AiriVoiceLine[] {
  const all: AiriVoiceLine[] = [
    ...AIRI_CHIBI_TAP_LINES,
    ...AIRI_SESSION_OPEN_STANDARD,
    ...AIRI_SESSION_OPEN_CRUCIBLE,
    ...AIRI_SESSION_OPEN_LATE_NIGHT,
    ...AIRI_SESSION_OPEN_MORNING,
    ...AIRI_CRUCIBLE_HEART_CRACKED_LINES,
    ...AIRI_CRUCIBLE_LAST_HEART_LINES,
    ...AIRI_CRUCIBLE_HEART_RECOVERED_LINES,
    ...AIRI_HESITATION_LINES,
    ...AIRI_HINT_SENSE_LINES,
    ...AIRI_HINT_SCENE_LINES,
    ...AIRI_HINT_WORD_LINES,
    ...AIRI_HINT_RULE_OUT_LINES,
    ...AIRI_HINT_DEEP_LOADING_LINES,
    ...AIRI_HINT_DEEP_READY_LINES,
    ...AIRI_HINT_EXHAUSTED_LINES,
    ...AIRI_KANJI_MASTERED_LINES,
    ...AIRI_AURA_EVOLVED_LINES,
    ...AIRI_TRACE_COMPLETE_LINES,
    ...AIRI_LAST_ATTEMPT_LINES,
    ...AIRI_ASK_THINKING_LINES,
    ...AIRI_ASK_READY_LINES,
    ...AIRI_CODEX_BOOKMARK_LINES,
    ...AIRI_HISTORY_OPEN_LINES,
    ...AIRI_RANK_UP_LINES,
  ];
  for (const lines of Object.values(AIRI_MODE3_PHASE_POOLS)) {
    all.push(...lines);
  }
  for (const lines of Object.values(AIRI_FUDE_POOLS)) {
    all.push(...lines);
  }
  for (const lines of Object.values(AIRI_SPECIALIZED_POOLS)) {
    all.push(...lines);
  }
  for (const lines of Object.values(AIRI_BLITZ_SPRINT_POOLS)) {
    all.push(...lines);
  }
  for (const lines of Object.values(AIRI_OUTFIT_VOICE_LINES)) {
    all.push(...lines);
  }
  return all;
}
