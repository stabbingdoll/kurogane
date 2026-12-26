/**
 * Single Source of Truth for Kurogane Kanji's Local VoiSona Talk (Ui) Mood Presets,
 * Event/Mood Routing, and Japanese Prosody / TSML Input Sanitizer.
 *
 * Designed for lossless raw WAV local synthesis via VoiSona Talk REST API
 * (`http://localhost:32766/api/talk/v1`), with full user customization persisted
 * locally in `.kurogane-voisona-presets.json` (gitignored).
 */

import type { AiriMoodId } from '../types/kanji';

export type VoiSonaStyleKey = 'Normal' | 'Happy' | 'Angry' | 'Sad' | 'Sweet';

export const VOISONA_STYLE_KEYS: readonly VoiSonaStyleKey[] = [
  'Normal',
  'Happy',
  'Angry',
  'Sad',
  'Sweet',
] as const;

export type BuiltinVoiSonaPresetId =
  | 'dictionary_crisp'
  | 'default_deadpan'
  | 'calm_correct'
  | 'rare_praise'
  | 'deadpan_tease'
  | 'calm_miss'
  | 'crucible_alert'
  | 'gentle_care'
  | 'late_night_whisper';

export const BUILTIN_VOISONA_PRESET_ORDER: readonly BuiltinVoiSonaPresetId[] = [
  'dictionary_crisp',
  'default_deadpan',
  'calm_correct',
  'rare_praise',
  'deadpan_tease',
  'calm_miss',
  'crucible_alert',
  'gentle_care',
  'late_night_whisper',
] as const;

export interface VoiSonaGlobalParameters {
  speed: number;      // 0.2 .. 5.0 (VoiSona SPD)
  intonation: number; // 0.0 .. 2.0 (VoiSona INTO)
  pitch: number;      // -600 .. 600 (VoiSona PIT)
  alp: number;        // -1.0 .. 1.0 (VoiSona ALP)
  huskiness: number;  // -20.0 .. 20.0 (VoiSona HUS)
  volume: number;     // -8.0 .. 8.0 (VoiSona VOL)
}

export interface VoiSonaPresetDefinition {
  id: string;
  label: string;
  jpLabel: string;
  purpose: string;
  builtin?: boolean;
  styles: Record<VoiSonaStyleKey, number>;
  global_parameters: VoiSonaGlobalParameters;
  previewText: string;
  previewRomaji?: string;
  previewEn?: string;
}

export type VoiSonaEventKey =
  | 'dictionary'
  | 'idle_hint'
  | 'correct'
  | 'rare_praise'
  | 'fast_slip'
  | 'miss'
  | 'crucible_alert'
  | 'gentle_care'
  | 'late_night';

export const VOISONA_EVENT_LABELS: Record<
  VoiSonaEventKey,
  { label: string; description: string }
> = {
  dictionary: {
    label: 'Dictionary & Kanji Words',
    description: 'Kanji readings, vocab words, Living Japanese & Immersion audio',
  },
  idle_hint: {
    label: 'AI.RI Baseline & Hints',
    description: 'Idle poses, hint purchases, calm observations, give-up reveals',
  },
  correct: {
    label: 'Standard Correct',
    description: 'Clean answer selections, partial locks, standard round clears',
  },
  rare_praise: {
    label: 'Rare Praise & Streaks',
    description: '5+ streaks, S-rank clears, sparkle surges, reluctant praise',
  },
  fast_slip: {
    label: 'Deadpan Tease (Fast Slip)',
    description: 'Impulsive misclicks and dry deadpan callouts',
  },
  miss: {
    label: 'Calm Miss',
    description: 'Composed non-punishing corrections on wrong choices',
  },
  crucible_alert: {
    label: 'Crucible & Trap Alerts',
    description: 'Iron Crucible warnings, final-attempt losses, tactical alerts',
  },
  gentle_care: {
    label: 'Gentle Care & Comeback',
    description: 'Struggling recovery, fatigue check-ins, gentle support',
  },
  late_night: {
    label: 'Late Night & Solemn Vow',
    description: 'Post-midnight study care, solemn vows, shared-cast memories',
  },
};

