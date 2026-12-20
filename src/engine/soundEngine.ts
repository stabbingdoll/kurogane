import { useSyncExternalStore } from 'react';

export type SoundEffectName =
  | 'uiClick'
  | 'uiHover'
  | 'stageSelect'
  | 'choiceSelect'
  | 'correct'
  | 'perfect'
  | 'wrong'
  | 'roundLost'
  | 'hint'
  | 'typingKey'
  | 'forgeAccept'
  | 'xpTick'
  | 'learned'
  | 'bonus'
  | 'auraUnlock'
  | 'rankUp'
  | 'modalOpen'
  | 'modalClose'
  | 'pinDigit'
  | 'pinUnlock'
  | 'pinError'
  | 'sessionFinish';

interface SoundPrefs {
  enabled: boolean;
  volume: number; // 0..1
}

const SOUND_PREFS_KEY = 'kurogane_sound_prefs_v1';

function loadSoundPrefs(): SoundPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { enabled: true, volume: 0.72 };
    }
    const raw = window.localStorage.getItem(SOUND_PREFS_KEY);
    if (!raw) return { enabled: true, volume: 0.72 };
    const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0.05, Math.min(1, parsed.volume))
          : 0.72,
    };
  } catch {
    return { enabled: true, volume: 0.72 };
  }
}

let soundPrefs: SoundPrefs = loadSoundPrefs();
const listeners = new Set<() => void>();

function emitPrefs() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SOUND_PREFS_KEY, JSON.stringify(soundPrefs));
    }
  } catch {
    // ignore storage quota
  }
  listeners.forEach((l) => l());
}

export function setSoundEnabled(enabled: boolean): void {
  soundPrefs = { ...soundPrefs, enabled };
  emitPrefs();
  if (enabled) {
    playSound('uiClick');
  }
}

export function toggleSoundEnabled(): void {
  setSoundEnabled(!soundPrefs.enabled);
}

export function setSoundVolume(volume: number): void {
  soundPrefs = { ...soundPrefs, volume: Math.max(0.05, Math.min(1, volume)) };
  emitPrefs();
}

export function useSoundSettings(): SoundPrefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => soundPrefs,
    () => soundPrefs
  );
}

// =============================================================================
// BESPOKE WEB AUDIO SYNTHESIZER — Tactile Gacha × Cyber-Forge Acoustic Palette
// =============================================================================

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastHoverAt = 0;

function ensureAudioGraph(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === 'undefined') return null;
  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtxCtor) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtxCtor();
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.14;

    masterGain = audioCtx.createGain();
    masterGain.gain.value = soundPrefs.volume;

    masterGain.connect(compressor);
    compressor.connect(audioCtx.destination);
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  if (masterGain) {
    masterGain.gain.setTargetAtTime(soundPrefs.volume, audioCtx.currentTime, 0.015);
  }

  return masterGain ? { ctx: audioCtx, out: masterGain } : null;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function semi(freq: number, semitones: number): number {
  return freq * Math.pow(2, semitones / 12);
}

/** Plays a sculpted crystalline harmonic voice (sine core + optional shimmer overtone). */
function playVoice(
  ctx: AudioContext,
  out: GainNode,
  opts: {
    freq: number;
    endFreq?: number;
    startOffset?: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
    attack?: number;
    overtoneRatio?: number;
    overtoneGain?: number;
    pan?: number;
  }
) {
  const now = ctx.currentTime + (opts.startOffset ?? 0);
  const attack = opts.attack ?? 0.006;

  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration);
  }

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(opts.gain, now + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  let dest: AudioNode = out;
  if (typeof ctx.createStereoPanner === 'function' && opts.pan) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, opts.pan));
    panner.connect(out);
    dest = panner;
  }

  osc.connect(env);
  env.connect(dest);
  osc.start(now);
  osc.stop(now + opts.duration + 0.02);

  if (opts.overtoneRatio && opts.overtoneGain) {
    const hOsc = ctx.createOscillator();
    const hEnv = ctx.createGain();
    hOsc.type = 'sine';
    hOsc.frequency.setValueAtTime(opts.freq * opts.overtoneRatio, now);
    hEnv.gain.setValueAtTime(0.0001, now);
    hEnv.gain.linearRampToValueAtTime(opts.overtoneGain, now + attack * 0.8);
    hEnv.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration * 0.72);
    hOsc.connect(hEnv);
    hEnv.connect(dest);
    hOsc.start(now);
    hOsc.stop(now + opts.duration * 0.75 + 0.02);
  }
}

