/**
 * Single Source of Truth for Kurogane Kanji's Japanese Anime / Vocaloid-Inspired Voice System.
 *
 * Supports:
 * 1. Zero-install Free Neural Seiyuu presets (powered by ja-JP-NanamiNeural + acoustic formant/air sculpting
 *    for a delicate Kaai-Yuki / soft anime seiyuu vocal timbre out of the box, 0 Gemini quota!).
 * 2. Automatic local VOICEVOX (127.0.0.1:50021) & AivisSpeech (127.0.0.1:10101) bridge for real
 *    Japanese Vocaloid/UTAU-community voicebanks (Nekotsuka Bii, Amehare Hau, NurseRobot Type-T, SAYO, etc.).
 * 3. Graceful upgraded Browser Web Speech API fallback when offline or on static GitHub Pages.
 */

export type JpVoiceEngineMode = 'auto' | 'voisona' | 'neural' | 'voicevox' | 'browser';
export type JpNeuralPresetId =
  | 'yuki_soft'
  | 'airi_kuudere'
  | 'hina_bright'
  | 'nanami_clear';

export interface JpNeuralVoicePreset {
  id: JpNeuralPresetId;
  label: string;
  jpLabel: string;
  vibeTag: string;
  description: string;
  edgeVoice: string;
  /** Synthesis fundamental pitch offset in Hz */
  synthPitchHz: number;
  /** Synthesis speaking rate adjustment in % (negative slows slightly to compensate formant lift) */
  synthRatePct: number;
  /** Web Audio playbackRate (>1.0 lifts BOTH pitch & vocal-tract formants for a youthful anime/Vocaloid timbre!) */
  formantPlaybackRate: number;
  /** Gentle high-shelf air EQ gain (dB) around 6.5 kHz for breathy Vocaloid softness */
  airShelfDb: number;
  /** Gentle low-mid chest resonance trim (dB) around 250 Hz for lighter youthful clarity */
  chestTrimDb: number;
  /** Optional soft velvet low-pass cutoff (Hz) for hushed kuudere intimacy */
  velvetLowpassHz?: number;
  /** Sample Japanese preview phrase */
  previewText: string;
}

export const JP_NEURAL_PRESETS: Record<JpNeuralPresetId, JpNeuralVoicePreset> = {
  yuki_soft: {
    id: 'yuki_soft',
    label: 'Yuki Soft',
    jpLabel: '歌愛風',
    vibeTag: 'Vocaloid Soft',
    description: 'Delicate, airy, youthful Kaai-Yuki-inspired tone with soft formant lift.',
    edgeVoice: 'ja-JP-NanamiNeural',
    synthPitchHz: 18,
    synthRatePct: -13,
    formantPlaybackRate: 1.13,
    airShelfDb: 3.5,
    chestTrimDb: -2.5,
    previewText: 'みず、すいようび。ゆっくり一緒に覚えようね。',
  },
  airi_kuudere: {
    id: 'airi_kuudere',
    label: 'AI.RI Kuudere',
    jpLabel: '白神アイリ',
    vibeTag: 'Soft Kuudere',
    description: 'Quiet, composed, whisper-soft anime voice tailored to AI.RI Shirokami.',
    edgeVoice: 'ja-JP-NanamiNeural',
    synthPitchHz: 6,
    synthRatePct: -10,
    formantPlaybackRate: 1.05,
    airShelfDb: 2.0,
    chestTrimDb: -1.0,
    velvetLowpassHz: 9500,
    previewText: '確認済み。みず、すいようび。落ち着いて聞いて。',
  },
  hina_bright: {
    id: 'hina_bright',
    label: 'Hina Seiyuu',
    jpLabel: '元気アニメ',
    vibeTag: 'Cute Anime',
    description: 'Bright, sweet, expressive anime heroine energy for lively repetition.',
    edgeVoice: 'ja-JP-NanamiNeural',
    synthPitchHz: 26,
    synthRatePct: -6,
    formantPlaybackRate: 1.11,
    airShelfDb: 4.0,
    chestTrimDb: -2.0,
    previewText: 'やったね！みず、すいようび、ばっちりだよ！',
  },
  nanami_clear: {
    id: 'nanami_clear',
    label: 'Nanami Tokyo',
    jpLabel: '標準東京',
    vibeTag: 'Natural Clear',
    description: 'Pure standard Tokyo female pronunciation with zero formant shift.',
    edgeVoice: 'ja-JP-NanamiNeural',
    synthPitchHz: 0,
    synthRatePct: -4,
    formantPlaybackRate: 1.0,
    airShelfDb: 0,
    chestTrimDb: 0,
    previewText: 'みず、すいようび。綺麗な発音で確認しましょう。',
  },
};