export interface VoiSonaPresetStoreData {
  version: 1;
  presets: Record<string, VoiSonaPresetDefinition>;
  eventRouting: Record<VoiSonaEventKey, string>;
  moodRouting: Partial<Record<AiriMoodId, string>>;
}

/**
 * Exact user-tuned starter presets for VoiSona Talk `Ui` (雨衣 / ui_ja_JP).
 */
export const DEFAULT_VOISONA_PRESETS: Record<BuiltinVoiSonaPresetId, VoiSonaPresetDefinition> = {
  dictionary_crisp: {
    id: 'dictionary_crisp',
    label: 'Dictionary Crisp',
    jpLabel: '辞書・発音',
    purpose: 'Kanji readings, vocab words, Living/Immersion playback',
    builtin: true,
    styles: { Normal: 1, Happy: 0, Angry: 0, Sad: 0, Sweet: 0.2 },
    global_parameters: {
      speed: 0.9,
      intonation: 1,
      pitch: 0,
      alp: 0,
      huskiness: 0,
      volume: 0,
    },
    previewText: '集中。意識を一つのことに向けること。読み方は、しゅうちゅう。',
    previewRomaji: 'Shūchū. Ishiki o hitotsu no koto ni mukeru koto. Yomikata wa, shūchū.',
    previewEn: "Concentration. Directing one's focus toward a single thing. The reading is shūchū.",
  },
  default_deadpan: {
    id: 'default_deadpan',
    label: 'Default Deadpan',
    jpLabel: '標準・静寂',
    purpose: 'AI.RI baseline (idle, hints, calm reactions)',
    builtin: true,
    styles: { Normal: 1, Happy: 0, Angry: 0, Sad: 0, Sweet: 0 },
    global_parameters: {
      speed: 1,
      intonation: 0.9,
      pitch: 0,
      alp: 0,
      huskiness: 0.5,
      volume: 0,
    },
    previewText: '準備はできた。感情は必要ない。ただ、いつも通り、次へ進む。',
    previewRomaji: 'Junbi wa dekita. Kanjō wa hitsuyō nai. Tada, itsumo dōri, tsugi e susumu.',
    previewEn: "Preparations are complete. Emotion isn't necessary. I'll simply move on to the next one, as usual.",
  },
  calm_correct: {
    id: 'calm_correct',
    label: 'Calm Correct',
    jpLabel: '確認・正解',
    purpose: 'Standard right answer / lock-in',
    builtin: true,
    styles: { Normal: 0.65, Happy: 0.35, Angry: 0, Sad: 0, Sweet: 0 },
    global_parameters: {
      speed: 1,
      intonation: 1,
      pitch: 0,
      alp: 0,
      huskiness: 0.5,
      volume: 0,
    },
    previewText: '正解。予想通りの結果。その調子で、次も進めよう。',
    previewRomaji: 'Seikai. Yosō dōri no kekka. Sono chōshi de, tsugi mo susumeyō.',
    previewEn: 'Correct. As expected. Keep that pace and move to the next one.',
  },
  rare_praise: {
    id: 'rare_praise',
    label: 'Rare Praise',
    jpLabel: '希少な称賛',
    purpose: '5+ streaks, S-rank, reluctant praise',
    builtin: true,
    styles: { Normal: 0.4, Happy: 0.6, Angry: 0, Sad: 0, Sweet: 0.3 },
    global_parameters: {
      speed: 1.05,
      intonation: 1,
      pitch: 10,
      alp: -0.1,
      huskiness: 0.5,
      volume: 0,
    },
    previewText: '見事。本当に、よくやった。めったに言わないけれど、今のは、少し嬉しい。',
    previewRomaji: 'Migoto. Hontō ni, yoku yatta. Metta ni iwanai keredo, ima no wa, sukoshi ureshii.',
    previewEn: 'Well done. You really did great. I rarely say this, but that made me a little happy.',
  },
  deadpan_tease: {
    id: 'deadpan_tease',
    label: 'Deadpan Tease',
    jpLabel: '真顔からかい',
    purpose: 'Fast misclicks / dry roasts',
    builtin: true,
    styles: { Normal: 0.6, Happy: 0, Angry: 0.2, Sad: 0, Sweet: 0.6 },
    global_parameters: {
      speed: 0.96,
      intonation: 0.9,
      pitch: 0,
      alp: 0,
      huskiness: 1,
      volume: 0,
    },
    previewText: '面白いね。あんなに自信満々だったのに、そこを見落とすんだ。覚えておこう。',
    previewRomaji: 'Omoshiroi ne. Anna ni jishin manman datta noni, soko o miotosu nda. Oboete okō.',
    previewEn: "How interesting. You looked so confident, yet you missed that part. I'll remember this.",
  },
  calm_miss: {
    id: 'calm_miss',
    label: 'Calm Miss',
    jpLabel: '静かな修正',
    purpose: 'Wrong answer (composed, non-punishing)',
    builtin: true,
    styles: { Normal: 0.7, Happy: 0, Angry: 0, Sad: 0.5, Sweet: 0.5 },
    global_parameters: {
      speed: 1,
      intonation: 0.9,
      pitch: 0,
      alp: 0,
      huskiness: 1.5,
      volume: 0,
    },
    previewText: '不正解。問題ない。間違えた箇所が分かったなら、それでいい。次は、きっと合う。',
    previewRomaji: 'Fuseikai. Mondai nai. Machigaeta kasho ga wakatta nara, sore de ii. Tsugi wa, kitto au.',
    previewEn: "Incorrect. No problem. If you now know where you slipped up, that's enough. You'll get it next time.",
  },
  crucible_alert: {
    id: 'crucible_alert',
    label: 'Crucible Alert',
    jpLabel: '試練・警告',
    purpose: 'Iron Crucible warning, final loss, trap alert',
    builtin: true,
    styles: { Normal: 0.45, Happy: 0, Angry: 0.55, Sad: 0, Sweet: 0 },
    global_parameters: {
      speed: 1.05,
      intonation: 1.0,
      pitch: 0,
      alp: 0,
      huskiness: 0.5,
      volume: 0,
    },
    previewText: '警告。ここから先は、容赦しない。集中力を最大まで上げて。制限時間は、もう残り少ない。',
    previewRomaji: 'Keikoku. Koko kara saki wa, yōsha shinai. Shūchūryoku o saidai made agete. Seigen jikan wa, mō nokori sukunai.',
    previewEn: "Warning. From here on, there's no mercy. Push your focus to maximum. Time is running out.",
  },
  gentle_care: {
    id: 'gentle_care',
    label: 'Gentle Care',
    jpLabel: '静かな気遣い',
    purpose: 'Comebacks, struggling, gentle_care pose',
    builtin: true,
    styles: { Normal: 1, Happy: 0.25, Angry: 0, Sad: 0.25, Sweet: 0 },
    global_parameters: {
      speed: 0.92,
      intonation: 1,
      pitch: 0,
      alp: 0,
      huskiness: 1.9,
      volume: 0,
    },
    previewText: '少し、疲れているみたい。無理はしないで。水を飲んで、少しだけ休もう。私が、ここで待っているから。',
    previewRomaji: 'Sukoshi, tsukarete iru mitai. Muri wa shinaide. Mizu o nonde, sukoshi dake yasumō. Watashi ga, koko de matte iru kara.',
    previewEn: "You look a little tired. Don't push yourself. Drink some water and rest for a bit. I'll wait right here.",
  },
  late_night_whisper: {
    id: 'late_night_whisper',
    label: 'Late Night Whisper',
    jpLabel: '深夜・ささやき',
    purpose: 'Past midnight, solemn_vow, shared_memory',
    builtin: true,
    styles: { Normal: 1, Happy: 0, Angry: 0, Sad: 0.5, Sweet: 0.5 },
    global_parameters: {
      speed: 0.9,
      intonation: 1,
      pitch: 0,
      alp: 0,
      huskiness: 1.9,
      volume: 0,
    },
    previewText: 'もう遅いよ。まだ起きているの？今夜は、これくらいにして眠ろう。続きは、また明日。',
    previewRomaji: 'Mō osoi yo. Mada okite iru no? Konya wa, kore kurai ni shite nemurō. Tsuzuki wa, mata ashita.',
    previewEn: "It's already late. Are you still awake? Let's stop here and sleep for tonight. We'll continue tomorrow.",
  },
};

