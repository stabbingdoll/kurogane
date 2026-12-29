/**
 * Kurogane Kanji Japanese Anime / VoiSona Talk (Ui) / VOICEVOX / Neural Pronunciation & AI.RI Voice Engine.
 *
 * Playback Cascade (0 Gemini quota):
 * 1. Local VoiSona Talk REST API (127.0.0.1:32766, e.g. personal licensed `Ui` / 雨衣):
 *    - Lossless raw `.wav` playback backed by permanent `.kurogane-tts-cache/voisona-ui/` disk cache.
 *    - 9+ user-editable Mood Presets (`dictionary_crisp`, `default_deadpan`, `calm_correct`,
 *      `rare_praise`, `deadpan_tease`, `calm_miss`, `crucible_alert`, `gentle_care`, `late_night_whisper`).
 * 2. Local VOICEVOX (127.0.0.1:50021) / AivisSpeech (10101) — authentic Japanese anime voicebanks
 *    with automatic SAME-CHARACTER emotional style switching.
 * 3. Server Free Neural Seiyuu (`POST /api/tts/ja`) — ja-JP-NanamiNeural cached to disk & browser
 *    AudioBuffer, sculpted through a lightweight Web Audio formant + airy high-shelf chain.
 * 4. Upgraded Browser Web Speech API fallback (for offline / static GitHub Pages deployments).
 */

import {
  type AiriVoiceEmotion,
  loadAiriAutoVoiceEnabled,
} from '../engine/airiVoiceDirector';
import {
  JP_NEURAL_PRESETS,
  type JpNeuralPresetId,
  type JpVoicePreferences,
  type JpVoiceServerStatus,
  loadJpVoicePrefs,
} from '../engine/jpVoiceCatalog';
import {
  createDefaultVoiSonaPresetStore,
  normalizeVoiSonaPresetStore,
  type VoiSonaPresetDefinition,
  type VoiSonaPresetStoreData,
  type VoiSonaSpeechKind,
} from '../engine/voisonaPresets';

export interface JapaneseSpeechLiveState {
  active: boolean;
  owner: 'airi' | 'kanji';
  emotion: AiriVoiceEmotion;
  text: string;
  voiceLabel?: string;
  playbackStatus?: 'idle' | 'loading' | 'playing' | 'failed';
  lastFailureReason?: string;
  /** Persists the exact VoiSona / VOICEVOX / Neural voicebank + style from the most recent utterance */
  lastVoiceLabel?: string;
  lastEngine?: 'voisona' | 'voicevox' | 'neural' | 'browser';
  lastEmotion?: AiriVoiceEmotion;
  lastPresetId?: string;
}

interface DecodedClientClip {
  buffer: AudioBuffer;
  engine: 'voisona' | 'neural' | 'voicevox';
  voiceLabel: string;
  presetId?: string;
}

const CLIENT_AUDIO_CACHE_MAX = 260;
const clientAudioCache = new Map<string, DecodedClientClip>();
const speechStateListeners = new Set<(st: JapaneseSpeechLiveState) => void>();

let liveSpeechState: JapaneseSpeechLiveState = {
  active: false,
  owner: 'airi',
  emotion: 'normal',
  text: '',
  playbackStatus: 'idle',
};
import { getVoiceVolume, subscribeSoundPrefs } from '../engine/soundEngine';

let sharedAudioCtx: AudioContext | null = null;
let sharedVoiceGain: GainNode | null = null;
let voiceGainSubscribed = false;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeFetchController: AbortController | null = null;
let speakSeq = 0;
let serverTtsDisabledUntil = 0;

export function clearClientAudioCache(): void {
  clientAudioCache.clear();
}