/** Short filtered noise transient giving switches & mechanical keys real ceramic/tactile snap. */
function playTransient(
  ctx: AudioContext,
  out: GainNode,
  opts: {
    startOffset?: number;
    duration: number;
    centerFreq: number;
    q?: number;
    gain: number;
    filterType?: BiquadFilterType;
  }
) {
  const now = ctx.currentTime + (opts.startOffset ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType ?? 'bandpass';
  filter.frequency.setValueAtTime(opts.centerFreq, now);
  filter.Q.value = opts.q ?? 2.2;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(opts.gain, now + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(out);

  src.start(now);
  src.stop(now + opts.duration + 0.015);
}

export interface PlaySoundOptions {
  /** Active streak / combo count for subtle musical pitch escalation */
  combo?: number;
  /** Optional pitch variance (e.g. for keypad digits 0..9) */
  pitchIndex?: number;
}

export function playSound(name: SoundEffectName, opts: PlaySoundOptions = {}): void {
  if (!soundPrefs.enabled) return;

  if (name === 'uiHover') {
    const nowMs = performance.now();
    if (nowMs - lastHoverAt < 75) return;
    lastHoverAt = nowMs;
  }

  const graph = ensureAudioGraph();
  if (!graph) return;
  const { ctx, out } = graph;

  const comboShift = Math.min(7, Math.max(0, Math.floor(opts.combo ?? 0)));

  switch (name) {
    case 'uiClick': {
      // Crisp obsidian-glass mechanical switch tap
      playVoice(ctx, out, { freq: 520, endFreq: 210, duration: 0.045, gain: 0.14, type: 'triangle', attack: 0.002 });
      playTransient(ctx, out, { duration: 0.018, centerFreq: 2800, q: 2.0, gain: 0.09 });
      break;
    }

    case 'uiHover': {
      // Whisper-soft airy crystal tick
      playVoice(ctx, out, { freq: 1480, endFreq: 1760, duration: 0.032, gain: 0.025, type: 'sine', attack: 0.004 });
      break;
    }

    case 'stageSelect': {
      // Deep cyber-anvil resonance + harmonic shimmer (pairs with Shader Burst!)
      playVoice(ctx, out, { freq: 196, endFreq: 147, duration: 0.24, gain: 0.18, type: 'triangle', attack: 0.004 });
      playVoice(ctx, out, {
        freq: 587.33,
        duration: 0.34,
        gain: 0.13,
        overtoneRatio: 2.0,
        overtoneGain: 0.055,
        pan: -0.18,
      });
      playVoice(ctx, out, {
        freq: 880,
        startOffset: 0.045,
        duration: 0.36,
        gain: 0.11,
        overtoneRatio: 2.0,
        overtoneGain: 0.045,
        pan: 0.18,
      });
      playTransient(ctx, out, { duration: 0.028, centerFreq: 3400, q: 1.5, gain: 0.08 });
      break;
    }

    case 'choiceSelect': {
      // Tactile gacha pill press (warm rounded glass pop)
      playVoice(ctx, out, { freq: 390, endFreq: 540, duration: 0.055, gain: 0.14, type: 'sine', attack: 0.003 });
      playTransient(ctx, out, { duration: 0.016, centerFreq: 2200, q: 2.5, gain: 0.07 });
      break;
    }

    case 'correct': {
      // Luminous Japanese Yo-pentatonic bell chime (escalates subtly with streak)
      const root = semi(587.33, comboShift * 0.5); // D5 climbing
      playVoice(ctx, out, { freq: root, duration: 0.28, gain: 0.16, overtoneRatio: 2.0, overtoneGain: 0.06, pan: -0.2 });
      playVoice(ctx, out, {
        freq: root * 1.5,
        startOffset: 0.055,
        duration: 0.36,
        gain: 0.17,
        overtoneRatio: 2.0,
        overtoneGain: 0.07,
        pan: 0.2,
      });
      playVoice(ctx, out, {
        freq: root * 2.0,
        startOffset: 0.11,
        duration: 0.42,
        gain: 0.12,
        overtoneRatio: 1.5,
        overtoneGain: 0.04,
      });
      break;
    }

    case 'perfect': {
      // Radiant sparkling gacha 5-star crystalline cascade
      const root = semi(587.33, comboShift * 0.5);
      const ratios = [1, 1.25, 1.5, 2.0, 2.5];
      ratios.forEach((r, idx) => {
        playVoice(ctx, out, {
          freq: root * r,
          startOffset: idx * 0.048,
          duration: 0.42 + idx * 0.04,
          gain: idx === ratios.length - 1 ? 0.14 : 0.15,
          overtoneRatio: 2.0,
          overtoneGain: 0.06,
          pan: (idx - 2) * 0.22,
        });
      });
      playTransient(ctx, out, { startOffset: 0.06, duration: 0.06, centerFreq: 6200, q: 3.0, gain: 0.045, filterType: 'highpass' });
      break;
    }

    case 'wrong': {
      // Soft damped wood-glass double thud (clear feedback, never grating)
      playVoice(ctx, out, { freq: 230, endFreq: 175, duration: 0.13, gain: 0.19, type: 'triangle', attack: 0.004 });
      playVoice(ctx, out, {
        freq: 195,
        endFreq: 142,
        startOffset: 0.075,
        duration: 0.16,
        gain: 0.17,
        type: 'triangle',
        attack: 0.004,
      });
      playTransient(ctx, out, { duration: 0.022, centerFreq: 850, q: 1.8, gain: 0.07 });
      break;
    }

    case 'roundLost': {
      // Deep obsidian descending loss resonance
      const notes = [293.66, 246.94, 196.0];
      notes.forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          endFreq: f * 0.96,
          startOffset: idx * 0.11,
          duration: 0.34,
          gain: 0.15,
          type: 'triangle',
          attack: 0.008,
        });
      });
      break;
    }

    case 'hint': {
      // Mystical ethereal whisper chime
      playVoice(ctx, out, { freq: 880, duration: 0.38, gain: 0.1, overtoneRatio: 2.0, overtoneGain: 0.035, pan: -0.25 });
      playVoice(ctx, out, {
        freq: 1318.5,
        startOffset: 0.08,
        duration: 0.48,
        gain: 0.11,
        overtoneRatio: 1.5,
        overtoneGain: 0.035,
        pan: 0.25,
      });
      break;
    }

    case 'typingKey': {
      // Creamy custom mechanical keycap thock + subtle glass ping
      const jitter = 0.95 + Math.random() * 0.1;
      playVoice(ctx, out, { freq: 290 * jitter, endFreq: 140 * jitter, duration: 0.034, gain: 0.13, type: 'triangle', attack: 0.0015 });
      playTransient(ctx, out, { duration: 0.014, centerFreq: 2100 * jitter, q: 2.2, gain: 0.085 });
      break;
    }

    case 'forgeAccept': {
      // Molten gold anvil-crystal forge chime!
      const notes = [523.25, 783.99, 987.77, 1174.66]; // C5 G5 B5 D6
      notes.forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: idx * 0.055,
          duration: 0.46,
          gain: 0.15,
          overtoneRatio: 2.5,
          overtoneGain: 0.05,
          pan: (idx - 1.5) * 0.24,
        });
      });
      playTransient(ctx, out, { duration: 0.03, centerFreq: 4800, q: 2.5, gain: 0.06 });
      break;
    }

    case 'xpTick': {
      const f = semi(987.77, (opts.pitchIndex ?? 0) % 7);
      playVoice(ctx, out, { freq: f, endFreq: f * 1.12, duration: 0.065, gain: 0.09, type: 'sine', attack: 0.002 });
      break;
    }

    case 'learned': {
      // Warm gacha discovery chord (kanji acquainted / brand-new word unlocked)
      const chord = [392.0, 587.33, 739.99, 880.0, 1174.66]; // Gmaj9 shimmer
      chord.forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: idx * 0.055,
          duration: 0.62,
          gain: 0.12,
          overtoneRatio: 2.0,
          overtoneGain: 0.04,
          pan: (idx - 2) * 0.2,
        });
      });
      break;
    }

    case 'bonus': {
      // Sparkling fast-par / Select-All / Enhanced difficulty burst
      const arpeg = [659.25, 880.0, 1174.66, 1318.51, 1760.0];
      arpeg.forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: idx * 0.04,
          duration: 0.34,
          gain: 0.12,
          overtoneRatio: 2.0,
          overtoneGain: 0.045,
          pan: (idx - 2) * 0.22,
        });
      });
      break;
    }

    case 'auraUnlock': {
      // Celestial shimmering harmonic bloom when a Living Glyph Aura evolves
      const notes = [440, 659.25, 880, 1108.73, 1318.51, 1760];
      notes.forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: idx * 0.065,
          duration: 0.85,
          gain: 0.11,
          attack: 0.02,
          overtoneRatio: 2.0,
          overtoneGain: 0.05,
          pan: (idx % 2 === 0 ? -1 : 1) * 0.35,
        });
      });
      break;
    }

    case 'rankUp': {
      // Epic multi-stage Cyberpunk Gacha Rank Promotion Fanfare!
      // 1. Sub impact pulse
      playVoice(ctx, out, { freq: 110, endFreq: 55, duration: 0.45, gain: 0.26, type: 'sine', attack: 0.005 });
      // 2. Ascending pentatonic cyber sweep
      const sweep = [440, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      sweep.forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: 0.06 + idx * 0.062,
          duration: 0.55 + idx * 0.06,
          gain: 0.13,
          overtoneRatio: 2.0,
          overtoneGain: 0.055,
          pan: (idx - 3) * 0.2,
        });
      });
      // 3. Final radiant golden apex chord
      [523.25, 783.99, 1046.5, 1567.98, 2093.0].forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: 0.48,
          duration: 1.05,
          gain: 0.1,
          attack: 0.025,
          overtoneRatio: 2.0,
          overtoneGain: 0.035,
          pan: (idx - 2) * 0.26,
        });
      });
      break;
    }

    case 'sessionFinish': {
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: idx * 0.07,
          duration: 0.58,
          gain: 0.12,
          overtoneRatio: 2.0,
          overtoneGain: 0.04,
          pan: (idx - 2) * 0.22,
        });
      });
      break;
    }

    case 'modalOpen': {
      playVoice(ctx, out, { freq: 380, endFreq: 720, duration: 0.09, gain: 0.09, type: 'sine', attack: 0.005 });
      playTransient(ctx, out, { duration: 0.022, centerFreq: 3200, q: 1.8, gain: 0.045 });
      break;
    }

    case 'modalClose': {
      playVoice(ctx, out, { freq: 640, endFreq: 320, duration: 0.08, gain: 0.08, type: 'sine', attack: 0.004 });
      break;
    }

    case 'pinDigit': {
      const idx = opts.pitchIndex ?? 0;
      playVoice(ctx, out, { freq: semi(620, idx), duration: 0.065, gain: 0.12, type: 'sine', attack: 0.002 });
      playTransient(ctx, out, { duration: 0.014, centerFreq: 2600, q: 2.5, gain: 0.06 });
      break;
    }

    case 'pinUnlock': {
      [587.33, 880, 1174.66, 1760].forEach((f, idx) => {
        playVoice(ctx, out, {
          freq: f,
          startOffset: idx * 0.05,
          duration: 0.34,
          gain: 0.13,
          overtoneRatio: 2.0,
          overtoneGain: 0.045,
        });
      });
      break;
    }

    case 'pinError': {
      playVoice(ctx, out, { freq: 185, endFreq: 135, duration: 0.14, gain: 0.17, type: 'sawtooth', attack: 0.004 });
      playVoice(ctx, out, { freq: 155, endFreq: 110, startOffset: 0.09, duration: 0.18, gain: 0.15, type: 'triangle', attack: 0.004 });
      break;
    }
  }
}