export const DEFAULT_VOISONA_EVENT_ROUTING: Record<VoiSonaEventKey, BuiltinVoiSonaPresetId> = {
  dictionary: 'dictionary_crisp',
  idle_hint: 'default_deadpan',
  correct: 'calm_correct',
  rare_praise: 'rare_praise',
  fast_slip: 'deadpan_tease',
  miss: 'calm_miss',
  crucible_alert: 'crucible_alert',
  gentle_care: 'gentle_care',
  late_night: 'late_night_whisper',
};

export const DEFAULT_VOISONA_MOOD_ROUTING: Record<AiriMoodId, BuiltinVoiSonaPresetId> = {
  idle_deadpan: 'default_deadpan',
  neural_sync: 'default_deadpan',
  thinking_scan: 'default_deadpan',
  aura_focus: 'default_deadpan',
  explain_holo: 'default_deadpan',
  shared_memory: 'late_night_whisper',
  noise_dismiss: 'default_deadpan',
  crucible_stance: 'crucible_alert',
  deadpan_tease: 'deadpan_tease',
  quiet_sigh: 'calm_miss',
  flustered_sweat: 'crucible_alert',
  tactical_alert: 'crucible_alert',
  solemn_vow: 'late_night_whisper',
  curious_tilt: 'default_deadpan',
  quiet_approve: 'calm_correct',
  reluctant_praise: 'rare_praise',
  sparkle_surge: 'rare_praise',
  gentle_care: 'gentle_care',
  midnight_coffee: 'late_night_whisper',
};