function emitSpeechState(next: JapaneseSpeechLiveState): void {
  liveSpeechState = next;
  speechStateListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function getJapaneseSpeechLiveState(): JapaneseSpeechLiveState {
  return liveSpeechState;
}

export function subscribeJapaneseSpeechState(
  listener: (st: JapaneseSpeechLiveState) => void
): () => void {
  speechStateListeners.add(listener);
  return () => {
    speechStateListeners.delete(listener);
  };
}

function getVoiceGainNode(ctx: AudioContext): GainNode {
  if (!sharedVoiceGain || sharedVoiceGain.context !== ctx) {
    sharedVoiceGain = ctx.createGain();
    sharedVoiceGain.gain.value = getVoiceVolume();
    sharedVoiceGain.connect(ctx.destination);
  }
  if (!voiceGainSubscribed) {
    voiceGainSubscribed = true;
    subscribeSoundPrefs(() => {
      if (sharedVoiceGain && sharedAudioCtx) {
        try {
          sharedVoiceGain.gain.setTargetAtTime(
            getVoiceVolume(),
            sharedAudioCtx.currentTime,
            0.015
          );
        } catch {
          // ignore if closed
        }
      }
    });
  }
  return sharedVoiceGain;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function stopJapaneseSpeech(): void {
  speakSeq += 1;
  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }
  if (activeSourceNode) {
    try {
      activeSourceNode.onended = null;
      activeSourceNode.stop();
      activeSourceNode.disconnect();
    } catch {
      // Already stopped
    }
    activeSourceNode = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
  if (liveSpeechState.active) {
    emitSpeechState({
      ...liveSpeechState,
      active: false,
      text: '',
    });
  }
}

export function isJapaneseSpeechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    typeof fetch === 'function' ||
    ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined')
  );
}

