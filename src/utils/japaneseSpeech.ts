/**
 * Kurogane Kanji Japanese Anime / Vocaloid-Style Pronunciation Engine.
 *
 * Playback Cascade (0 Gemini quota):
 * 1. Local VOICEVOX (127.0.0.1:50021) / AivisSpeech (10101) — authentic Japanese anime voicebanks
 *    (Nekotsuka Bii, Amehare Hau, NurseRobot Type-T, SAYO, Kasukabe Tsumugi, Zundamon, etc.)
 * 2. Server Free Neural Seiyuu (`POST /api/tts/ja`) — ja-JP-NanamiNeural cached to disk & browser
 *    AudioBuffer, sculpted through a lightweight Web Audio formant + airy high-shelf chain for a
 *    soft, delicate Kaai-Yuki / anime seiyuu vocal timbre out of the box!
 * 3. Upgraded Browser Web Speech API fallback (for offline / static GitHub Pages deployments).
 */

import {
  JP_NEURAL_PRESETS,
  type JpNeuralPresetId,
  type JpVoicePreferences,
  type JpVoiceServerStatus,
  loadJpVoicePrefs,
} from '../engine/jpVoiceCatalog';

interface DecodedClientClip {
  buffer: AudioBuffer;
  engine: 'neural' | 'voicevox';
  voiceLabel: string;
}

const CLIENT_AUDIO_CACHE_MAX = 160;
const clientAudioCache = new Map<string, DecodedClientClip>();
let sharedAudioCtx: AudioContext | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeFetchController: AbortController | null = null;
let speakSeq = 0;
let serverTtsDisabledUntil = 0;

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
    const data = (await res.json()) as JpVoiceServerStatus & { ok?: boolean };
    return {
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

function playDecodedClip(
  clip: DecodedClientClip,
  prefs: JpVoicePreferences,
  rateOverride?: number
): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  if (activeSourceNode) {
    try {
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
    typeof rateOverride === 'number' && Number.isFinite(rateOverride)
      ? Math.max(0.75, Math.min(1.25, rateOverride / 0.92))
      : 1.0;

  // For built-in Neural clips, apply gentle acoustic formant lift & airy Vocaloid/anime EQ!
  // For native VOICEVOX clips, preserve the authentic anime voicebank untouched.
  if (clip.engine === 'neural') {
    const pitchLift = 1 + prefs.pitchOffset * 0.012;
    source.playbackRate.value = Math.max(
      0.78,
      Math.min(1.32, preset.formantPlaybackRate * pitchLift * extraRate)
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
    airShelf.gain.value = preset.airShelfDb;

    const outGain = ctx.createGain();
    outGain.gain.value = 0.96;

    source.connect(hp);
    hp.connect(chestTrim);
    chestTrim.connect(airShelf);

    if (preset.velvetLowpassHz) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = preset.velvetLowpassHz;
      airShelf.connect(lp);
      lp.connect(outGain);
    } else {
      airShelf.connect(outGain);
    }
    outGain.connect(ctx.destination);
  } else {
    source.playbackRate.value = Math.max(0.8, Math.min(1.25, extraRate));
    source.connect(ctx.destination);
  }

  activeSourceNode = source;
  source.onended = () => {
    if (activeSourceNode === source) {
      activeSourceNode = null;
    }
  };
  source.start(0);
  return true;
}

function speakBrowserFallback(
  text: string,
  prefs: JpVoicePreferences,
  rateOverride?: number
): boolean {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    const baseRate = typeof rateOverride === 'number' ? rateOverride : 0.94 * prefs.speedScale;
    utter.rate = Math.max(0.68, Math.min(1.25, baseRate));

    // Brighter, softer pitch shaping per preset even in static browser fallback
    const presetPitch =
      prefs.neuralPresetId === 'hina_bright'
        ? 1.24
        : prefs.neuralPresetId === 'yuki_soft'
          ? 1.18
          : prefs.neuralPresetId === 'airi_kuudere'
            ? 1.06
            : 1.0;
    utter.pitch = Math.max(0.8, Math.min(1.5, presetPitch + prefs.pitchOffset * 0.04));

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

    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export interface SpeakJapaneseOptions {
  rate?: number;
  prefsOverride?: Partial<JpVoicePreferences>;
}

/**
 * Speaks Japanese text (kanji readings, words, or preview phrases) using Kurogane's
 * Dual VOICEVOX + Formant-Sculpted Neural Seiyuu engine (default: Yuki Soft · 歌愛風),
 * falling back seamlessly to tuned browser Web Speech if offline or on static GitHub Pages.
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

  stopJapaneseSpeech();
  const mySeq = ++speakSeq;

  // Browser-only mode OR temporary server backoff (e.g., static GitHub Pages)
  if (prefs.engine === 'browser' || Date.now() < serverTtsDisabledUntil) {
    return speakBrowserFallback(cleanText, prefs, opts.rate);
  }

  const cacheKey = `${prefs.engine}|${prefs.neuralPresetId}|${prefs.voicevoxSpeakerId ?? 'auto'}|${prefs.speedScale}|${prefs.pitchOffset}|${cleanText}`;
  const cachedClip = clientAudioCache.get(cacheKey);
  if (cachedClip) {
    return playDecodedClip(cachedClip, prefs, opts.rate);
  }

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
      engine: prefs.engine,
      neuralPresetId: prefs.neuralPresetId as JpNeuralPresetId,
      voicevoxSpeakerId: prefs.voicevoxSpeakerId,
      speedScale: prefs.speedScale,
      pitchOffset: prefs.pitchOffset,
    }),
  })
    .then(async (res) => {
      if (!res.ok) {
        if (res.status === 404 || res.status === 405) {
          // Static host without /api/tts/ja -> back off for 5 min cleanly
          serverTtsDisabledUntil = Date.now() + 5 * 60 * 1000;
        }
        throw new Error(`TTS HTTP ${res.status}`);
      }
      const engineHeader = res.headers.get('X-Kurogane-TTS-Engine');
      const voiceHeader = res.headers.get('X-Kurogane-TTS-Voice') || '';
      const arrBuf = await res.arrayBuffer();
      if (mySeq !== speakSeq || controller.signal.aborted) return;

      const audioCtx = ctx ?? getAudioContext();
      if (!audioCtx) {
        speakBrowserFallback(cleanText, prefs, opts.rate);
        return;
      }

      const decoded = await audioCtx.decodeAudioData(arrBuf.slice(0));
      if (mySeq !== speakSeq || controller.signal.aborted) return;

      const clip: DecodedClientClip = {
        buffer: decoded,
        engine: engineHeader === 'voicevox' ? 'voicevox' : 'neural',
        voiceLabel: voiceHeader ? decodeURIComponent(voiceHeader) : prefs.neuralPresetId,
      };
      if (clientAudioCache.size >= CLIENT_AUDIO_CACHE_MAX) {
        const oldest = clientAudioCache.keys().next().value;
        if (oldest) clientAudioCache.delete(oldest);
      }
      clientAudioCache.set(cacheKey, clip);
      playDecodedClip(clip, prefs, opts.rate);
    })
    .catch((err: unknown) => {
      if (err instanceof Error && err.name === 'AbortError') return;
      if (mySeq !== speakSeq) return;
      speakBrowserFallback(cleanText, prefs, opts.rate);
    })
    .finally(() => {
      if (activeFetchController === controller) {
        activeFetchController = null;
      }
    });

  return true;
}