export function createDefaultVoiSonaPresetStore(): VoiSonaPresetStoreData {
  const presets: Record<string, VoiSonaPresetDefinition> = {};
  for (const id of BUILTIN_VOISONA_PRESET_ORDER) {
    const src = DEFAULT_VOISONA_PRESETS[id];
    presets[id] = {
      ...src,
      styles: { ...src.styles },
      global_parameters: { ...src.global_parameters },
    };
  }
  return {
    version: 1,
    presets,
    eventRouting: { ...DEFAULT_VOISONA_EVENT_ROUTING },
    moodRouting: { ...DEFAULT_VOISONA_MOOD_ROUTING },
  };
}

function clamp(v: unknown, min: number, max: number, fallback: number, decimals = 2): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  const clamped = Math.max(min, Math.min(max, n));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

export function sanitizeVoiSonaPreset(
  raw: Partial<VoiSonaPresetDefinition>,
  fallbackId: string
): VoiSonaPresetDefinition {
  const id = (typeof raw.id === 'string' ? raw.id : fallbackId)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .slice(0, 40) || 'custom_preset';
  const builtinFallback =
    id in DEFAULT_VOISONA_PRESETS
      ? DEFAULT_VOISONA_PRESETS[id as BuiltinVoiSonaPresetId]
      : DEFAULT_VOISONA_PRESETS.default_deadpan;

  const rawStyles = (raw.styles ?? {}) as Partial<Record<VoiSonaStyleKey, number>>;
  const styles: Record<VoiSonaStyleKey, number> = {
    Normal: clamp(rawStyles.Normal, 0, 1, builtinFallback.styles.Normal, 2),
    Happy: clamp(rawStyles.Happy, 0, 1, builtinFallback.styles.Happy, 2),
    Angry: clamp(rawStyles.Angry, 0, 1, builtinFallback.styles.Angry, 2),
    Sad: clamp(rawStyles.Sad, 0, 1, builtinFallback.styles.Sad, 2),
    Sweet: clamp(rawStyles.Sweet, 0, 1, builtinFallback.styles.Sweet, 2),
  };
  // VoiSona Talk requires at least one style_weight > 0 when style_weights is provided.
  const sum = Object.values(styles).reduce((a, b) => a + b, 0);
  if (sum <= 0) {
    styles.Normal = 1;
  }

  const rawGp = (raw.global_parameters ?? {}) as Partial<VoiSonaGlobalParameters>;
  // Guard legacy crucible_alert monotone bug (intonation: 0 flattens all F0 pitch into a robot voice!)
  const rawIntonation =
    id === 'crucible_alert' && rawGp.intonation === 0
      ? builtinFallback.global_parameters.intonation
      : rawGp.intonation;
  const global_parameters: VoiSonaGlobalParameters = {
    speed: clamp(rawGp.speed, 0.2, 5.0, builtinFallback.global_parameters.speed, 2),
    intonation: clamp(rawIntonation, 0.0, 2.0, builtinFallback.global_parameters.intonation, 2),
    pitch: clamp(rawGp.pitch, -600, 600, builtinFallback.global_parameters.pitch, 1),
    alp: clamp(rawGp.alp, -1.0, 1.0, builtinFallback.global_parameters.alp, 2),
    huskiness: clamp(rawGp.huskiness, -20.0, 20.0, builtinFallback.global_parameters.huskiness, 2),
    volume: clamp(rawGp.volume, -8.0, 8.0, builtinFallback.global_parameters.volume, 2),
  };

  return {
    id,
    label:
      typeof raw.label === 'string' && raw.label.trim()
        ? raw.label.trim().slice(0, 48)
        : builtinFallback.label,
    jpLabel:
      typeof raw.jpLabel === 'string' && raw.jpLabel.trim()
        ? raw.jpLabel.trim().slice(0, 24)
        : builtinFallback.jpLabel,
    purpose:
      typeof raw.purpose === 'string' && raw.purpose.trim()
        ? raw.purpose.trim().slice(0, 140)
        : builtinFallback.purpose,
    builtin: id in DEFAULT_VOISONA_PRESETS,
    styles,
    global_parameters,
    previewText:
      typeof raw.previewText === 'string' && raw.previewText.trim()
        ? raw.previewText.trim().slice(0, 180)
        : builtinFallback.previewText,
    previewRomaji:
      typeof raw.previewRomaji === 'string'
        ? raw.previewRomaji.trim().slice(0, 220)
        : builtinFallback.previewRomaji,
    previewEn:
      typeof raw.previewEn === 'string'
        ? raw.previewEn.trim().slice(0, 220)
        : builtinFallback.previewEn,
  };
}