export async function fetchJpVoiceServerStatus(
  forceRefresh = false
): Promise<JpVoiceServerStatus | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  try {
    const res = await fetch(`/api/tts/status${forceRefresh ? '?refresh=1' : ''}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<JpVoiceServerStatus> & { ok?: boolean };
    return {
      voisonaConfigured: Boolean(data.voisonaConfigured),
      voisonaAvailable: Boolean(data.voisonaAvailable),
      voisonaBaseUrl: data.voisonaBaseUrl,
      voisonaVoiceName: data.voisonaVoiceName,
      voisonaVoiceVersion: data.voisonaVoiceVersion,
      voisonaDisplayName: data.voisonaDisplayName,
      voisonaStyleNames: Array.isArray(data.voisonaStyleNames)
        ? data.voisonaStyleNames
        : ['Normal', 'Happy', 'Angry', 'Sad', 'Sweet'],
      voisonaPresetCount: typeof data.voisonaPresetCount === 'number' ? data.voisonaPresetCount : 9,
      voisonaCacheCount: typeof data.voisonaCacheCount === 'number' ? data.voisonaCacheCount : 0,
      neuralAvailable: Boolean(data.neuralAvailable),
      voicevoxAvailable: Boolean(data.voicevoxAvailable),
      voicevoxEngineLabel: data.voicevoxEngineLabel,
      voicevoxBaseUrl: data.voicevoxBaseUrl,
      voicevoxSpeakers: Array.isArray(data.voicevoxSpeakers) ? data.voicevoxSpeakers : [],
      recommendedVoicevoxId:
        typeof data.recommendedVoicevoxId === 'number' ? data.recommendedVoicevoxId : null,
      cacheEntries: typeof data.cacheEntries === 'number' ? data.cacheEntries : 0,
    };
  } catch {
    return null;
  }
}

export async function fetchVoiSonaPresetStore(): Promise<VoiSonaPresetStoreData> {
  try {
    const res = await fetch('/api/tts/voisona/presets', { cache: 'no-store' });
    if (!res.ok) return createDefaultVoiSonaPresetStore();
    const json = (await res.json()) as { store?: Partial<VoiSonaPresetStoreData> };
    return normalizeVoiSonaPresetStore(json.store);
  } catch {
    return createDefaultVoiSonaPresetStore();
  }
}

export async function saveVoiSonaPresetStore(
  store: VoiSonaPresetStoreData
): Promise<VoiSonaPresetStoreData | null> {
  try {
    const res = await fetch('/api/tts/voisona/presets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { store?: Partial<VoiSonaPresetStoreData> };
    clearClientAudioCache();
    return normalizeVoiSonaPresetStore(json.store);
  } catch {
    return null;
  }
}

export async function resetVoiSonaPresetStore(): Promise<VoiSonaPresetStoreData | null> {
  try {
    const res = await fetch('/api/tts/voisona/presets/reset', {
      method: 'POST',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { store?: Partial<VoiSonaPresetStoreData> };
    clearClientAudioCache();
    return normalizeVoiSonaPresetStore(json.store);
  } catch {
    return null;
  }
}

function playDecodedClip(
  clip: DecodedClientClip,
  prefs: JpVoicePreferences,
  meta: {
    seq: number;
    owner: 'airi' | 'kanji';
    emotion: AiriVoiceEmotion;
    text: string;
    rateOverride?: number;
    onPlaybackStart?: (info: { engine: 'voisona' | 'voicevox' | 'neural' | 'browser'; voiceLabel: string }) => void;
    onPlaybackFail?: (reason: string) => void;
  }
): boolean {
  const ctx = getAudioContext();
  if (!ctx) {
    emitSpeechState({
      ...liveSpeechState,
      active: false,
      text: '',
      playbackStatus: 'failed',
      lastFailureReason: 'audio_context_unavailable',
    });
    meta.onPlaybackFail?.('audio_context_unavailable');
    return false;
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  if (activeSourceNode) {
    try {
      activeSourceNode.onended = null;
      activeSourceNode.stop();
      activeSourceNode.disconnect();
    } catch {
      // Ignore
    }
    activeSourceNode = null;
  }

  const source = ctx.createBufferSource();
  source.buffer = clip.buffer;
  const preset = JP_NEURAL_PRESETS[prefs.neuralPresetId] ?? JP_NEURAL_PRESETS.yuki_soft;
  const extraRate =
    typeof meta.rateOverride === 'number' && Number.isFinite(meta.rateOverride)
      ? Math.max(0.75, Math.min(1.25, meta.rateOverride / 0.92))
      : 1.0;

  if (clip.engine === 'neural') {
    const pitchLift = 1 + prefs.pitchOffset * 0.012;
    const emotionLift =
      meta.emotion === 'happy' ? 1.02 : meta.emotion === 'whisper' ? 0.985 : 1.0;
    source.playbackRate.value = Math.max(
      0.78,
      Math.min(1.32, preset.formantPlaybackRate * pitchLift * emotionLift * extraRate)
    );

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;

    const chestTrim = ctx.createBiquadFilter();
    chestTrim.type = 'peaking';
    chestTrim.frequency.value = 250;
    chestTrim.Q.value = 1.1;
    chestTrim.gain.value = preset.chestTrimDb;

    const airShelf = ctx.createBiquadFilter();
    airShelf.type = 'highshelf';
    airShelf.frequency.value = 6500;
    airShelf.gain.value =
      meta.emotion === 'whisper' ? preset.airShelfDb + 1.5 : preset.airShelfDb;

    const outGain = ctx.createGain();
    outGain.gain.value = meta.emotion === 'whisper' ? 0.88 : 0.96;

    source.connect(hp);
    hp.connect(chestTrim);
    chestTrim.connect(airShelf);

    const lowpassHz =
      meta.emotion === 'whisper'
        ? Math.min(preset.velvetLowpassHz ?? 8200, 8200)
        : preset.velvetLowpassHz;

    if (lowpassHz) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = lowpassHz;
      airShelf.connect(lp);
      lp.connect(outGain);
    } else {
      airShelf.connect(outGain);
    }
    const voiceGain = getVoiceGainNode(ctx);
    outGain.connect(voiceGain);
  } else {
    // Native lossless VoiSona Talk (Ui) & VOICEVOX already synthesized at the requested speed!
    // NEVER touch Web Audio playbackRate here, or formants & pitch shift off-character.
    source.playbackRate.value = 1.0;
    const voiceGain = getVoiceGainNode(ctx);
    source.connect(voiceGain);
  }

  activeSourceNode = source;

  source.onended = () => {
    if (activeSourceNode === source) {
      activeSourceNode = null;
    }
    if (meta.seq === speakSeq) {
      emitSpeechState({
        active: false,
        owner: meta.owner,
        emotion: meta.emotion,
        text: '',
        voiceLabel: clip.voiceLabel,
        playbackStatus: 'idle',
        lastVoiceLabel: clip.voiceLabel,
        lastEngine: clip.engine,
        lastEmotion: meta.emotion,
        lastPresetId: clip.presetId,
      });
    }
  };
  try {
    source.start(0);
  } catch {
    if (activeSourceNode === source) {
      activeSourceNode = null;
    }
    try {
      source.disconnect();
    } catch {
      // ignore
    }
    emitSpeechState({
      ...liveSpeechState,
      active: false,
      text: '',
      playbackStatus: 'failed',
      lastFailureReason: 'audio_decode_or_start_failed',
    });
    meta.onPlaybackFail?.('audio_decode_or_start_failed');
    return false;
  }

  emitSpeechState({
    active: true,
    owner: meta.owner,
    emotion: meta.emotion,
    text: meta.text,
    voiceLabel: clip.voiceLabel,
    playbackStatus: 'playing',
    lastFailureReason: undefined,
    lastVoiceLabel: clip.voiceLabel,
    lastEngine: clip.engine,
    lastEmotion: meta.emotion,
    lastPresetId: clip.presetId,
  });
  meta.onPlaybackStart?.({ engine: clip.engine, voiceLabel: clip.voiceLabel });
  return true;
}

function speakBrowserFallback(
  text: string,
  prefs: JpVoicePreferences,
  meta: {
    seq: number;
    owner: 'airi' | 'kanji';
    emotion: AiriVoiceEmotion;
    rateOverride?: number;
    onPlaybackStart?: (info: { engine: 'voisona' | 'voicevox' | 'neural' | 'browser'; voiceLabel: string }) => void;
    onPlaybackFail?: (reason: string) => void;
  }
): boolean {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    emitSpeechState({
      ...liveSpeechState,
      active: false,
      text: '',
      playbackStatus: 'failed',
      lastFailureReason: 'browser_tts_unavailable',
    });
    meta.onPlaybackFail?.('browser_tts_unavailable');
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.volume = Math.max(0, Math.min(1, getVoiceVolume()));
    const baseRate =
      typeof meta.rateOverride === 'number' ? meta.rateOverride : 0.94 * prefs.speedScale;
    utter.rate = Math.max(
      0.68,
      Math.min(1.25, meta.emotion === 'whisper' ? baseRate * 0.94 : baseRate)
    );

    const presetPitch =
      prefs.neuralPresetId === 'hina_bright'
        ? 1.24
        : prefs.neuralPresetId === 'yuki_soft'
          ? 1.18
          : prefs.neuralPresetId === 'airi_kuudere'
            ? 1.06
            : 1.0;
    const emotionPitch =
      meta.emotion === 'happy' ? 0.06 : meta.emotion === 'whisper' ? -0.05 : 0;
    utter.pitch = Math.max(
      0.8,
      Math.min(1.5, presetPitch + emotionPitch + prefs.pitchOffset * 0.04)
    );

    const voices = synth.getVoices();
    const jpVoice =
      voices.find(
        (v) =>
          v.lang.toLowerCase().startsWith('ja') &&
          /aoi|mayu|nanami|shiori|kyoko|google|haruka|ayumi|o-ren/i.test(v.name)
      ) ?? voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jpVoice) {
      utter.voice = jpVoice;
    }

    const browserLabel = jpVoice?.name ?? 'Browser TTS';
    let started = false;
    let failed = false;
    let startTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      startTimer = null;
      if (meta.seq !== speakSeq || started || failed) return;
      if (synth.speaking) {
        started = true;
        emitSpeechState({
          active: true,
          owner: meta.owner,
          emotion: meta.emotion,
          text,
          voiceLabel: browserLabel,
          playbackStatus: 'playing',
          lastFailureReason: undefined,
          lastVoiceLabel: browserLabel,
          lastEngine: 'browser',
          lastEmotion: meta.emotion,
        });
        meta.onPlaybackStart?.({ engine: 'browser', voiceLabel: browserLabel });
        return;
      }
      failed = true;
      emitSpeechState({
        active: false,
        owner: meta.owner,
        emotion: meta.emotion,
        text: '',
        voiceLabel: browserLabel,
        playbackStatus: 'failed',
        lastFailureReason: 'browser_tts_suppressed',
        lastVoiceLabel: browserLabel,
        lastEngine: 'browser',
        lastEmotion: meta.emotion,
      });
      meta.onPlaybackFail?.('browser_tts_suppressed');
    }, 900);

    const clearTimer = () => {
      if (startTimer !== null) {
        clearTimeout(startTimer);
        startTimer = null;
      }
    };

    utter.onstart = () => {
      clearTimer();
      if (meta.seq === speakSeq && !started && !failed) {
        started = true;
        emitSpeechState({
          active: true,
          owner: meta.owner,
          emotion: meta.emotion,
          text,
          voiceLabel: browserLabel,
          playbackStatus: 'playing',
          lastFailureReason: undefined,
          lastVoiceLabel: browserLabel,
          lastEngine: 'browser',
          lastEmotion: meta.emotion,
        });
        meta.onPlaybackStart?.({ engine: 'browser', voiceLabel: browserLabel });
      }
    };
    const finish = () => {
      clearTimer();
      if (meta.seq === speakSeq && !failed) {
        emitSpeechState({
          active: false,
          owner: meta.owner,
          emotion: meta.emotion,
          text: '',
          voiceLabel: browserLabel,
          playbackStatus: 'idle',
          lastVoiceLabel: browserLabel,
          lastEngine: 'browser',
          lastEmotion: meta.emotion,
        });
      }
    };
    utter.onend = finish;
    utter.onerror = () => {
      clearTimer();
      if (meta.seq === speakSeq && !started && !failed) {
        failed = true;
        emitSpeechState({
          active: false,
          owner: meta.owner,
          emotion: meta.emotion,
          text: '',
          voiceLabel: browserLabel,
          playbackStatus: 'failed',
          lastFailureReason: 'browser_tts_error',
          lastVoiceLabel: browserLabel,
          lastEngine: 'browser',
          lastEmotion: meta.emotion,
        });
        meta.onPlaybackFail?.('browser_tts_error');
        return;
      }
      finish();
    };

    synth.speak(utter);
    return true;
  } catch {
    emitSpeechState({
      ...liveSpeechState,
      active: false,
      text: '',
      playbackStatus: 'failed',
      lastFailureReason: 'browser_tts_error',
    });
    meta.onPlaybackFail?.('browser_tts_error');
    return false;
  }
}

export interface SpeakJapaneseOptions {
  rate?: number;
  emotion?: AiriVoiceEmotion;
  owner?: 'airi' | 'kanji';
  voisonaPresetId?: string;
  voisonaPresetOverride?: Partial<VoiSonaPresetDefinition>;
  speechKind?: VoiSonaSpeechKind;
  /** Optional verified pure-kana fallback so VoiSona Ui never falls back to older TTS on rare kanji/symbols */
  fallbackText?: string;
  prefsOverride?: Partial<JpVoicePreferences>;
  onPlaybackStart?: (info: { engine: 'voisona' | 'voicevox' | 'neural' | 'browser'; voiceLabel: string }) => void;
  onPlaybackFail?: (reason: string) => void;
}

/**
 * Speaks Japanese text (kanji readings, words, choices, or AI.RI dialogue) using Kurogane's
 * Triple VoiSona Talk (Ui) + VOICEVOX + Formant-Sculpted Neural Seiyuu engine!
 */
export function speakJapanese(
  text: string,
  rateOrOpts: number | SpeakJapaneseOptions = 0.92
): boolean {
  const cleanText = text?.trim();
  if (!cleanText || !isJapaneseSpeechSupported()) return false;

  const opts: SpeakJapaneseOptions =
    typeof rateOrOpts === 'number' ? { rate: rateOrOpts } : rateOrOpts;
  const saved = loadJpVoicePrefs();
  const prefs: JpVoicePreferences = opts.prefsOverride
    ? { ...saved, ...opts.prefsOverride }
    : saved;
  const emotion: AiriVoiceEmotion = opts.emotion ?? 'normal';
  const owner: 'airi' | 'kanji' = opts.owner ?? 'kanji';
  const voisonaPresetId =
    opts.voisonaPresetId ?? (owner === 'kanji' ? 'dictionary_crisp' : undefined);

  stopJapaneseSpeech();
  const mySeq = ++speakSeq;

  if (prefs.engine === 'browser' || Date.now() < serverTtsDisabledUntil) {
    return speakBrowserFallback(cleanText, prefs, {
      seq: mySeq,
      owner,
      emotion,
      rateOverride: opts.rate,
      onPlaybackStart: opts.onPlaybackStart,
      onPlaybackFail: opts.onPlaybackFail,
    });
  }

  const bypassClientCache = Boolean(opts.voisonaPresetOverride);
  const cacheKey = `${prefs.engine}|${prefs.neuralPresetId}|${prefs.voicevoxSpeakerId ?? 'auto'}|${voisonaPresetId ?? 'auto'}|${owner}|${opts.speechKind ?? 'auto'}|${emotion}|${prefs.speedScale}|${prefs.pitchOffset}|${cleanText}`;
  if (!bypassClientCache) {
    const cachedClip = clientAudioCache.get(cacheKey);
    if (cachedClip) {
      return playDecodedClip(cachedClip, prefs, {
        seq: mySeq,
        owner,
        emotion,
        text: cleanText,
        onPlaybackStart: opts.onPlaybackStart,
        onPlaybackFail: opts.onPlaybackFail,
      });
    }
  }

  emitSpeechState({
    ...liveSpeechState,
    active: false,
    owner,
    emotion,
    text: cleanText,
    playbackStatus: 'loading',
    lastFailureReason: undefined,
  });

  // Unlock AudioContext immediately inside the user gesture turn before async fetch!
  const ctx = getAudioContext();
  const controller = new AbortController();
  activeFetchController = controller;

  void fetch('/api/tts/ja', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: controller.signal,
    body: JSON.stringify({
      text: cleanText,
      fallbackText: opts.fallbackText?.trim() || undefined,
      engine: prefs.engine,
      neuralPresetId: prefs.neuralPresetId as JpNeuralPresetId,
      voicevoxSpeakerId: prefs.voicevoxSpeakerId,
      speedScale: prefs.speedScale,
      pitchOffset: prefs.pitchOffset,
      emotion,
      owner,
      voisonaPresetId,
      speechKind: opts.speechKind,
      voisonaPresetOverride: opts.voisonaPresetOverride,
    }),
  })
    .then(async (res) => {
      if (!res.ok) {
        if (res.status === 404 || res.status === 405) {
          serverTtsDisabledUntil = Date.now() + 5 * 60 * 1000;
        }
        throw new Error(`TTS HTTP ${res.status}`);
      }
      const engineHeader = res.headers.get('X-Kurogane-TTS-Engine');
      const voiceHeader = res.headers.get('X-Kurogane-TTS-Voice') || '';
      const presetHeader = res.headers.get('X-Kurogane-TTS-Preset') || '';
      const arrBuf = await res.arrayBuffer();
      if (mySeq !== speakSeq || controller.signal.aborted) return;

      const audioCtx = ctx ?? getAudioContext();
      if (!audioCtx) {
        speakBrowserFallback(cleanText, prefs, {
          seq: mySeq,
          owner,
          emotion,
          rateOverride: opts.rate,
          onPlaybackStart: opts.onPlaybackStart,
          onPlaybackFail: opts.onPlaybackFail,
        });
        return;
      }

      const decoded = await audioCtx.decodeAudioData(arrBuf.slice(0));
      if (mySeq !== speakSeq || controller.signal.aborted) return;

      const resolvedEngine: 'voisona' | 'voicevox' | 'neural' =
        engineHeader === 'voisona'
          ? 'voisona'
          : engineHeader === 'voicevox'
            ? 'voicevox'
            : 'neural';

      const clip: DecodedClientClip = {
        buffer: decoded,
        engine: resolvedEngine,
        voiceLabel: voiceHeader ? decodeURIComponent(voiceHeader) : prefs.neuralPresetId,
        presetId: presetHeader ? decodeURIComponent(presetHeader) : voisonaPresetId,
      };
      // NEVER poison the client cache with a degraded fallback (neural/voicevox) when engine
      // prefers VoiSona Ui ('auto' or 'voisona'), so the very next playback retries Ui!
      const isDegradedFallback =
        (prefs.engine === 'auto' || prefs.engine === 'voisona') && resolvedEngine !== 'voisona';
      if (!bypassClientCache && !isDegradedFallback) {
        if (clientAudioCache.size >= CLIENT_AUDIO_CACHE_MAX) {
          const oldest = clientAudioCache.keys().next().value;
          if (oldest) clientAudioCache.delete(oldest);
        }
        clientAudioCache.set(cacheKey, clip);
      }
      playDecodedClip(clip, prefs, {
        seq: mySeq,
        owner,
        emotion,
        text: cleanText,
        rateOverride: opts.rate,
        onPlaybackStart: opts.onPlaybackStart,
        onPlaybackFail: opts.onPlaybackFail,
      });
    })
    .catch((err: unknown) => {
      if (err instanceof Error && err.name === 'AbortError') return;
      if (mySeq !== speakSeq) return;
      const startedFallback = speakBrowserFallback(cleanText, prefs, {
        seq: mySeq,
        owner,
        emotion,
        rateOverride: opts.rate,
        onPlaybackStart: opts.onPlaybackStart,
        onPlaybackFail: opts.onPlaybackFail,
      });
      if (!startedFallback) {
        emitSpeechState({
          ...liveSpeechState,
          active: false,
          text: '',
          playbackStatus: 'failed',
          lastFailureReason: 'tts_http_and_browser_unavailable',
        });
        opts.onPlaybackFail?.('tts_http_and_browser_unavailable');
      }
    })
    .finally(() => {
      if (activeFetchController === controller) {
        activeFetchController = null;
      }
    });

  return true;
}

/**
 * Convenience helper for AI.RI's living voice reactions, hint comments, choice callouts,
 * pose samples, and interactive kanji clicks.
 * Respects AI.RI's Auto-Voice toggle unless `force: true` (for direct user taps on kanji/poses!).
 */
export function speakAiriVoice(
  text: string,
  opts?: {
    emotion?: AiriVoiceEmotion;
    voisonaPresetId?: string;
    speechKind?: VoiSonaSpeechKind;
    fallbackText?: string;
    force?: boolean;
    rate?: number;
    onPlaybackStart?: (info: { engine: 'voisona' | 'voicevox' | 'neural' | 'browser'; voiceLabel: string }) => void;
    onPlaybackFail?: (reason: string) => void;
  }
): boolean {
  if (!text?.trim()) return false;
  if (!opts?.force && !loadAiriAutoVoiceEnabled()) return false;
  return speakJapanese(text, {
    emotion: opts?.emotion ?? 'normal',
    voisonaPresetId: opts?.voisonaPresetId,
    speechKind: opts?.speechKind,
    fallbackText: opts?.fallbackText,
    owner: 'airi',
    rate: opts?.rate,
    onPlaybackStart: opts?.onPlaybackStart,
    onPlaybackFail: opts?.onPlaybackFail,
  });
}
