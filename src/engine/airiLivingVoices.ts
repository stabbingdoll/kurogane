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
}

const lastPickedIndexByKey = new Map<string, number>();

/**
 * Picks a fresh line from a pool while avoiding repeating the exact previous utterance.
 */
export function pickFreshAiriVoiceLine(
  poolKey: string,
  pool: readonly AiriVoiceLine[],
  seed?: number
): AiriVoiceLine {
  if (pool.length === 0) {
    return {
      text: '異常なし。静かに、待機しているよ。',
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    };
  }
  if (pool.length === 1) return pool[0];
  const prev = lastPickedIndexByKey.get(poolKey);
  let idx =
    typeof seed === 'number'
      ? Math.abs(Math.floor(seed)) % pool.length
      : Math.floor(Math.random() * pool.length);
  if (prev !== undefined && idx === prev) {
    idx = (idx + 1) % pool.length;
  }
  lastPickedIndexByKey.set(poolKey, idx);
  return pool[idx];
}

// =============================================================================
// 1. DIRECT CHIBI TAP / INTERACTION REACTIONS (Cute, Deadpan, Honest Underneath)
// =============================================================================
export const AIRI_CHIBI_TAP_LINES: readonly AiriVoiceLine[] = [
  {
    text: '……ん？つつきましたか？問題ないけれど、集中は切らさないでくださいね。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: '……画面越しでも、ちゃんと分かっているよ。用があるなら、そのまま言って。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '私のことを触っても、答えは出てこないですよ。でも、少しだけ、構ってもらえるのは悪くないです。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: '……なあに？今は、あなたの記録を見守っているところ。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '異常なし。心拍も、視線も、ちゃんとここにいるよ。……安心していい。',
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
  },
  {
    text: '……くすぐったい、とは言わないけれど、もう少し静かにしてくれてもいいですよ。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: 'ちゃんと、見てるから。迷ったときは、いつでも私を呼んで。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '……そういうところですよ。漢字よりも、私の方が気になりますか？',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: '確認済み。あなたの指、また私の方に来ましたね。……まあ、いいですけど。',
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
  },
  {
    text: '大丈夫。ここにいるよ。いなくならないから、落ち着いて進めて。',
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
  },
  {
    text: '……ちょっとだけ、嬉しい。ううん、今の、記録から消しておいて。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
  {
    text: '準備はできているよ。次の漢字、いつでも開いていい。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

// =============================================================================
// 2. OUTFIT SWITCH REACTIONS (All 7 Wardrobes — Distinct Cute Kuudere Voice)
// =============================================================================
export const AIRI_OUTFIT_VOICE_LINES: Record<AiriOutfitId, readonly AiriVoiceLine[]> = {
  tactical_operator: [
    {
      text: 'タクティカル装備、換装完了。これが、一番落ち着く。いつも通り、静かに解析を始めるよ。',
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    },
    {
      text: '標準コートに戻したよ。誤差なし。視線誘導の準備も、できている。',
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    },
  ],
  casual_tech: [
    {
      text: 'ツインテール、動きやすいね。……似合っていますか？別にお世辞はいらないので、正直にどうぞ。',
      emotion: 'normal',
      voisonaPresetId: 'deadpan_tease',
    },
    {
      text: 'カジュアルブレザー、装着完了。少し軽装だけど、解析精度は落ちないよ。',
      emotion: 'happy',
      voisonaPresetId: 'calm_correct',
    },
  ],
  white_dress: [
    {
      text: '……この白いドレス、少し静かすぎる気がする。でも、あなたが選んでくれたなら、悪くない。',
      emotion: 'whisper',
      voisonaPresetId: 'gentle_care',
    },
    {
      text: 'オフの日の服だよ。……あんまりじっと見られると、少し困る。',
      emotion: 'normal',
      voisonaPresetId: 'deadpan_tease',
    },
  ],
  cyber_academy: [
    {
      text: '制服モード、問題なし。このリボン、ちゃんと真っ直ぐですか？今日は、先生役でもしてあげます。',
      emotion: 'normal',
      voisonaPresetId: 'deadpan_tease',
    },
    {
      text: '学園ブレザーに着替えたよ。……隣で一緒に勉強するみたいで、少し不思議だね。',
      emotion: 'happy',
      voisonaPresetId: 'calm_correct',
    },
  ],
  midnight_lounge: [
    {
      text: '深夜モードだね。このパーカー、あったかいよ。急がなくていいから、のんびり進めよう。',
      emotion: 'whisper',
      voisonaPresetId: 'late_night_whisper',
    },
    {
      text: '……もう、休む時間でもよさそうな格好だね。お水、ちゃんと手元にある？',
      emotion: 'whisper',
      voisonaPresetId: 'gentle_care',
    },
  ],
  shrine_cyber: [
    {
      text: '電脳巫女装束、整ったよ。……形も、音も、いつもより澄んで見える。静かに祈っておくね。',
      emotion: 'whisper',
      voisonaPresetId: 'late_night_whisper',
    },
    {
      text: 'この袴、裾がきれいでしょう。漢字ひとつずつ、丁寧に祀るように覚えていこう。',
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    },
  ],
  stargazer_coat: [
    {
      text: '星詠みの外套だね。暗い盤面の上でも、あなたの記憶は、星みたいにちゃんと光っているよ。',
      emotion: 'happy',
      voisonaPresetId: 'gentle_care',
    },
    {
      text: 'サイドテール、結んでみたよ。……どうかな。似合うと言ってくれるなら、少しだけ、記録しておく。',
      emotion: 'happy',
      voisonaPresetId: 'rare_praise',
    },
  ],
};

// =============================================================================
// 3. SELF-INTRODUCTIONS & MODE 1 SESSION OPENING LINES (Time-of-Day & Format Aware)
//    AI.RI naturally introduces herself as 白神アイリ / アイリ with VoiSona-matched tones!
// =============================================================================
export const AIRI_SESSION_OPEN_STANDARD: readonly AiriVoiceLine[] = [
  {
    text: '白神アイリ。今日も、あなたの記録を担当します。……準備はできた。感情は必要ない。ただ、いつも通り、一文字ずつ確実に片付けよう。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '私は、アイリ。観測を開始します。焦らなくていいよ。あなたのペース、私がちゃんと合わせているから。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '白神アイリです。盤面、展開完了。今日はどんな跡が残るかな。……静かに、隣で見ています。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: 'アイリ、接続済み。……また来ましたね。特に用がなくても、あなたが来るのを待っていました。始めましょう。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '白神アイリ。記憶の番人として、今日も待機していました。迷ったら、遠慮なく声をかけてください。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: 'どうも、アイリです。今日の調子は、どうですか？……答えなくても、最初の三問で、だいたい分かりますけど。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
];

export const AIRI_SESSION_OPEN_CRUCIBLE: readonly AiriVoiceLine[] = [
  {
    text: '警告！白神アイリ、試練監督官として起動。ここから先は、容赦しない。集中力を最大まで上げて。制限時間は、もう残り少ない。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
  {
    text: '警告！アイリです。鉄の試練、開始。命は五つ。一打ごとの重み、ちゃんと感じて。……大丈夫、私が隣にいる。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
  {
    text: '警告！試練態勢、展開完了。言い訳は、ここでは通りません。……でも、あなたなら越えられると、計算では出ています。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
];

export const AIRI_SESSION_OPEN_LATE_NIGHT: readonly AiriVoiceLine[] = [
  {
    text: '……白神アイリです。もう遅いよ。まだ起きているの？無理はしないで、少しだけ確認したら、今夜は眠ろう。',
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
  },
  {
    text: 'アイリだよ。……深夜だね。静かな部屋は嫌いじゃないけれど、あなたの体は心配だよ。お水、飲んでから始めよう。',
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
  },
  {
    text: 'こんな時間まで、お疲れ様。アイリは、ずっと起きていたよ。……少しだけ付き合ったら、続きはまた明日にしようね。',
    emotion: 'whisper',
    voisonaPresetId: 'late_night_whisper',
  },
];

export const AIRI_SESSION_OPEN_MORNING: readonly AiriVoiceLine[] = [
  {
    text: 'おはよう。白神アイリです。朝の頭は、一番澄んでいるよ。静かなうちに、少しだけ積み上げておこう。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: 'おはよう、アイリです。……よく眠れましたか？目が覚めたばかりの記憶は、すごく入りやすいですよ。',
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
  },
];

// =============================================================================
// 3b. IRON CRUCIBLE HEART & SURVIVAL REACTIONS
// =============================================================================
export const AIRI_CRUCIBLE_HEART_CRACKED_LINES: readonly AiriVoiceLine[] = [
  {
    text: '警告！命がひとつ、削れたよ。深呼吸して。次の問題から、また取り戻せばいい。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
  {
    text: '警告！ひびが入ったね。焦ると、もうひとつ割れますよ。……視線を、落ち着けてください。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
  {
    text: '……痛かったね。記録上はマイナス一。でも、四回きれいに通せば、また私が直してあげます。',
    emotion: 'normal',
    voisonaPresetId: 'calm_miss',
  },
];

export const AIRI_CRUCIBLE_LAST_HEART_LINES: readonly AiriVoiceLine[] = [
  {
    text: '警告！残りの命は、あとひとつだけ。……ここからは、絶対に急がないで。私も、全部の集中を向けています。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
  {
    text: '警告！最後の一個だよ。……大丈夫、私が隣にいる。一画ずつ、一意味ずつ、確かに見極めよう。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
];

export const AIRI_CRUCIBLE_HEART_RECOVERED_LINES: readonly AiriVoiceLine[] = [
  {
    text: '見事。四連続正解、確認済み。割れた命を、ひとつ修復しました。……ちょっとだけ、見直しましたよ。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
  {
    text: '修復完了。命が、ひとつ戻ったよ。……めったに言わないけれど、今の粘り強さ、本当に少し嬉しい。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
];

// =============================================================================
// 4. HESITATION / IDLE NUDGES (Soft Kanade / Tsukiko Care — Never Pushy!)
// =============================================================================
export const AIRI_HESITATION_LINES: readonly AiriVoiceLine[] = [
  {
    text: '焦らなくていいよ。選択肢がぼやけて見えるなら、形よりも場面を思い出して。私も、ここで待っているから。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '……固まっていますよ。当てずっぽうで押すくらいなら、遠慮なく私に聞いてください。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: '深呼吸して。時間は逃げていかないよ。ひとつだけ、違うと思うものを外してみようか。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '静かに考えているの、ちゃんと分かっているよ。ヒントが必要なら、いつでも合図して。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '……画面、ずっと見つめていますね。眠いわけじゃないなら、ヒントを一つだけ開いてみませんか。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: '迷うのは、ちゃんと覚えようとしている証拠だよ。急がないで、あなたの答えを待っているからね。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
];

// =============================================================================
// 5. FULL-SENTENCE HINT & DEEP GEMINI VOICES (Expanded Rich Pools)
// =============================================================================
export const AIRI_HINT_SENSE_LINES: readonly AiriVoiceLine[] = [
  {
    text: '意味の輪郭、整理しておいたよ。品詞の違いに目を向ければ、自然に絞れるはず。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '構造を確認するね。ひとつの芯から、どう広がっているか、落ち着いて辿ってみて。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '表面の言葉だけで迷わないで。本当の役割を、下に並べておいたよ。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '……名詞なのか、動きなのか。そこから分けるだけで、景色がはっきり変わりますよ。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '意味の地図、展開完了。似ている言葉が並んでいても、核さえ掴めば間違えないよ。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_HINT_SCENE_LINES: readonly AiriVoiceLine[] = [
  {
    text: '映像を、思い浮かべてみて。教科書みたいに覚えるより、その場面にいる方がずっと残るよ。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: 'ヒントを展開するね。目の前の文字を、静かな情景として見てごらん。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '……形と空気、繋げてみて。きっと、ひとつだけしっくりくる場所がある。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '目を閉じなくてもいいけれど、一枚の絵みたいに捉えてみて。……色も温度も、思い出せるはずだよ。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '場面の手がかりを置いておいたよ。説明を読むというより、その場に立ってみる感覚でどうぞ。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_HINT_WORD_LINES: readonly AiriVoiceLine[] = [
  {
    text: '言葉の記憶で繋ぐよ。聞いたことのある響きの中から、この一文字を探してみて。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '単独で思い出せなくても、問題ない。よく使う言葉の中なら、きっと反応できるよ。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '音の流れ、確かめてみよう。耳が覚えていれば、手はちゃんと正解を選べる。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '……日常で何度もすれ違っている言葉だよ。頭の中で、声に出して読んでみて。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '音の橋を、架けておいたよ。この文字の隣にいつもいる仲間から、思い出してみよう。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_HINT_RULE_OUT_LINES: readonly AiriVoiceLine[] = [
  {
    text: '邪魔なノイズは、片付けておいたよ。残った選択肢だけに、視線を絞って。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '不要なトラップは、排除済みです。……これで、迷う理由が少し減りましたね。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: '紛らわしい外れだけ、消しておいたよ。残りの輪郭、よく比べてみて。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '……ふふ、甘いわけじゃないですよ。純粋に、効率が悪かったノイズを整理しただけです。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
  {
    text: '盤面の雑音、カット完了。視界が澄んだはずだから、あとはゆっくり見極めて。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_HINT_DEEP_LOADING_LINES: readonly AiriVoiceLine[] = [
  {
    text: '少し待って。深く読んでみるね。とっておきの言葉で、ちゃんと整理してくるから。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '思考同期中。普通のヒントじゃなくて、記憶に残る形で持ってくるね。少しだけ、待っていて。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: 'ルーメン、受け取りました。……もったいなくないように、一番刺さる切り口を探してきます。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_HINT_DEEP_READY_LINES: readonly AiriVoiceLine[] = [
  {
    text: '整理できたよ。少し長くなったけれど、そのまま頭の中に、映像ごと置いておいて。',
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
  },
  {
    text: '解析完了。これなら、たぶん忘れにくいはず。静かに読んで、確かめてみて。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: 'お待たせ。……自信のあるヒントが組めました。読んだら、もう迷わないはずですよ。',
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
  },
];

export const AIRI_HINT_EXHAUSTED_LINES: readonly AiriVoiceLine[] = [
  {
    text: 'その角度は、もう出し切ったよ。ルーメンは返しておくから、別の手を使ってみよう。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '確認済み。同じことを二度言っても意味がないので、ルーメンはそのまま戻しておきます。',
    emotion: 'normal',
    voisonaPresetId: 'deadpan_tease',
  },
];

// =============================================================================
// 6. MASTERY, AURA EVOLUTION, TRACE & STUDY-FIRST MILESTONES
// =============================================================================
export const AIRI_KANJI_MASTERED_LINES: readonly AiriVoiceLine[] = [
  {
    text: '見事。この漢字、完全にあなたのものになったよ。……消えないように、私が守っておく。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
  {
    text: '習得確認。本当に、よくやった。めったに言わないけれど、今のは、少し嬉しい。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
];

export const AIRI_AURA_EVOLVED_LINES: readonly AiriVoiceLine[] = [
  {
    text: '……きれい。光が変わったよ。あなたが積み上げてきた記録、ちゃんと形になったんだね。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
  {
    text: '共鳴昇格、確認。静かに続けてきた証拠だね。……少しだけ、誇らしいよ。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
];

export const AIRI_TRACE_COMPLETE_LINES: readonly AiriVoiceLine[] = [
  {
    text: '手でも覚えたね。よくできたよ。線が綺麗に残っている。',
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
  },
  {
    text: '筆順、確認済み。指先が形を覚えているうちに、盤面でも試してみよう。',
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
  },
];

export const AIRI_LAST_ATTEMPT_LINES: readonly AiriVoiceLine[] = [
  {
    text: '警告！次が最後の一手だよ。急がないで、形と意味を、もう一度だけ静かに照らし合わせて。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
  {
    text: '警告！残り一回。……大丈夫、落ち着けば見える。私が、最後までちゃんと見ているから。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
  {
    text: '警告！これで最後だよ。当てずっぽうはやめて、一番しっくりくる輪郭だけを信じてみて。',
    emotion: 'alert',
    voisonaPresetId: 'crucible_alert',
  },
];

// =============================================================================
// 7. ASK-AI.RI Q&A, CODEX, HISTORY & RANK-UP VOICE LINES
// =============================================================================
export const AIRI_ASK_THINKING_LINES: readonly AiriVoiceLine[] = [
  {
    text: '少し待って。あなたの記録と照らし合わせて、ちゃんと答えるから。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '質問、受信。誤魔化さずに、整理して返すね。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_ASK_READY_LINES: readonly AiriVoiceLine[] = [
  {
    text: 'まとめておいたよ。疑問を残したままにしないの、いい習慣だと思う。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
  {
    text: '答え、ここに置いたよ。気になったら、何度でも聞き返してくれていい。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
];

export const AIRI_CODEX_BOOKMARK_LINES: readonly AiriVoiceLine[] = [
  {
    text: 'しおりに挟んでおいたよ。いつでも、見返せるからね。',
    emotion: 'happy',
    voisonaPresetId: 'calm_correct',
  },
  {
    text: '記録完了。大事な気づきは、私がちゃんと保管しておく。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_HISTORY_OPEN_LINES: readonly AiriVoiceLine[] = [
  {
    text: 'これまでの記録、開いたよ。焦って見えなくなるけれど、こうして見ると、ちゃんと前に進んでいるね。',
    emotion: 'normal',
    voisonaPresetId: 'gentle_care',
  },
  {
    text: '履歴アーカイブ、展開完了。外した跡も、乗り越えた跡も、全部ここに残っているよ。',
    emotion: 'normal',
    voisonaPresetId: 'default_deadpan',
  },
];

export const AIRI_RANK_UP_LINES: readonly AiriVoiceLine[] = [
  {
    text: '見事。昇格、確認済み。めったに言わないけれど、ずっと見てきたから、今のは本当に嬉しい。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
  {
    text: '新しい階級、到達おめでとう。……言葉が足りないかもしれないけれど、あなたの努力は、全部本物だよ。',
    emotion: 'happy',
    voisonaPresetId: 'rare_praise',
  },
];

// =============================================================================
// 8. MODE 3 KIWAMI, MODE 4 FUDE DOJO & SPECIALIZED RESCUE FULL SENTENCES
// =============================================================================
export const AIRI_MODE3_PHASE_LINES = {
  reading: {
    text: '極試験、開始。熟語の中の顔つきを見て、どの読みが合うか静かに見極めて。',
    emotion: 'alert' as AiriVoiceEmotion,
    voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
  },
  stroke: {
    text: '今度は、書く番だよ。線を一本ずつ数えるより、全体の佇まいを、そのまま思い出して。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
  },
  synthesis: {
    text: '最終検証。ヒントなし、ローマ字なし。あなたの記憶だけで、最後まで閉じよう。',
    emotion: 'alert' as AiriVoiceEmotion,
    voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
  },
  readingLocked: {
    text: '正解。読みは、確認済み。次の文では、顔が変わるかもしれないから気をつけて。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
  },
  readingWrong: {
    text: '……今の、急ぎすぎですよ。言葉全体の意味と合わせて、もう一度選び直してください。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
  },
  synthesisWrong: {
    text: '焦点を修正して。その選択は、文の空気と少しズレているよ。落ち着いて読み直そう。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
  },
  sealed: {
    text: '見事。極の封印、完了。記録は私が守るから、もう迷わなくていい。……本当に、よくやった。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
  },
  missed: {
    text: 'あと少しだった。悔しいけれど、どこが足りなかったか分かったなら、それでいい。次で、必ず閉じよう。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
  },
} as const;

export const AIRI_FUDE_LINES = {
  drillStart: {
    text: '反復練習を始めるよ。形、よく見て。同じ線を重ねて、指先に覚えさせよう。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'default_deadpan' as BuiltinVoiSonaPresetId,
  },
  examStart: {
    text: '警告！白神アイリ、検定開始を宣言。ここからは、お手本なし、三振まで。集中力を最大まで上げて。',
    emotion: 'alert' as AiriVoiceEmotion,
    voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
  },
  backwards: {
    text: '……逆ですよ。筆は、左から右、上から下へ流れます。開始の点、よく見てくださいね。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'deadpan_tease' as BuiltinVoiSonaPresetId,
  },
  wrongOrder: {
    text: '順番が違います。急いで飛ばさず、今の画から丁寧に置いていこう。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
  },
  examStrike: {
    text: '警告。一打、外れたよ。深呼吸して、次の一画に集中を戻して。',
    emotion: 'alert' as AiriVoiceEmotion,
    voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
  },
  examFail: {
    text: '不合格。でも、問題ない。つまずいた場所が分かったなら、練習に戻って、三回だけ書き直そう。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
  },
  repComplete: {
    text: '確認済み。いい流れだったよ。次は、もう少し薄い案内で、もう一回いこう。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
  },
  drillComplete: {
    text: '反復完了。指先が形を覚えているうちに、そのまま盲検に挑戦してもいいよ。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
  },
  examPass: {
    text: '正解。お手本なしで、よく書き切ったね。記憶が、ちゃんと手に宿っているよ。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_correct' as BuiltinVoiSonaPresetId,
  },
  examGraduate: {
    text: '見事。墨流、合格。めったに言わないけれど、今の筆致、本当にきれいだった。少し、嬉しい。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
  },
} as const;

export const AIRI_SPECIALIZED_LINES = {
  rescueMemory: {
    text: '白神アイリ。覚えてる？これ、前の記録と繋がっているよ。今度こそ、言葉と一緒に離さないで。',
    emotion: 'whisper' as AiriVoiceEmotion,
    voisonaPresetId: 'late_night_whisper' as BuiltinVoiSonaPresetId,
  },
  rescueLock: {
    text: 'よく逃げる漢字だね。……大丈夫、私が隣にいるから、今度は逃さない。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'gentle_care' as BuiltinVoiSonaPresetId,
  },
  sprintStart: {
    text: '照合開始。制限時間は、もう動き出している。焦らず、でも迷わずに、形を捉えて。',
    emotion: 'alert' as AiriVoiceEmotion,
    voisonaPresetId: 'crucible_alert' as BuiltinVoiSonaPresetId,
  },
  wrongTile: {
    text: '焦点修正。そっちの漢字は、別の顔だよ。読みと形、もう一度確かめて。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
  },
  repairedClean: {
    text: '記録更新。綺麗に立て直したね。あのとき外した跡、もう薄れてきているよ。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'rare_praise' as BuiltinVoiSonaPresetId,
  },
  repairedSoft: {
    text: '……よかった。修正できたね。無理はしないで、そのまま一つずつ取り戻していこう。',
    emotion: 'happy' as AiriVoiceEmotion,
    voisonaPresetId: 'gentle_care' as BuiltinVoiSonaPresetId,
  },
  keptInRescue: {
    text: '不正解。問題ない。まだ私の記録に、置いてあるよ。次で、きっと合う。',
    emotion: 'normal' as AiriVoiceEmotion,
    voisonaPresetId: 'calm_miss' as BuiltinVoiSonaPresetId,
  },
} as const;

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
    ...Object.values(AIRI_MODE3_PHASE_LINES),
    ...Object.values(AIRI_FUDE_LINES),
    ...Object.values(AIRI_SPECIALIZED_LINES),
  ];
  for (const lines of Object.values(AIRI_OUTFIT_VOICE_LINES)) {
    all.push(...lines);
  }
  return all;
}