export function normalizeVoiSonaPresetStore(
  raw: Partial<VoiSonaPresetStoreData> | null | undefined
): VoiSonaPresetStoreData {
  const base = createDefaultVoiSonaPresetStore();
  if (!raw || typeof raw !== 'object') return base;

  const mergedPresets: Record<string, VoiSonaPresetDefinition> = { ...base.presets };
  if (raw.presets && typeof raw.presets === 'object') {
    for (const [key, val] of Object.entries(raw.presets)) {
      if (!val || typeof val !== 'object') continue;
      const clean = sanitizeVoiSonaPreset(val, key);
      mergedPresets[clean.id] = clean;
    }
  }

  const eventRouting: Record<VoiSonaEventKey, string> = { ...base.eventRouting };
  if (raw.eventRouting && typeof raw.eventRouting === 'object') {
    for (const k of Object.keys(DEFAULT_VOISONA_EVENT_ROUTING) as VoiSonaEventKey[]) {
      const target = raw.eventRouting[k];
      if (typeof target === 'string' && target in mergedPresets) {
        eventRouting[k] = target;
      }
    }
  }

  const moodRouting: Partial<Record<AiriMoodId, string>> = { ...base.moodRouting };
  if (raw.moodRouting && typeof raw.moodRouting === 'object') {
    for (const [mood, target] of Object.entries(raw.moodRouting)) {
      if (typeof target === 'string' && target in mergedPresets) {
        moodRouting[mood as AiriMoodId] = target;
      }
    }
  }

  return {
    version: 1,
    presets: mergedPresets,
    eventRouting,
    moodRouting,
  };
}