export const JP_NEURAL_PRESET_ORDER: JpNeuralPresetId[] = [
  'yuki_soft',
  'airi_kuudere',
  'hina_bright',
  'nanami_clear',
];

export interface VoicevoxSpeakerOption {
  id: number;
  characterName: string;
  styleName: string;
  displayName: string;
  priorityRank: number;
  badge?: string;
}

export interface JpVoiceServerStatus {
  voisonaConfigured: boolean;
  voisonaAvailable: boolean;
  voisonaBaseUrl?: string;
  voisonaVoiceName?: string;
  voisonaVoiceVersion?: string;
  voisonaDisplayName?: string;
  voisonaStyleNames: string[];
  voisonaPresetCount: number;
  voisonaCacheCount: number;
  neuralAvailable: boolean;
  voicevoxAvailable: boolean;
  voicevoxEngineLabel?: 'VOICEVOX' | 'AivisSpeech';
  voicevoxBaseUrl?: string;
  voicevoxSpeakers: VoicevoxSpeakerOption[];
  recommendedVoicevoxId: number | null;
  cacheEntries: number;
}

export interface JpVoicePreferences {
  engine: JpVoiceEngineMode;
  neuralPresetId: JpNeuralPresetId;
  voicevoxSpeakerId: number | null;
  /** User multiplier on playback speed (0.75..1.25) */
  speedScale: number;
  /** Gentle extra pitch trim (-4..+6) */
  pitchOffset: number;
}

export const DEFAULT_JP_VOICE_PREFS: JpVoicePreferences = {
  engine: 'auto',
  neuralPresetId: 'yuki_soft',
  voicevoxSpeakerId: null,
  speedScale: 1.0,
  pitchOffset: 0,
};

export const JP_VOICE_PREFS_STORAGE_KEY = 'kurogane_jp_voice_prefs_v1';
export const JP_VOICE_PREFS_CHANGE_EVENT = 'kurogane-jp-voice-prefs-change';

/**
 * Curated VOICEVOX / AivisSpeech character ranking putting delicate Kaai-Yuki-like
 * and soft AI.RI kuudere anime voicebanks at the very top of the cast list.
 */
const VOICEVOX_PRIORITY_RULES: Array<{
  pattern: RegExp;
  rank: number;
  badge: string;
}> = [
  { pattern: /猫使ビィ|nekotsuka\s*bii/i, rank: 1, badge: 'Kaai Yuki Vibe' },
  { pattern: /雨晴はう|amehare\s*hau/i, rank: 2, badge: 'Soft Cute Anime' },
  { pattern: /ナースロボ|nurse\s*robot/i, rank: 3, badge: 'AI.RI Kuudere' },
  { pattern: /小夜|sayo/i, rank: 4, badge: 'Quiet Soft Girl' },
  { pattern: /中国うさぎ|chugoku\s*usagi/i, rank: 5, badge: 'Delicate Whisper' },
  { pattern: /冥鳴ひまり|meimei\s*himari/i, rank: 6, badge: 'Soft Anime' },
  { pattern: /春日部つむぎ|kasukabe\s*tsumugi/i, rank: 7, badge: 'Cute Casual' },
  { pattern: /ずんだもん|zundamon/i, rank: 8, badge: 'Classic Cute' },
  { pattern: /四国めたん|shikoku\s*metan/i, rank: 9, badge: 'Clear Anime' },
  { pattern: /whitecul|もち子|波音リツ|猫使アル/i, rank: 10, badge: 'Vocaloid/UTAU' },
];