/**
 * Maps a preset's named styles (`Normal`, `Happy`, `Angry`, `Sad`, `Sweet`) onto
 * the exact `style_names` index order returned dynamically by VoiSona Talk `/voices/{name}/{version}`.
 */
export function buildStyleWeightsArray(
  styles: Record<VoiSonaStyleKey, number>,
  voiceStyleNames: readonly string[]
): number[] {
  const order = voiceStyleNames.length > 0 ? voiceStyleNames : VOISONA_STYLE_KEYS;
  const weights = order.map((styleName) => {
    const exact = (styles as Record<string, number>)[styleName];
    if (typeof exact === 'number' && Number.isFinite(exact)) {
      return Math.max(0, Math.min(1, Number(exact.toFixed(3))));
    }
    const lower = styleName.toLowerCase();
    for (const [k, v] of Object.entries(styles)) {
      if (k.toLowerCase() === lower && typeof v === 'number' && Number.isFinite(v)) {
        return Math.max(0, Math.min(1, Number(v.toFixed(3))));
      }
    }
    return 0;
  });

  if (weights.every((w) => w <= 0) && weights.length > 0) {
    weights[0] = 1;
  }
  return weights;
}

export type VoiSonaSpeechKind = 'isolated_vocab' | 'sentence';

/**
 * Automatically infers whether an utterance is an isolated vocab/kanji flashcard
 * (no trailing 。/、/？/！ so neutral flashcards keep pure neutral pitch contour)
 * versus a natural spoken sentence (preserves 、 pauses, 。 termination, ？/！ contours).
 */
export function inferVoiSonaSpeechKind(
  text: string,
  owner?: 'airi' | 'kanji',
  explicitKind?: VoiSonaSpeechKind
): VoiSonaSpeechKind {
  if (explicitKind) return explicitKind;
  const trimmed = text.trim();
  if (owner === 'airi') return 'sentence';
  // Explicit sentence punctuation or long multi-clause phrase => sentence
  if (/[。、？！?!]/.test(trimmed)) return 'sentence';
  if (trimmed.length >= 16) return 'sentence';
  return 'isolated_vocab';
}

/**
 * Official VoiSona Talk Japanese input & prosody sanitizer (verified live against `ui_ja_JP@2.0.0` `/text-analyses`):
 * - Strips TSML XML-disallowed characters (`<`, `>`, `&`) and control chars.
 * - Strips accidental ASCII/full-width spaces and newlines inside Japanese words/sentences.
 * - Prevents stacked long vowel marks (`ー{2,}` -> `ー`) so Talk never synthesizes `ああああ`.
 * - Preserves `っ`/`ッ`, `ん`/`ン`, and small kana.
 * - Strips raw `’` (U+FF07) from plain REST `text` (live test proved VoiSona parses it as a closing quote
 *   `pos_group1="括弧閉"` in raw text; devoicing like `です -> d,e|s,U` is automatic in VoiSona's dictionary,
 *   while `’` belongs strictly inside the User Dictionary / reading override box).
 * - Preserves mid-sentence `……` in `sentence` mode (verified native `is_leader="1"` +130ms quiet kuudere beat!),
 *   normalizes ASCII `...` to `……`, and strips leading `……` before short fillers like `ん？` so they keep
 *   their natural filler reading (`フィラー`).
 * - Normalizes ASCII `?`/`!` to full-width `？`/`！` (`is_question="1"` / `is_exclamation="1"`).
 * - For `isolated_vocab` flashcards: strips stray `、`, `。`, `？`, `！`, `…` for clean neutral pitch.
 */
export function sanitizeTextForVoiSonaTalk(
  rawText: string,
  kind: VoiSonaSpeechKind
): string {
  if (!rawText) return '';

  let s = rawText
    // 1. Disallowed TSML XML characters & invisible control chars
    .replace(/[<>&\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    // 2. Strip decorative brackets that add awkward prosody artifacts
    .replace(/[「」『』【】]/g, '')
    // 3. Strip raw right-single-quote / full-width apostrophe from plain REST text (parsed as quote, not devoicing)
    .replace(/[\u2019\uFF07]/g, '')
    // 4. Normalize full-width/half-width sentence punctuation
    .replace(/\?/g, '？')
    .replace(/!/g, '！')
    .replace(/,/g, '、')
    // 5. Collapse stacked long vowel marks (はーーーーい -> はーい)
    .replace(/ー{2,}/g, 'ー')
    // 6. Collapse accidental newlines into phrase breaks (for sentences) or empty (for vocab)
    .replace(/\r?\n+/g, kind === 'sentence' ? '、' : '')
    // 7. Strip accidental half-width & full-width spaces (keep space ONLY between Latin letters)
    .replace(/[\u3000\t]+/g, '')
    .replace(/(?<![A-Za-z0-9]) +| +(?![A-Za-z0-9])/g, '');

  if (kind === 'isolated_vocab') {
    // Never leave stray 、/。/？/！/… on isolated neutral flashcards!
    s = s.replace(/[、。？！…⋯.]+/g, '').trim();
    return s.slice(0, 140);
  }

  // Normalize ellipses to VoiSona's native `……` leader pause (`is_leader="1"`, +130ms silence beat)
  s = s
    .replace(/[…⋯]+/g, '……')
    .replace(/\.{2,}/g, '……')
    // Avoid turning `ん？` from natural filler into particle `助動詞` via leading `……`
    .replace(/^……(?=ん[？。]?$)/, '')
    .replace(/、{2,}/g, '、')
    .replace(/。{2,}/g, '。')
    .replace(/、([。？！])/g, '$1')
    .replace(/([。？！])、/g, '$1')
    .replace(/^、+/, '')
    .replace(/、+$/, '')
    .trim();

  // Settle sentence-final intonation cleanly with 。 (unless already ended with ？/！/……)
  if (s && !/[。？！]$/.test(s) && !s.endsWith('……')) {
    s = `${s}。`;
  }
  return s.slice(0, 180);
}

/**
 * Builds a dynamic crisp Japanese reading announcement for any kanji or word
 * modeled on the user's `dictionary_crisp` signature line:
 *   e.g. `「集中」` + `しゅうちゅう` -> `集中。読み方は、しゅうちゅう。`
 */
export function buildDictionaryReadingAnnouncement(
  term: string,
  readingKana: string,
  shortDefinitionJp?: string
): string {
  const cleanTerm = sanitizeTextForVoiSonaTalk(term, 'isolated_vocab');
  const cleanReading = sanitizeTextForVoiSonaTalk(readingKana, 'isolated_vocab');
  if (!cleanTerm && !cleanReading) return '';
  if (shortDefinitionJp) {
    const cleanDef = sanitizeTextForVoiSonaTalk(shortDefinitionJp, 'sentence');
    return sanitizeTextForVoiSonaTalk(
      `${cleanTerm}。${cleanDef}読み方は、${cleanReading}。`,
      'sentence'
    );
  }
  if (!cleanReading || cleanTerm === cleanReading) {
    return cleanTerm || cleanReading;
  }
  return sanitizeTextForVoiSonaTalk(`${cleanTerm}。読み方は、${cleanReading}。`, 'sentence');
}