export function rankVoicevoxSpeakers(
  rawSpeakers: Array<{
    name?: string;
    styles?: Array<{ id?: number; name?: string }>;
  }>
): VoicevoxSpeakerOption[] {
  const flattened: VoicevoxSpeakerOption[] = [];
  for (const sp of rawSpeakers) {
    const charName = typeof sp?.name === 'string' ? sp.name.trim() : '';
    if (!charName || !Array.isArray(sp.styles)) continue;
    const rule = VOICEVOX_PRIORITY_RULES.find((r) => r.pattern.test(charName));
    for (const st of sp.styles) {
      if (typeof st?.id !== 'number' || !Number.isFinite(st.id)) continue;
      const styleName = typeof st.name === 'string' ? st.name.trim() : 'ノーマル';
      const isNormalStyle = /ノーマル|normal|落ち着き|ささやき|おちつき|やさしい/i.test(styleName);
      const baseRank = rule ? rule.rank * 10 : 500;
      const rank = baseRank + (isNormalStyle ? 0 : 3);
      flattened.push({
        id: st.id,
        characterName: charName,
        styleName,
        displayName: `${charName} (${styleName})`,
        priorityRank: rank,
        badge: rule?.badge,
      });
    }
  }
  return flattened.sort((a, b) => a.priorityRank - b.priorityRank || a.id - b.id);
}

export function loadJpVoicePrefs(): JpVoicePreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_JP_VOICE_PREFS };
  try {
    const raw = window.localStorage.getItem(JP_VOICE_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_JP_VOICE_PREFS };
    const parsed = JSON.parse(raw) as Partial<JpVoicePreferences>;
    const engine: JpVoiceEngineMode =
      parsed.engine === 'auto' ||
      parsed.engine === 'voisona' ||
      parsed.engine === 'neural' ||
      parsed.engine === 'voicevox' ||
      parsed.engine === 'browser'
        ? parsed.engine
        : 'auto';
    const neuralPresetId: JpNeuralPresetId =
      parsed.neuralPresetId && parsed.neuralPresetId in JP_NEURAL_PRESETS
        ? (parsed.neuralPresetId as JpNeuralPresetId)
        : 'yuki_soft';
    const voicevoxSpeakerId =
      typeof parsed.voicevoxSpeakerId === 'number' && Number.isFinite(parsed.voicevoxSpeakerId)
        ? Math.max(0, Math.round(parsed.voicevoxSpeakerId))
        : null;
    const speedScale =
      typeof parsed.speedScale === 'number' && Number.isFinite(parsed.speedScale)
        ? Math.max(0.75, Math.min(1.25, Number(parsed.speedScale.toFixed(2))))
        : 1.0;
    const pitchOffset =
      typeof parsed.pitchOffset === 'number' && Number.isFinite(parsed.pitchOffset)
        ? Math.max(-4, Math.min(6, Math.round(parsed.pitchOffset)))
        : 0;
    return {
      engine,
      neuralPresetId,
      voicevoxSpeakerId,
      speedScale,
      pitchOffset,
    };
  } catch {
    return { ...DEFAULT_JP_VOICE_PREFS };
  }
}

export function saveJpVoicePrefs(prefs: JpVoicePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JP_VOICE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(
      new CustomEvent<JpVoicePreferences>(JP_VOICE_PREFS_CHANGE_EVENT, { detail: prefs })
    );
  } catch {
    // Ignore storage quota/privacy errors
  }
}
