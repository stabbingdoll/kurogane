import { useSyncExternalStore } from 'react';

// =============================================================================
// KUROGANE 50-SOUND STUDIO AUDIO ENGINE
// Signature Palette: MiSide (Frutiger Aero × Dreamcore × Nostalgic Y2K Console)
// Musical Key: F Major 9 / D Minor 9 (Warm, Glossy, Hypnotic, In-Key Harmony)
// Supports Hybrid Custom File Overrides (/sfx/<name>.mp3|.wav) with Auto-Trim!
// =============================================================================

export type SoundEffectName =
  // Section 1: Evolving Bonus Points Ladder (5)
  | 'bonusTier1'
  | 'bonusTier2'
  | 'bonusTier3'
  | 'bonusTier4'
  | 'bonusTier5'
  // Section 2: Winning Streak Escalation (4)
  | 'winStreak3'
  | 'winStreak5'
  | 'winStreak8'
  | 'winStreak12'
  // Section 3: Losing Streak & Comeback (3)
  | 'loseStreak2'
  | 'loseStreak3'
  | 'streakComeback'
  // Section 4: Aura Triggering & Awakening (3)
  | 'auraTrigger'
  | 'auraUnlockStandard'
  | 'auraUnlockRare'
  // Section 5: Learning, Rescue & Mastery Milestones (5)
  | 'kanjiFirstSeen'
  | 'kanjiAcquainted'
  | 'kanjiMastered'
  | 'kanjiRescued'
  | 'nuanceUnlock'
  // Section 6: Leveling Up, Mastery Ranks & S-F Grades (8)
  | 'xpGainTick'
  | 'rankUpStandard'
  | 'rankUpPrestige'
  | 'kiwamiSealUnlock'
  | 'gradeS'
  | 'gradeAB'
  | 'gradeCD'
  | 'gradeF'
  // Section 7: Core Gameplay, Golden Forge & Promotion Trials (10)
  | 'correct'
  | 'perfect'
  | 'wrong'
  | 'roundLost'
  | 'hintBishoujo'
  | 'forgeOpen'
  | 'forgeAccept'
  | 'forgeFail'
  | 'promotionTrialStart'
  | 'promotionTrialPass'
  // Section 8: Menus, Tactile UI, Shaders & Theme Switch (9)
  | 'uiClick'
  | 'uiHover'
  | 'choiceSelect'
  | 'stageSelect'
  | 'modeLaunch'
  | 'typingKey'
  | 'modalOpen'
  | 'modalClose'
  | 'themeSwitch'
  // Section 9: Dev Only Vault 1101 (3)
  | 'pinDigit'
  | 'pinUnlock'
  | 'pinError'
  // Backward-compatible legacy aliases
  | 'hint'
  | 'xpTick'
  | 'learned'
  | 'bonus'
  | 'auraUnlock'
  | 'rankUp'
  | 'sessionFinish';

export type SoundCategoryId =
  | 'bonus'
  | 'winStreak'
  | 'loseStreak'
  | 'aura'
  | 'learning'
  | 'ranks'
  | 'gameplay'
  | 'ui'
  | 'vault';

export interface SoundCatalogItem {
  id: SoundEffectName;
  category: SoundCategoryId;
  label: string;
  trigger: string;
  vibe: string;
}

export const SOUND_CATEGORIES: Array<{ id: SoundCategoryId; title: string; accent: string }> = [
  { id: 'bonus', title: 'Evolving Bonus Ladder (5)', accent: '#38bdf8' },
  { id: 'winStreak', title: 'Winning Streaks (4)', accent: '#f5d076' },
  { id: 'loseStreak', title: 'Losing Streaks & Comeback (3)', accent: '#f472b6' },
  { id: 'aura', title: 'Living Auras (3)', accent: '#c084fc' },
  { id: 'learning', title: 'Learning & Rescue (5)', accent: '#34d399' },
  { id: 'ranks', title: 'Ranks, Seals & Grades (8)', accent: '#fbbf24' },
  { id: 'gameplay', title: 'Gameplay & Forge (10)', accent: '#60a5fa' },
  { id: 'ui', title: 'Menus, Shaders & UI (9)', accent: '#a1a1aa' },
  { id: 'vault', title: 'Dev Vault 1101 (3)', accent: '#fb7185' },
];

export const SOUND_CATALOG: SoundCatalogItem[] = [
  // 1. Evolving Bonus Ladder
  { id: 'bonusTier1', category: 'bonus', label: 'Bonus Tier 1', trigger: '+10–25 bonus pts', vibe: 'Glossy Aero glass droplet' },
  { id: 'bonusTier2', category: 'bonus', label: 'Bonus Tier 2', trigger: '+26–50 bonus pts (Speed Par)', vibe: '2-note bubbly Y2K chime' },
  { id: 'bonusTier3', category: 'bonus', label: 'Bonus Tier 3', trigger: '+51–85 bonus pts (Speed + Streak)', vibe: '3-note Rhodes + glass triad' },
  { id: 'bonusTier4', category: 'bonus', label: 'Bonus Tier 4', trigger: '+86–130 bonus pts (Hard + Fast)', vibe: '5-note Maj9 cascade + warm pad' },
  { id: 'bonusTier5', category: 'bonus', label: 'Bonus Tier 5 · Jackpot', trigger: '+131+ bonus pts (Max Mult)', vibe: 'SSR prism waterfall + sub bloom' },
  // 2. Winning Streaks
  { id: 'winStreak3', category: 'winStreak', label: '3× Streak · Ignition', trigger: '3 clean answers in a row', vibe: 'Bubbly Y2K synth rise' },
  { id: 'winStreak5', category: 'winStreak', label: '5× Streak · Blaze', trigger: '5 clean answers in a row', vibe: 'Dreamy synthwave sweep + chord' },
  { id: 'winStreak8', category: 'winStreak', label: '8× Streak · Overdrive', trigger: '8 clean answers in a row', vibe: 'High-energy glass chord burst' },
  { id: 'winStreak12', category: 'winStreak', label: '12×+ · Kiwami Unstoppable', trigger: '12+ clean answers in a row', vibe: 'Deep bass bloom + celestial Maj9' },
  // 3. Losing Streaks & Comeback
  { id: 'loseStreak2', category: 'loseStreak', label: '2× Slump · Cracked', trigger: '2 consecutive misses/losses', vibe: 'Gently detuned lo-fi Rhodes drop' },
  { id: 'loseStreak3', category: 'loseStreak', label: '3×+ Slump · Cold Forge', trigger: '3+ consecutive misses/losses', vibe: 'MiSide tape pitch-droop + glitch' },
  { id: 'streakComeback', category: 'loseStreak', label: 'Comeback · Restored', trigger: 'Clean solve after 2×+ slump', vibe: 'Micro-glitch snap → warm glossy chord' },
  // 4. Auras
  { id: 'auraTrigger', category: 'aura', label: 'Aura Trigger', trigger: 'Unlocked Living Aura flares', vibe: 'Silky Frutiger Aero shimmer wave' },
  { id: 'auraUnlockStandard', category: 'aura', label: 'Aura Unlock (Standard)', trigger: 'Standard Living Aura unlocked', vibe: 'Bubbly sparkles → warm Rhodes' },
  { id: 'auraUnlockRare', category: 'aura', label: 'Aura Awakening (Rare)', trigger: 'Rare / Mode-2 Aura unlocked', vibe: 'Dreamcore swell → prism bell chord' },
  // 5. Learning & Rescue
  { id: 'kanjiFirstSeen', category: 'learning', label: 'Kanji First Seen', trigger: 'Brand-new unseen kanji', vibe: 'Soft paper-air whisper + Rhodes note' },
  { id: 'kanjiAcquainted', category: 'learning', label: 'Kanji Acquainted', trigger: 'Crosses FSRS Acquainted bar', vibe: 'Cozy 3-note Rhodes + glass triad' },
  { id: 'kanjiMastered', category: 'learning', label: 'Kanji Mastered', trigger: 'Reaches full FSRS mastery', vibe: 'Radiant console achievement chord' },
  { id: 'kanjiRescued', category: 'learning', label: 'Kanji Rescued', trigger: 'Failing kanji fixed in Rescue', vibe: 'Warm restorative harp-bell lift' },
  { id: 'nuanceUnlock', category: 'learning', label: 'Nuance Unlocked', trigger: 'New meaning nuance in Mode 1', vibe: 'Quick 2-note Y2K digital glint' },
  // 6. Ranks, Seals & Grades
  { id: 'xpGainTick', category: 'ranks', label: 'XP Gain Tick', trigger: 'XP rolling into rank bar', vibe: 'Tiny bright bubbly glass pip' },
  { id: 'rankUpStandard', category: 'ranks', label: 'Rank Up (Ranks 2–6)', trigger: 'Mastery Rank promotion 2–6', vibe: 'Sparkling 2000s RPG fanfare' },
  { id: 'rankUpPrestige', category: 'ranks', label: 'Prestige Rank Up (7–12)', trigger: 'High-tier Prestige Rank 7–12', vibe: 'Deep analog bloom + soaring chord' },
  { id: 'kiwamiSealUnlock', category: 'ranks', label: 'Kiwami Seal 「極」', trigger: 'Mode 3 Crucible Seal earned', vibe: 'Ceremonial bell + synthwave chord' },
  { id: 'gradeS', category: 'ranks', label: 'S-Rank Victory', trigger: 'Session finished with S Grade', vibe: 'Euphoric Frutiger Aero fanfare' },
  { id: 'gradeAB', category: 'ranks', label: 'A / B-Rank Clear', trigger: 'Session finished with A or B', vibe: 'Cozy proud 2000s clear chime' },
  { id: 'gradeCD', category: 'ranks', label: 'C / D-Rank Wrap', trigger: 'Session finished with C or D', vibe: 'Calm lo-fi Rhodes cadence' },
  { id: 'gradeF', category: 'ranks', label: 'F-Rank Regroup', trigger: 'Session finished with F Grade', vibe: 'Eerie detuned MiSide minor fade' },
  // 7. Gameplay & Forge
  { id: 'correct', category: 'gameplay', label: 'Correct Answer', trigger: 'Standard right answer', vibe: 'Glossy 2-note glass + Rhodes chime' },
  { id: 'perfect', category: 'gameplay', label: 'Perfect Recall', trigger: 'Zero-hint 1st-try solve', vibe: 'Sparkling 3-note Frutiger Aero crit' },
  { id: 'wrong', category: 'gameplay', label: 'Wrong Attempt', trigger: 'Wrong choice or typing guess', vibe: 'Muted lo-fi low synth double-blip' },
  { id: 'roundLost', category: 'gameplay', label: 'Round Lost / Give Up', trigger: '0 pts / 0 XP loss', vibe: 'Detuned low chime tape sigh' },
  { id: 'hintBishoujo', category: 'gameplay', label: 'Bishoujo Hint', trigger: 'Hint or companion tip summoned', vibe: 'Cozy dating-sim celesta twinkle' },
  { id: 'forgeOpen', category: 'gameplay', label: 'Golden Forge Open', trigger: 'Active Recall Forge triggers', vibe: 'Warm glossy chime sweep' },
  { id: 'forgeAccept', category: 'gameplay', label: 'Golden Forge Lock', trigger: 'Typing Forge nailed!', vibe: 'Glassy bell ring + dreamy chord' },
  { id: 'forgeFail', category: 'gameplay', label: 'Golden Forge Miss', trigger: 'Typing Forge skipped/missed', vibe: 'Gentle downward synth fade' },
  { id: 'promotionTrialStart', category: 'gameplay', label: 'Promotion Trial Start', trigger: 'Mode 2 Promotion Gate opens', vibe: 'Micro-glitch → deep analog pulse' },
  { id: 'promotionTrialPass', category: 'gameplay', label: 'Promotion Trial Pass', trigger: 'Mode 2 Promotion Gate passed', vibe: 'Tactile lock → radiant chord' },
  // 8. UI & Navigation
  { id: 'uiClick', category: 'ui', label: 'UI Click', trigger: 'Everyday buttons & toggles', vibe: 'PSP / Wii glossy glass pop' },
  { id: 'uiHover', category: 'ui', label: 'UI Hover Tick', trigger: 'Optional subtle hover tick', vibe: 'Feather-light glass droplet' },
  { id: 'choiceSelect', category: 'ui', label: 'Choice Tile Select', trigger: 'Tapping squircle option tiles', vibe: 'Bubbly warm glass-marimba pop' },
  { id: 'stageSelect', category: 'ui', label: 'Stage Select + Shader', trigger: 'Clicking Stages I–V (shader burst)', vibe: 'Deep analog pulse + glass ripple' },
  { id: 'modeLaunch', category: 'ui', label: 'Mode Launch', trigger: 'Starting Mode 1/2/2.5/3/Rescue', vibe: 'Confirm chime + dreamy whoosh' },
  { id: 'typingKey', category: 'ui', label: 'Typing Keystroke', trigger: 'Typing inside Forge / Trials', vibe: 'Cozy creamy retro keycap tap' },
  { id: 'modalOpen', category: 'ui', label: 'Modal Open', trigger: 'Opening Codex, Guide, Telemetry', vibe: 'Upward airy Frutiger glass slide' },
  { id: 'modalClose', category: 'ui', label: 'Modal Close', trigger: 'Closing modal / Esc', vibe: 'Downward airy glass hush' },
  { id: 'themeSwitch', category: 'ui', label: 'Theme Switch', trigger: 'Toggling Dark ↔ Light mode', vibe: 'Magnetic click + prism chime flip' },
  // 9. Dev Vault
  { id: 'pinDigit', category: 'vault', label: 'Vault Keypad Digit', trigger: '1101 keypad button press', vibe: 'Glossy 2000s terminal beep' },
  { id: 'pinUnlock', category: 'vault', label: 'Vault Unlocked', trigger: '1101 entered correctly', vibe: 'Latch click + 3-note access chime' },
  { id: 'pinError', category: 'vault', label: 'Vault Denied', trigger: 'Wrong 4-digit passcode', vibe: 'Glitchy low double-blip deny' },
];

export interface SoundPrefs {
  enabled: boolean;
  volume: number;          // 0..2 (0%..200% SFX volume)
  voiceVolume: number;     // 0..2 (0%..200% AI.RI / VoiSona volume)
  reverbMix: number;       // 0..1 (Frutiger Aero stereo shimmer hall)
  nostalgiaDetune: number; // 0..1 (MiSide analog warmth & tape character)
  brightness: number;      // 0.5..1.4 (high-end glassy sheen)
  useCustomFiles: boolean; // Play /sfx/<name>.mp3|.wav if present, fallback to synth
}

const SOUND_PREFS_KEY = 'kurogane_sound_prefs_v2';

const DEFAULT_SOUND_PREFS: SoundPrefs = {
  enabled: true,
  volume: 0.76,
  voiceVolume: 1.0,
  reverbMix: 0.44,
  nostalgiaDetune: 0.42,
  brightness: 1.0,
  useCustomFiles: true,
};

function clampGain(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.max(0, Math.min(2, v))
    : fallback;
}

function loadSoundPrefs(): SoundPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SOUND_PREFS };
    }
    const raw =
      window.localStorage.getItem(SOUND_PREFS_KEY) ??
      window.localStorage.getItem('kurogane_sound_prefs_v1');
    if (!raw) return { ...DEFAULT_SOUND_PREFS };
    const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SOUND_PREFS.enabled,
      volume: clampGain(parsed.volume, DEFAULT_SOUND_PREFS.volume),
      voiceVolume: clampGain(parsed.voiceVolume, DEFAULT_SOUND_PREFS.voiceVolume),
      reverbMix:
        typeof parsed.reverbMix === 'number' && Number.isFinite(parsed.reverbMix)
          ? Math.max(0, Math.min(1, parsed.reverbMix))
          : DEFAULT_SOUND_PREFS.reverbMix,
      nostalgiaDetune:
        typeof parsed.nostalgiaDetune === 'number' && Number.isFinite(parsed.nostalgiaDetune)
          ? Math.max(0, Math.min(1, parsed.nostalgiaDetune))
          : DEFAULT_SOUND_PREFS.nostalgiaDetune,
      brightness:
        typeof parsed.brightness === 'number' && Number.isFinite(parsed.brightness)
          ? Math.max(0.5, Math.min(1.4, parsed.brightness))
          : DEFAULT_SOUND_PREFS.brightness,
      useCustomFiles:
        typeof parsed.useCustomFiles === 'boolean'
          ? parsed.useCustomFiles
          : DEFAULT_SOUND_PREFS.useCustomFiles,
    };
  } catch {
    return { ...DEFAULT_SOUND_PREFS };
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
  if (graphInstance) {
    try {
      graphInstance.master.gain.setTargetAtTime(
        soundPrefs.enabled ? soundPrefs.volume : 0,
        graphInstance.ctx.currentTime,
        0.015
      );
    } catch {
      // ignore if audio ctx closed
    }
  }
  listeners.forEach((l) => l());
}

export function subscribeSoundPrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSoundVolume(): number {
  return soundPrefs.volume;
}

export function getVoiceVolume(): number {
  return soundPrefs.voiceVolume;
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
  soundPrefs = { ...soundPrefs, volume: clampGain(volume, soundPrefs.volume) };
  emitPrefs();
}

export function setVoiceVolume(voiceVolume: number): void {
  soundPrefs = { ...soundPrefs, voiceVolume: clampGain(voiceVolume, soundPrefs.voiceVolume) };
  emitPrefs();
}

export function updateSoundPrefs(patch: Partial<SoundPrefs>): void {
  soundPrefs = {
    ...soundPrefs,
    ...patch,
    volume: patch.volume !== undefined ? clampGain(patch.volume, soundPrefs.volume) : soundPrefs.volume,
    voiceVolume:
      patch.voiceVolume !== undefined
        ? clampGain(patch.voiceVolume, soundPrefs.voiceVolume)
        : soundPrefs.voiceVolume,
    reverbMix:
      patch.reverbMix !== undefined ? Math.max(0, Math.min(1, patch.reverbMix)) : soundPrefs.reverbMix,
    nostalgiaDetune:
      patch.nostalgiaDetune !== undefined
        ? Math.max(0, Math.min(1, patch.nostalgiaDetune))
        : soundPrefs.nostalgiaDetune,
    brightness:
      patch.brightness !== undefined
        ? Math.max(0.5, Math.min(1.4, patch.brightness))
        : soundPrefs.brightness,
  };
  emitPrefs();
}

export function resetSoundPrefs(): void {
  soundPrefs = { ...DEFAULT_SOUND_PREFS };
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
// HYBRID CUSTOM AUDIO FILE CACHE (Optional /sfx/<id>.mp3|.wav with 0ms Auto-Trim)
// =============================================================================

interface CustomAudioEntry {
  buffer: AudioBuffer;
  trimStartSec: number;
}

const customBuffers = new Map<string, CustomAudioEntry | 'missing'>();
const customLoading = new Set<string>();

function detectTrimStartSec(buffer: AudioBuffer): number {
  const threshold = 0.008;
  const ch0 = buffer.getChannelData(0);
  const maxScan = Math.min(ch0.length, Math.floor(buffer.sampleRate * 0.6));
  for (let i = 0; i < maxScan; i++) {
    if (Math.abs(ch0[i]) >= threshold) {
      return Math.max(0, (i - Math.floor(buffer.sampleRate * 0.002)) / buffer.sampleRate);
    }
  }
  return 0;
}

/**
 * Registers an uploaded/custom AudioBuffer directly (also lets users preview local
 * ElevenLabs WAV/MP3 files right inside the Dev Vault Sound Lab without restarting!).
 */
export async function registerCustomSoundFromBlob(
  id: SoundEffectName,
  blob: Blob
): Promise<boolean> {
  const graph = ensureAudioGraph();
  if (!graph) return false;
  try {
    const ab = await blob.arrayBuffer();
    const decoded = await graph.ctx.decodeAudioData(ab.slice(0));
    customBuffers.set(id, { buffer: decoded, trimStartSec: detectTrimStartSec(decoded) });
    emitPrefs();
    return true;
  } catch {
    return false;
  }
}

export function clearCustomSoundOverride(id: SoundEffectName): void {
  customBuffers.delete(id);
  emitPrefs();
}

export function hasCustomSoundLoaded(id: SoundEffectName): boolean {
  const entry = customBuffers.get(id);
  return Boolean(entry && entry !== 'missing');
}

function tryBackgroundFetchCustomSound(id: string, ctx: AudioContext): void {
  if (customBuffers.has(id) || customLoading.has(id)) return;
  customLoading.add(id);

  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const candidates = [`${cleanBase}sfx/${id}.mp3`, `${cleanBase}sfx/${id}.wav`];

  (async () => {
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('text/html')) continue; // SPA fallback guard
        const ab = await res.arrayBuffer();
        if (ab.byteLength < 512) continue;
        const decoded = await ctx.decodeAudioData(ab.slice(0));
        customBuffers.set(id, { buffer: decoded, trimStartSec: detectTrimStartSec(decoded) });
        customLoading.delete(id);
        return;
      } catch {
        // try next extension
      }
    }
    customBuffers.set(id, 'missing');
    customLoading.delete(id);
  })();
}

// =============================================================================
// STUDIO AUDIO BUS — Master Compressor + Stereo Shimmer Hall + Warm Tape Delay
// =============================================================================

interface AudioGraph {
  ctx: AudioContext;
  dry: GainNode;
  wet: GainNode;
  echo: GainNode;
  master: GainNode;
  toneShelf: BiquadFilterNode;
  reverbSend: GainNode;
}

let graphInstance: AudioGraph | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastHoverAt = 0;

function createShimmerImpulse(ctx: AudioContext, durationSec = 1.95): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.floor(sr * durationSec);
  const impulse = ctx.createBuffer(2, length, sr);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    const damp = ch === 0 ? 0.24 : 0.21; // subtle L/R stereo decorrelation
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Smooth Frutiger Aero hall envelope: tiny pre-delay bloom + silky decay
      const env = t < 0.012 ? t / 0.012 : Math.pow(1 - t, 2.85);
      const raw = Math.random() * 2 - 1;
      lp = lp + damp * (raw - lp);
      data[i] = lp * env * 0.72;
    }
  }
  return impulse;
}

function ensureAudioGraph(): AudioGraph | null {
  if (typeof window === 'undefined') return null;
  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtxCtor) return null;

  if (!graphInstance) {
    const ctx = new AudioCtxCtor();

    const master = ctx.createGain();
    master.gain.value = soundPrefs.volume;

    const toneShelf = ctx.createBiquadFilter();
    toneShelf.type = 'highshelf';
    toneShelf.frequency.value = 4200;
    toneShelf.gain.value = (soundPrefs.brightness - 1) * 9;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.16;

    const dry = ctx.createGain();
    dry.gain.value = 1.0;

    // Stereo Shimmer Hall Reverb Bus
    const wet = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = createShimmerImpulse(ctx, 1.95);
    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.value = 6200;
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = soundPrefs.reverbMix * 0.52;

    wet.connect(convolver);
    convolver.connect(reverbFilter);
    reverbFilter.connect(reverbSend);
    reverbSend.connect(toneShelf);

    // Subtle Warm Tape Echo Bus (148ms dreamcore slap)
    const echo = ctx.createGain();
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.148;
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 3400;
    const echoFb = ctx.createGain();
    echoFb.gain.value = 0.24;
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.3;

    echo.connect(delay);
    delay.connect(echoLp);
    echoLp.connect(echoFb);
    echoFb.connect(delay);
    echoLp.connect(echoOut);
    echoOut.connect(toneShelf);

    dry.connect(toneShelf);
    toneShelf.connect(master);
    master.connect(compressor);
    compressor.connect(ctx.destination);

    graphInstance = { ctx, dry, wet, echo, master, toneShelf, reverbSend };
  }

  const g = graphInstance;
  if (g.ctx.state === 'suspended') {
    g.ctx.resume().catch(() => {});
  }
  const now = g.ctx.currentTime;
  g.master.gain.setTargetAtTime(soundPrefs.volume, now, 0.015);
  g.toneShelf.gain.setTargetAtTime((soundPrefs.brightness - 1) * 9, now, 0.02);
  g.reverbSend.gain.setTargetAtTime(soundPrefs.reverbMix * 0.52, now, 0.02);

  return g;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.6);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

// =============================================================================
// MUSICAL PITCH TABLE — F Major 9 / D Minor 9 Nostalgic Anime/Frutiger Palette
// =============================================================================

const N = {
  D3: 146.83,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  Bb5: 932.33,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  F6: 1396.91,
  G6: 1567.98,
  A6: 1760.0,
} as const;

function semi(freq: number, semitones: number): number {
  return freq * Math.pow(2, semitones / 12);
}

// =============================================================================
// STUDIO INSTRUMENT SYNTH PRIMITIVES (DX7 Rhodes, Aero Glass Bell, Tape Glitch)
// =============================================================================

/**
 * Classic Y2K Yamaha DX7 / Rhodes FM Electric Piano voice!
 * Crisp glassy bell tine attack decaying into a warm nostalgic stereo body.
 */
function playRhodes(
  g: AudioGraph,
  opts: {
    freq: number;
    delay?: number;
    duration?: number;
    gain?: number;
    tine?: number;     // 0..1 glassy DX7 bell tine brightness
    wet?: number;      // 0..1 reverb send
    echo?: number;     // 0..1 tape echo send
    detuneCents?: number;
    pitchEndRatio?: number; // < 1 for MiSide tape droop
  }
) {
  const { ctx } = g;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.duration ?? 0.65;
  const amp = opts.gain ?? 0.22;
  const tineAmt = opts.tine ?? 0.55;
  const nostalgia = soundPrefs.nostalgiaDetune;
  const det = (opts.detuneCents ?? 0) + (Math.random() - 0.5) * 4 * nostalgia;

  // Carrier (warm Rhodes body)
  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(opts.freq, t0);
  carrier.detune.setValueAtTime(det, t0);

  // Twin chorus body for dreamy Y2K stereo richness
  const chorus = ctx.createOscillator();
  chorus.type = 'triangle';
  chorus.frequency.setValueAtTime(opts.freq, t0);
  chorus.detune.setValueAtTime(det + 6.5 + nostalgia * 5, t0);

  // FM Modulator (iconic DX7 glassy bell tine!)
  const mod = ctx.createOscillator();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(opts.freq * 7, t0); // 7x ratio = sparkling Rhodes tine
  const modGain = ctx.createGain();
  const peakMod = opts.freq * (1.2 + tineAmt * 2.1);
  modGain.gain.setValueAtTime(peakMod, t0);
  modGain.gain.exponentialRampToValueAtTime(Math.max(1, opts.freq * 0.04), t0 + 0.095);
  mod.connect(modGain);
  modGain.connect(carrier.frequency);

  if (opts.pitchEndRatio && opts.pitchEndRatio !== 1) {
    carrier.frequency.exponentialRampToValueAtTime(
      Math.max(25, opts.freq * opts.pitchEndRatio),
      t0 + dur
    );
    chorus.frequency.exponentialRampToValueAtTime(
      Math.max(25, opts.freq * opts.pitchEndRatio),
      t0 + dur
    );
    mod.frequency.exponentialRampToValueAtTime(
      Math.max(25, opts.freq * 7 * opts.pitchEndRatio),
      t0 + dur
    );
  }

  // Warm Rhodes low-pass shaping
  const bodyLp = ctx.createBiquadFilter();
  bodyLp.type = 'lowpass';
  bodyLp.frequency.setValueAtTime(4600, t0);
  bodyLp.frequency.exponentialRampToValueAtTime(1450, t0 + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp, t0 + 0.007);
  env.gain.exponentialRampToValueAtTime(amp * 0.42, t0 + Math.min(0.14, dur * 0.35));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const chorusGain = ctx.createGain();
  chorusGain.gain.value = 0.24;

  carrier.connect(bodyLp);
  chorus.connect(chorusGain);
  chorusGain.connect(bodyLp);
  bodyLp.connect(env);
  env.connect(g.dry);

  if ((opts.wet ?? 0.55) > 0) {
    const w = ctx.createGain();
    w.gain.value = opts.wet ?? 0.55;
    env.connect(w);
    w.connect(g.wet);
  }
  if ((opts.echo ?? 0) > 0) {
    const e = ctx.createGain();
    e.gain.value = opts.echo ?? 0;
    env.connect(e);
    e.connect(g.echo);
  }

  carrier.start(t0);
  chorus.start(t0);
  mod.start(t0);
  carrier.stop(t0 + dur + 0.04);
  chorus.stop(t0 + dur + 0.04);
  mod.stop(t0 + dur + 0.04);
}

/**
 * Frutiger Aero Glossy Glass Bell (PSP / Wii / Vista crystalline harmonic ping).
 */
function playAeroBell(
  g: AudioGraph,
  opts: {
    freq: number;
    delay?: number;
    duration?: number;
    gain?: number;
    shimmer?: number;
    wet?: number;
    echo?: number;
    pitchEndRatio?: number;
  }
) {
  const { ctx } = g;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.duration ?? 0.48;
  const amp = opts.gain ?? 0.18;

  const core = ctx.createOscillator();
  core.type = 'sine';
  core.frequency.setValueAtTime(opts.freq, t0);

  // Glass bell overtone (2.0x + gentle crystalline 3.0x sparkle)
  const over1 = ctx.createOscillator();
  over1.type = 'sine';
  over1.frequency.setValueAtTime(opts.freq * 2.0, t0);
  over1.detune.setValueAtTime(3.5, t0);

  const over2 = ctx.createOscillator();
  over2.type = 'sine';
  over2.frequency.setValueAtTime(opts.freq * 3.0, t0);

  if (opts.pitchEndRatio && opts.pitchEndRatio !== 1) {
    core.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freq * opts.pitchEndRatio), t0 + dur);
    over1.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freq * 2 * opts.pitchEndRatio), t0 + dur);
    over2.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freq * 3 * opts.pitchEndRatio), t0 + dur);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp, t0 + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const g1 = ctx.createGain();
  g1.gain.setValueAtTime((opts.shimmer ?? 0.45) * 0.42, t0);
  g1.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.65);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime((opts.shimmer ?? 0.45) * 0.18, t0);
  g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.35);

  core.connect(env);
  over1.connect(g1);
  g1.connect(env);
  over2.connect(g2);
  g2.connect(env);
  env.connect(g.dry);

  if ((opts.wet ?? 0.65) > 0) {
    const w = ctx.createGain();
    w.gain.value = opts.wet ?? 0.65;
    env.connect(w);
    w.connect(g.wet);
  }
  if ((opts.echo ?? 0.25) > 0) {
    const e = ctx.createGain();
    e.gain.value = opts.echo ?? 0.25;
    env.connect(e);
    e.connect(g.echo);
  }

  core.start(t0);
  over1.start(t0);
  over2.start(t0);
  core.stop(t0 + dur + 0.04);
  over1.stop(t0 + dur + 0.04);
  over2.stop(t0 + dur + 0.04);
}

/**
 * Glossy Y2K Console Bubble-Pop / Tactile Glass Click (Switch / PSP / Wii vibe).
 */
function playAeroPop(
  g: AudioGraph,
  opts: {
    startFreq: number;
    endFreq: number;
    delay?: number;
    duration?: number;
    gain?: number;
    clickNoise?: number;
    clickFreq?: number;
    wet?: number;
  }
) {
  const { ctx } = g;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.duration ?? 0.055;
  const amp = opts.gain ?? 0.22;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(opts.startFreq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(35, opts.endFreq), t0 + dur * 0.82);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp, t0 + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(env);
  env.connect(g.dry);
  if ((opts.wet ?? 0.14) > 0) {
    const w = ctx.createGain();
    w.gain.value = opts.wet ?? 0.14;
    env.connect(w);
    w.connect(g.wet);
  }

  osc.start(t0);
  osc.stop(t0 + dur + 0.02);

  if ((opts.clickNoise ?? 0) > 0) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = opts.clickFreq ?? 3400;
    bp.Q.value = 2.4;

    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, t0);
    nEnv.gain.linearRampToValueAtTime(opts.clickNoise ?? 0.06, t0 + 0.0015);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.016);

    src.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(g.dry);
    src.start(t0);
    src.stop(t0 + 0.025);
  }
}

/**
 * Dreamcore / MiSide Warm Analog Synth Pad (twin detuned oscillators + LFO tape flutter).
 */
function playAnalogPad(
  g: AudioGraph,
  opts: {
    freqs: number[];
    delay?: number;
    attack?: number;
    duration?: number;
    gain?: number;
    cutoffStart?: number;
    cutoffPeak?: number;
    wet?: number;
    pitchEndRatio?: number;
  }
) {
  const { ctx } = g;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const atk = opts.attack ?? 0.12;
  const dur = opts.duration ?? 1.1;
  const amp = (opts.gain ?? 0.14) / Math.max(1, Math.sqrt(opts.freqs.length));
  const spread = 6 + soundPrefs.nostalgiaDetune * 9;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.6;
  filter.frequency.setValueAtTime(opts.cutoffStart ?? 420, t0);
  filter.frequency.exponentialRampToValueAtTime(opts.cutoffPeak ?? 2400, t0 + atk + 0.14);
  filter.frequency.exponentialRampToValueAtTime(680, t0 + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp, t0 + atk);
  env.gain.exponentialRampToValueAtTime(amp * 0.65, t0 + dur * 0.55);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  // Subtle MiSide tape-wow pitch LFO
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 4.6;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 3.5 + soundPrefs.nostalgiaDetune * 9;
  lfo.connect(lfoDepth);

  filter.connect(env);
  env.connect(g.dry);
  const w = ctx.createGain();
  w.gain.value = opts.wet ?? 0.85;
  env.connect(w);
  w.connect(g.wet);

  for (const f of opts.freqs) {
    for (const det of [-spread, spread]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t0);
      osc.detune.setValueAtTime(det, t0);
      if (opts.pitchEndRatio && opts.pitchEndRatio !== 1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, f * opts.pitchEndRatio), t0 + dur);
      }
      lfoDepth.connect(osc.detune);
      osc.connect(filter);
      osc.start(t0);
      osc.stop(t0 + dur + 0.06);
    }
  }

  lfo.start(t0);
  lfo.stop(t0 + dur + 0.06);
}

/**
 * Velvety Analog Sub-Bass Bloom (clean warm chest weight without mud).
 */
function playSubBloom(
  g: AudioGraph,
  opts: {
    startFreq?: number;
    endFreq?: number;
    delay?: number;
    duration?: number;
    gain?: number;
  }
) {
  const { ctx } = g;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.duration ?? 0.42;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(opts.startFreq ?? 110, t0);
  osc.frequency.exponentialRampToValueAtTime(opts.endFreq ?? 52, t0 + dur * 0.75);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(opts.gain ?? 0.22, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(env);
  env.connect(g.dry);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

/**
 * Frutiger Aero Frosted-Glass Air Whoosh (modal slides, launches, sweeps).
 */
function playAirWhoosh(
  g: AudioGraph,
  opts: {
    fromHz: number;
    toHz: number;
    delay?: number;
    duration?: number;
    gain?: number;
    q?: number;
    wet?: number;
  }
) {
  const { ctx } = g;
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.duration ?? 0.22;

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = opts.q ?? 2.8;
  bp.frequency.setValueAtTime(opts.fromHz, t0);
  bp.frequency.exponentialRampToValueAtTime(Math.max(120, opts.toHz), t0 + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(opts.gain ?? 0.08, t0 + dur * 0.28);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(bp);
  bp.connect(env);
  env.connect(g.dry);
  if ((opts.wet ?? 0.4) > 0) {
    const w = ctx.createGain();
    w.gain.value = opts.wet ?? 0.4;
    env.connect(w);
    w.connect(g.wet);
  }

  src.start(t0);
  src.stop(t0 + dur + 0.04);
}

/**
 * MiSide Micro Digital Simulation Glitch Blip (brief nostalgic CRT/cartridge tick).
 */
function playGlitchBlip(
  g: AudioGraph,
  opts?: { delay?: number; gain?: number; pitch?: number }
) {
  const { ctx } = g;
  const t0 = ctx.currentTime + (opts?.delay ?? 0);
  const basePitch = opts?.pitch ?? 1480;
  const amp = opts?.gain ?? 0.075;

  // Two ultra-tight stepped digital grains (12ms each)
  [0, 0.022].forEach((off, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(idx === 0 ? basePitch : basePitch * 0.62, t0 + off);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2100;
    bp.Q.value = 3.2;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0 + off);
    env.gain.linearRampToValueAtTime(amp, t0 + off + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.017);

    osc.connect(bp);
    bp.connect(env);
    env.connect(g.dry);
    osc.start(t0 + off);
    osc.stop(t0 + off + 0.022);
  });
}

// =============================================================================
// MAIN DISPATCHER — ALL 50 UNIQUE MiSide × FRUTIGER AERO SOUNDS
// =============================================================================

export interface PlaySoundOptions {
  /** Optional combo streak count (smoothly pitch-lifts tactile hits in key). */
  combo?: number;
  /** Optional pitch step index (e.g., ascending keypad digits in Dev Vault 1101). */
  pitchIndex?: number;
  /** Optional semitone shift override. */
  pitchShift?: number;
  /** Force synth playback even if a custom file is loaded (for A/B testing in Lab). */
  forceSynth?: boolean;
}

const LEGACY_ALIAS_MAP: Partial<Record<SoundEffectName, SoundEffectName>> = {
  hint: 'hintBishoujo',
  xpTick: 'xpGainTick',
  learned: 'kanjiAcquainted',
  bonus: 'bonusTier2',
  auraUnlock: 'auraUnlockStandard',
  rankUp: 'rankUpStandard',
  sessionFinish: 'gradeAB',
};

export function playSound(rawName: SoundEffectName, options?: PlaySoundOptions): void {
  if (!soundPrefs.enabled) return;
  const name = LEGACY_ALIAS_MAP[rawName] ?? rawName;

  if (name === 'uiHover') {
    const nowMs = performance.now();
    if (nowMs - lastHoverAt < 65) return;
    lastHoverAt = nowMs;
  }

  const g = ensureAudioGraph();
  if (!g) return;

  // Hybrid custom audio override: if user dropped public/sfx/<name>.mp3|.wav
  if (soundPrefs.useCustomFiles && !options?.forceSynth) {
    const custom = customBuffers.get(name);
    if (custom && custom !== 'missing') {
      const src = g.ctx.createBufferSource();
      src.buffer = custom.buffer;
      const semitoneShift =
        (options?.pitchShift ?? 0) +
        (options?.pitchIndex ? options.pitchIndex * 1.5 : 0) +
        (options?.combo ? Math.min(7, Math.max(0, options.combo - 1)) * 0.45 : 0);
      if (semitoneShift !== 0) {
        src.playbackRate.value = Math.pow(2, semitoneShift / 12);
      }
      src.connect(g.dry);
      src.start(g.ctx.currentTime, custom.trimStartSec);
      return;
    }
    if (!custom) {
      tryBackgroundFetchCustomSound(name, g.ctx);
    }
  }

  const comboLift = Math.min(7, Math.max(0, (options?.combo ?? 1) - 1)) * 0.45;
  const indexLift = (options?.pitchIndex ?? 0) * 1.5;
  const shift = (options?.pitchShift ?? 0) + comboLift + indexLift;
  const p = (f: number) => semi(f, shift);
  const droopRatio = 1 - (0.08 + soundPrefs.nostalgiaDetune * 0.09);

  switch (name) {
    // =========================================================================
    // SECTION 1 — EVOLVING BONUS POINTS LADDER (5 TIERS)
    // =========================================================================
    case 'bonusTier1': {
      // Single glossy Frutiger Aero water-glass droplet
      playAeroPop(g, { startFreq: p(N.F5), endFreq: p(N.C6), duration: 0.065, gain: 0.16, wet: 0.4 });
      playAeroBell(g, { freq: p(N.C6), delay: 0.01, duration: 0.34, gain: 0.15, shimmer: 0.55, echo: 0.2 });
      break;
    }

    case 'bonusTier2': {
      // 2-note sparkling Y2K console chime (C6 → G6)
      playAeroBell(g, { freq: p(N.A5), delay: 0, duration: 0.3, gain: 0.14, shimmer: 0.5 });
      playAeroBell(g, { freq: p(N.C6), delay: 0.065, duration: 0.42, gain: 0.17, shimmer: 0.65, echo: 0.3 });
      playRhodes(g, { freq: p(N.F5), delay: 0.065, duration: 0.38, gain: 0.11, tine: 0.7 });
      break;
    }

    case 'bonusTier3': {
      // 3-note dreamy Rhodes + glass triad (F5 → A5 → C6 → G6)
      [N.F5, N.A5, N.C6, N.G6].forEach((note, i) => {
        playAeroBell(g, {
          freq: p(note),
          delay: i * 0.055,
          duration: 0.36 + i * 0.08,
          gain: 0.12 + i * 0.015,
          shimmer: 0.6,
          echo: 0.32,
        });
      });
      playRhodes(g, { freq: p(N.F4), delay: 0.12, duration: 0.55, gain: 0.13, tine: 0.6 });
      playRhodes(g, { freq: p(N.E5), delay: 0.14, duration: 0.55, gain: 0.11, tine: 0.65 });
      break;
    }

    case 'bonusTier4': {
      // 5-note lush Maj9 cascade + warm dreamy analog pad bloom
      const notes = [N.F5, N.G5, N.A5, N.C6, N.E6, N.G6];
      notes.forEach((note, i) => {
        playAeroBell(g, {
          freq: p(note),
          delay: i * 0.048,
          duration: 0.45 + i * 0.07,
          gain: 0.12 + i * 0.012,
          shimmer: 0.7,
          echo: 0.38,
        });
      });
      playAnalogPad(g, {
        freqs: [N.F4, N.A4, N.C5, N.E5],
        delay: 0.08,
        attack: 0.12,
        duration: 0.95,
        gain: 0.14,
        cutoffPeak: 2800,
      });
      playSubBloom(g, { startFreq: 116, endFreq: 58, delay: 0.18, duration: 0.42, gain: 0.18 });
      break;
    }

    case 'bonusTier5': {
      // Jackpot SSR Frutiger Aero × Dreamcore prism waterfall!
      playAirWhoosh(g, { fromHz: 600, toHz: 4600, duration: 0.26, gain: 0.075, wet: 0.6 });
      playSubBloom(g, { startFreq: 124, endFreq: 58, delay: 0.02, duration: 0.55, gain: 0.24 });
      const cascade = [N.F5, N.G5, N.A5, N.C6, N.D6, N.E6, N.G6, N.A6];
      cascade.forEach((note, i) => {
        playAeroBell(g, {
          freq: p(note),
          delay: i * 0.042,
          duration: 0.55 + i * 0.09,
          gain: 0.11 + i * 0.012,
          shimmer: 0.85,
          wet: 0.8,
          echo: 0.45,
        });
      });
      [N.F4, N.C5, N.E5, N.G5, N.A5].forEach((n, idx) => {
        playRhodes(g, {
          freq: p(n),
          delay: 0.22 + idx * 0.025,
          duration: 1.15,
          gain: 0.12,
          tine: 0.78,
          wet: 0.75,
        });
      });
      playAnalogPad(g, {
        freqs: [N.F3, N.C4, N.E4, N.A4],
        delay: 0.18,
        attack: 0.16,
        duration: 1.35,
        gain: 0.17,
        cutoffPeak: 3400,
      });
      break;
    }

    // =========================================================================
    // SECTION 2 — WINNING STREAK ESCALATION (4 TIERS)
    // =========================================================================
    case 'winStreak3': {
      // 3x Ignition — bubbly retro 2000s power-up chime
      playAeroPop(g, { startFreq: 420, endFreq: 880, duration: 0.08, gain: 0.18, wet: 0.4 });
      [N.C5, N.F5, N.A5].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.03 + i * 0.055, duration: 0.45, gain: 0.15, tine: 0.72 });
      });
      playAeroBell(g, { freq: N.C6, delay: 0.16, duration: 0.52, gain: 0.16, echo: 0.3 });
      break;
    }

    case 'winStreak5': {
      // 5x Blaze — dreamy chillwave upward sweep into glowing Fmaj9 chord
      playAirWhoosh(g, { fromHz: 500, toHz: 3600, duration: 0.24, gain: 0.07 });
      playAnalogPad(g, {
        freqs: [N.F4, N.A4, N.C5, N.G5],
        delay: 0.04,
        attack: 0.11,
        duration: 0.9,
        gain: 0.15,
        cutoffPeak: 3000,
      });
      [N.F5, N.A5, N.C6, N.E6].forEach((n, i) => {
        playAeroBell(g, { freq: n, delay: 0.07 + i * 0.048, duration: 0.52, gain: 0.14, shimmer: 0.7, echo: 0.35 });
      });
      break;
    }

    case 'winStreak8': {
      // 8x Overdrive — shimmering retro-futuristic surge + radiant chord burst
      playSubBloom(g, { startFreq: 120, endFreq: 55, delay: 0.06, duration: 0.48, gain: 0.22 });
      playAirWhoosh(g, { fromHz: 420, toHz: 4800, duration: 0.28, gain: 0.085 });
      [N.G4, N.C5, N.E5, N.G5, N.C6, N.E6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.08 + i * 0.038, duration: 0.78, gain: 0.13, tine: 0.8, echo: 0.3 });
      });
      playAnalogPad(g, {
        freqs: [N.G3, N.D4, N.G4, N.B3, N.D5],
        delay: 0.14,
        attack: 0.12,
        duration: 1.15,
        gain: 0.17,
        cutoffPeak: 3500,
      });
      playAeroBell(g, { freq: N.G6, delay: 0.28, duration: 0.72, gain: 0.18, shimmer: 0.85, echo: 0.4 });
      break;
    }

    case 'winStreak12': {
      // 12x+ Kiwami Unstoppable — deep analog bass bloom + soaring dreamcore Maj9 crown!
      playSubBloom(g, { startFreq: 132, endFreq: 48, delay: 0, duration: 0.65, gain: 0.28 });
      playAirWhoosh(g, { fromHz: 340, toHz: 5200, duration: 0.34, gain: 0.09 });
      const soar = [N.F4, N.A4, N.C5, N.E5, N.G5, N.A5, N.C6, N.E6, N.G6];
      soar.forEach((n, i) => {
        playAeroBell(g, {
          freq: n,
          delay: 0.05 + i * 0.04,
          duration: 0.75 + i * 0.08,
          gain: 0.1 + i * 0.01,
          shimmer: 0.9,
          wet: 0.85,
          echo: 0.45,
        });
      });
      playAnalogPad(g, {
        freqs: [N.F3, N.C4, N.E4, N.G4, N.A4],
        delay: 0.16,
        attack: 0.18,
        duration: 1.55,
        gain: 0.2,
        cutoffPeak: 3800,
      });
      [N.F5, N.C6, N.E6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.32 + i * 0.04, duration: 1.25, gain: 0.14, tine: 0.85, wet: 0.8 });
      });
      break;
    }

    // =========================================================================
    // SECTION 3 — LOSING STREAK & COMEBACK (SIGNATURE MiSide CONTRAST!)
    // =========================================================================
    case 'loseStreak2': {
      // 2x Cracked — gently detuned lo-fi electric piano drop (Dm9 wistful dip)
      playRhodes(g, {
        freq: N.A4,
        delay: 0,
        duration: 0.45,
        gain: 0.17,
        tine: 0.3,
        detuneCents: -14,
        pitchEndRatio: 0.975,
        wet: 0.6,
      });
      playRhodes(g, {
        freq: N.F4,
        delay: 0.14,
        duration: 0.62,
        gain: 0.18,
        tine: 0.22,
        detuneCents: -18,
        pitchEndRatio: 0.96,
        wet: 0.7,
      });
      break;
    }

    case 'loseStreak3': {
      // 3x+ Cold Forge — iconic MiSide tape slow-down + subtle simulation glitch!
      playGlitchBlip(g, { delay: 0, gain: 0.065, pitch: 1220 });
      playAnalogPad(g, {
        freqs: [N.D4, N.F4, N.A4],
        delay: 0.04,
        attack: 0.07,
        duration: 0.92,
        gain: 0.14,
        cutoffStart: 1400,
        cutoffPeak: 950,
        pitchEndRatio: droopRatio,
      });
      playRhodes(g, {
        freq: N.E4,
        delay: 0.05,
        duration: 0.8,
        gain: 0.15,
        tine: 0.25,
        detuneCents: -16,
        pitchEndRatio: droopRatio,
        wet: 0.75,
      });
      playSubBloom(g, { startFreq: 86, endFreq: 42, delay: 0.08, duration: 0.65, gain: 0.16 });
      break;
    }

    case 'streakComeback': {
      // Simulation Restored! Micro-glitch snap instantly blooming into warm glossy Fmaj9!
      playGlitchBlip(g, { delay: 0, gain: 0.06, pitch: 1850 });
      playAirWhoosh(g, { fromHz: 550, toHz: 3900, delay: 0.03, duration: 0.2, gain: 0.07 });
      [N.F4, N.A4, N.C5, N.E5, N.G5].forEach((n, i) => {
        playRhodes(g, {
          freq: n,
          delay: 0.05 + i * 0.045,
          duration: 0.85,
          gain: 0.15,
          tine: 0.75,
          wet: 0.7,
          echo: 0.3,
        });
      });
      playAeroBell(g, { freq: N.C6, delay: 0.24, duration: 0.65, gain: 0.17, shimmer: 0.8, echo: 0.35 });
      break;
    }

    // =========================================================================
    // SECTION 4 — LIVING GLYPH AURAS (3 SOUNDS)
    // =========================================================================
    case 'auraTrigger': {
      // Silky Frutiger Aero holographic shimmer wave
      playAirWhoosh(g, { fromHz: 1100, toHz: 4600, duration: 0.32, gain: 0.06, q: 3.4, wet: 0.75 });
      [N.C6, N.E6, N.G6].forEach((n, i) => {
        playAeroBell(g, {
          freq: n,
          delay: 0.04 + i * 0.065,
          duration: 0.6,
          gain: 0.1,
          shimmer: 0.8,
          wet: 0.85,
          echo: 0.4,
        });
      });
      break;
    }

    case 'auraUnlockStandard': {
      // Bubbly sparkles settling into warm dreamy Rhodes Maj9
      [N.G5, N.A5, N.C6, N.E6].forEach((n, i) => {
        playAeroBell(g, { freq: n, delay: i * 0.06, duration: 0.55, gain: 0.12, shimmer: 0.75, echo: 0.35 });
      });
      playAnalogPad(g, {
        freqs: [N.F4, N.C5, N.E5],
        delay: 0.14,
        attack: 0.16,
        duration: 1.1,
        gain: 0.14,
        cutoffPeak: 2700,
      });
      [N.F4, N.A4, N.E5].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.22 + i * 0.03, duration: 0.95, gain: 0.13, tine: 0.7, wet: 0.8 });
      });
      break;
    }

    case 'auraUnlockRare': {
      // Breathtaking SSR Dreamcore Swell → Diamond Flash → Ethereal Celestial Chord!
      playAirWhoosh(g, { fromHz: 320, toHz: 4800, duration: 0.42, gain: 0.08, wet: 0.75 });
      playSubBloom(g, { startFreq: 112, endFreq: 50, delay: 0.32, duration: 0.7, gain: 0.25 });
      playAnalogPad(g, {
        freqs: [N.D3, N.A3, N.E4, N.F4, N.A4],
        delay: 0.05,
        attack: 0.34,
        duration: 1.7,
        gain: 0.18,
        cutoffStart: 320,
        cutoffPeak: 3900,
      });
      const sparkle = [N.F5, N.A5, N.C6, N.E6, N.G6, N.A6];
      sparkle.forEach((n, i) => {
        playAeroBell(g, {
          freq: n,
          delay: 0.32 + i * 0.052,
          duration: 0.95 + i * 0.08,
          gain: 0.12 + i * 0.01,
          shimmer: 0.95,
          wet: 0.9,
          echo: 0.5,
        });
      });
      [N.F4, N.C5, N.E5, N.G5].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.36 + i * 0.035, duration: 1.4, gain: 0.13, tine: 0.85, wet: 0.85 });
      });
      break;
    }

    // =========================================================================
    // SECTION 5 — LEARNING, RESCUE & MASTERY MILESTONES (5 SOUNDS)
    // =========================================================================
    case 'kanjiFirstSeen': {
      // Soft delicate paper-air whisper + single cozy nostalgic Rhodes bell note
      playAirWhoosh(g, { fromHz: 1800, toHz: 4200, duration: 0.11, gain: 0.045, q: 1.8, wet: 0.3 });
      playRhodes(g, { freq: N.C5, delay: 0.03, duration: 0.52, gain: 0.15, tine: 0.65, wet: 0.65 });
      playAeroBell(g, { freq: N.G6, delay: 0.06, duration: 0.35, gain: 0.075, shimmer: 0.6 });
      break;
    }

    case 'kanjiAcquainted': {
      // Warm cozy 3-note Rhodes + glossy glass triad (F4 → A4 → C5 → F5)
      [N.F4, N.A4, N.C5, N.F5].forEach((n, i) => {
        playRhodes(g, {
          freq: n,
          delay: i * 0.062,
          duration: 0.58 + i * 0.08,
          gain: 0.15,
          tine: 0.68,
          wet: 0.65,
          echo: 0.22,
        });
      });
      playAeroBell(g, { freq: N.A5, delay: 0.2, duration: 0.55, gain: 0.14, shimmer: 0.7 });
      break;
    }

    case 'kanjiMastered': {
      // Prestigious nostalgic console mastery achievement chord!
      playSubBloom(g, { startFreq: 118, endFreq: 58, delay: 0.04, duration: 0.45, gain: 0.18 });
      [N.F4, N.A4, N.C5, N.E5, N.G5, N.C6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: i * 0.048, duration: 1.05, gain: 0.14, tine: 0.8, wet: 0.78 });
      });
      playAnalogPad(g, {
        freqs: [N.F4, N.C5, N.E5, N.A5],
        delay: 0.12,
        attack: 0.14,
        duration: 1.15,
        gain: 0.15,
        cutoffPeak: 3100,
      });
      playAeroBell(g, { freq: N.F6, delay: 0.28, duration: 0.85, gain: 0.16, shimmer: 0.85, echo: 0.42 });
      break;
    }

    case 'kanjiRescued': {
      // Warm restorative harp-bell lift clearing away the fog
      [N.D5, N.F5, N.A5, N.C6, N.E6].forEach((n, i) => {
        playAeroBell(g, {
          freq: n,
          delay: i * 0.058,
          duration: 0.62,
          gain: 0.12,
          shimmer: 0.72,
          wet: 0.8,
          echo: 0.35,
        });
      });
      playRhodes(g, { freq: N.F4, delay: 0.18, duration: 0.9, gain: 0.14, tine: 0.6, wet: 0.75 });
      playRhodes(g, { freq: N.A4, delay: 0.22, duration: 0.9, gain: 0.13, tine: 0.6, wet: 0.75 });
      break;
    }

    case 'nuanceUnlock': {
      // Quick 2-note glistening Y2K crystal facet glint
      playAeroBell(g, { freq: N.E6, delay: 0, duration: 0.28, gain: 0.13, shimmer: 0.75 });
      playAeroBell(g, { freq: N.A6, delay: 0.055, duration: 0.4, gain: 0.15, shimmer: 0.85, echo: 0.3 });
      break;
    }

    // =========================================================================
    // SECTION 6 — LEVELING UP, MASTERY RANKS & SESSION GRADES (8 SOUNDS)
    // =========================================================================
    case 'xpGainTick': {
      // Ultra-crisp tiny bubbly Y2K glass pip
      playAeroPop(g, { startFreq: p(980), endFreq: p(1560), duration: 0.036, gain: 0.12, wet: 0.25 });
      break;
    }

    case 'rankUpStandard': {
      // Sparkling 2000s nostalgic RPG level-up fanfare (Ranks 2–6)
      playSubBloom(g, { startFreq: 118, endFreq: 58, delay: 0.02, duration: 0.55, gain: 0.22 });
      const arp = [N.F4, N.A4, N.C5, N.E5, N.G5, N.A5, N.C6];
      arp.forEach((n, i) => {
        playRhodes(g, {
          freq: n,
          delay: i * 0.058,
          duration: 0.75 + i * 0.07,
          gain: 0.13 + i * 0.008,
          tine: 0.8,
          wet: 0.75,
          echo: 0.3,
        });
      });
      playAnalogPad(g, {
        freqs: [N.F3, N.C4, N.E4, N.A4],
        delay: 0.26,
        attack: 0.18,
        duration: 1.45,
        gain: 0.18,
        cutoffPeak: 3300,
      });
      [N.F5, N.C6, N.E6, N.G6].forEach((n, i) => {
        playAeroBell(g, {
          freq: n,
          delay: 0.36 + i * 0.035,
          duration: 1.05,
          gain: 0.14,
          shimmer: 0.85,
          wet: 0.85,
          echo: 0.45,
        });
      });
      break;
    }

    case 'rankUpPrestige': {
      // Grand Dreamcore Synthwave Ascension (Prestige Ranks 7–12!)
      playAirWhoosh(g, { fromHz: 280, toHz: 5200, duration: 0.38, gain: 0.085, wet: 0.7 });
      playSubBloom(g, { startFreq: 136, endFreq: 46, delay: 0.04, duration: 0.85, gain: 0.3 });
      playAnalogPad(g, {
        freqs: [N.F3, N.C4, N.E4, N.G4, N.A4, N.C5],
        delay: 0.12,
        attack: 0.25,
        duration: 1.9,
        gain: 0.22,
        cutoffStart: 380,
        cutoffPeak: 4200,
      });
      const fanfare = [N.C5, N.F5, N.G5, N.A5, N.C6, N.D6, N.E6, N.G6, N.A6];
      fanfare.forEach((n, i) => {
        playAeroBell(g, {
          freq: n,
          delay: 0.08 + i * 0.052,
          duration: 1.15 + i * 0.06,
          gain: 0.11 + i * 0.01,
          shimmer: 0.95,
          wet: 0.9,
          echo: 0.5,
        });
      });
      [N.F4, N.A4, N.C5, N.E5, N.G5].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.42 + i * 0.032, duration: 1.5, gain: 0.14, tine: 0.88, wet: 0.85 });
      });
      break;
    }

    case 'kiwamiSealUnlock': {
      // Legendary Mode 3 Kiwami Seal 「極」 — ceremonial bell + warm analog bass + celestial chord!
      playSubBloom(g, { startFreq: 140, endFreq: 44, delay: 0, duration: 0.95, gain: 0.32 });
      playAeroBell(g, { freq: N.F4, delay: 0.01, duration: 1.65, gain: 0.24, shimmer: 0.95, wet: 0.9 });
      playAeroBell(g, { freq: N.C5, delay: 0.02, duration: 1.65, gain: 0.18, shimmer: 0.9, wet: 0.9 });
      playAnalogPad(g, {
        freqs: [N.F3, N.C4, N.G4, N.A4, N.E5],
        delay: 0.18,
        attack: 0.28,
        duration: 2.0,
        gain: 0.22,
        cutoffPeak: 4000,
      });
      [N.F5, N.A5, N.C6, N.E6, N.G6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.28 + i * 0.06, duration: 1.45, gain: 0.14, tine: 0.85, echo: 0.45 });
      });
      break;
    }

    case 'gradeS': {
      // Euphoric Frutiger Aero S-Rank Victory!
      playSubBloom(g, { startFreq: 120, endFreq: 58, delay: 0.28, duration: 0.55, gain: 0.24 });
      const run = [N.F5, N.G5, N.A5, N.C6, N.E6, N.F6];
      run.forEach((n, i) => {
        playAeroBell(g, { freq: n, delay: i * 0.048, duration: 0.45, gain: 0.13, shimmer: 0.78, echo: 0.3 });
      });
      [N.F4, N.A4, N.C5, N.E5, N.G5, N.C6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.3 + i * 0.022, duration: 1.3, gain: 0.14, tine: 0.85, wet: 0.8 });
      });
      playAnalogPad(g, {
        freqs: [N.F4, N.A4, N.E5, N.G5],
        delay: 0.28,
        attack: 0.14,
        duration: 1.4,
        gain: 0.16,
        cutoffPeak: 3500,
      });
      break;
    }

    case 'gradeAB': {
      // Cozy, proud 2000s console stage clear (A / B Grade)
      [N.C5, N.E5, N.G5, N.C6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: i * 0.07, duration: 0.78, gain: 0.15, tine: 0.72, wet: 0.68 });
      });
      playAeroBell(g, { freq: N.G6, delay: 0.24, duration: 0.75, gain: 0.14, shimmer: 0.75, echo: 0.32 });
      break;
    }

    case 'gradeCD': {
      // Calm, wistful, cozy lo-fi electric piano cadence (C / D Grade)
      [N.A4, N.G4, N.F4].forEach((n, i) => {
        playRhodes(g, {
          freq: n,
          delay: i * 0.14,
          duration: 0.7,
          gain: 0.15,
          tine: 0.38,
          wet: 0.65,
        });
      });
      playRhodes(g, { freq: N.C5, delay: 0.28, duration: 0.8, gain: 0.11, tine: 0.35, wet: 0.7 });
      break;
    }

    case 'gradeF': {
      // Signature eerie-cozy MiSide detuned minor fade (F Grade)
      playGlitchBlip(g, { delay: 0, gain: 0.05, pitch: 1120 });
      [N.A4, N.F4, N.D4].forEach((n, i) => {
        playRhodes(g, {
          freq: n,
          delay: 0.05 + i * 0.2,
          duration: 0.85,
          gain: 0.15,
          tine: 0.24,
          detuneCents: -14 - i * 6,
          pitchEndRatio: droopRatio,
          wet: 0.8,
        });
      });
      playAnalogPad(g, {
        freqs: [N.D3, N.A3, N.F4],
        delay: 0.22,
        attack: 0.16,
        duration: 1.25,
        gain: 0.12,
        cutoffPeak: 900,
        pitchEndRatio: droopRatio,
      });
      break;
    }

    // =========================================================================
    // SECTION 7 — CORE GAMEPLAY, GOLDEN FORGE & PROMOTION TRIALS (10 SOUNDS)
    // =========================================================================
    case 'correct': {
      // Glossy 2-note rising Y2K glass-bell + warm Rhodes chime
      playRhodes(g, { freq: p(N.F5), delay: 0, duration: 0.32, gain: 0.16, tine: 0.65, wet: 0.45 });
      playRhodes(g, { freq: p(N.A5), delay: 0.068, duration: 0.46, gain: 0.18, tine: 0.72, wet: 0.55 });
      playAeroBell(g, { freq: p(N.C6), delay: 0.072, duration: 0.42, gain: 0.12, shimmer: 0.6, echo: 0.22 });
      break;
    }

    case 'perfect': {
      // Sparkling 3-note Frutiger Aero critical chime + warm shimmer!
      const notes = [N.F5, N.A5, N.C6, N.E6];
      notes.forEach((n, i) => {
        playAeroBell(g, {
          freq: p(n),
          delay: i * 0.045,
          duration: 0.38 + i * 0.07,
          gain: 0.13 + i * 0.012,
          shimmer: 0.78,
          wet: 0.65,
          echo: 0.32,
        });
      });
      playRhodes(g, { freq: p(N.F4), delay: 0.05, duration: 0.52, gain: 0.14, tine: 0.7, wet: 0.55 });
      playRhodes(g, { freq: p(N.C5), delay: 0.09, duration: 0.52, gain: 0.13, tine: 0.72, wet: 0.55 });
      break;
    }

    case 'wrong': {
      // Soft muted lo-fi low synth double-blip descending slightly (never harsh!)
      playAeroPop(g, { startFreq: 245, endFreq: 185, delay: 0, duration: 0.085, gain: 0.2, wet: 0.2 });
      playAeroPop(g, { startFreq: 195, endFreq: 142, delay: 0.085, duration: 0.12, gain: 0.18, wet: 0.25 });
      playRhodes(g, {
        freq: N.D4,
        delay: 0.01,
        duration: 0.24,
        gain: 0.1,
        tine: 0.18,
        detuneCents: -16,
        pitchEndRatio: 0.94,
        wet: 0.3,
      });
      break;
    }

    case 'roundLost': {
      // Soft slightly detuned lo-fi downward chime sigh (real consequence weight)
      playRhodes(g, {
        freq: N.G4,
        delay: 0,
        duration: 0.42,
        gain: 0.16,
        tine: 0.28,
        detuneCents: -12,
        pitchEndRatio: 0.95,
        wet: 0.65,
      });
      playRhodes(g, {
        freq: N.D4,
        delay: 0.15,
        duration: 0.65,
        gain: 0.17,
        tine: 0.2,
        detuneCents: -18,
        pitchEndRatio: droopRatio,
        wet: 0.72,
      });
      playSubBloom(g, { startFreq: 92, endFreq: 48, delay: 0.14, duration: 0.45, gain: 0.13 });
      break;
    }

    case 'hintBishoujo': {
      // Cozy cute dating-sim sparkle (MiSide peaceful room charm!)
      playAeroBell(g, { freq: N.C6, delay: 0, duration: 0.28, gain: 0.13, shimmer: 0.72, echo: 0.28 });
      playAeroBell(g, { freq: N.E6, delay: 0.065, duration: 0.36, gain: 0.15, shimmer: 0.8, echo: 0.34 });
      playRhodes(g, { freq: N.G5, delay: 0.03, duration: 0.42, gain: 0.11, tine: 0.65, wet: 0.6 });
      break;
    }

    case 'forgeOpen': {
      // Smooth glowing 2000s bonus-mode chime sweep
      playAirWhoosh(g, { fromHz: 600, toHz: 3400, duration: 0.24, gain: 0.065, wet: 0.55 });
      [N.C5, N.G5, N.D6].forEach((n, i) => {
        playAeroBell(g, { freq: n, delay: 0.04 + i * 0.06, duration: 0.55, gain: 0.12, shimmer: 0.7, echo: 0.3 });
      });
      break;
    }

    case 'forgeAccept': {
      // Crisp glassy bell lock-in blooming into radiant dreamy 2000s chord!
      playAeroPop(g, { startFreq: 540, endFreq: 1120, duration: 0.055, gain: 0.17, clickNoise: 0.05, clickFreq: 4200 });
      [N.F5, N.A5, N.C6, N.G6].forEach((n, i) => {
        playAeroBell(g, { freq: n, delay: 0.02 + i * 0.042, duration: 0.65, gain: 0.14, shimmer: 0.82, echo: 0.36 });
      });
      [N.F4, N.C5, N.E5].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.06 + i * 0.025, duration: 0.85, gain: 0.14, tine: 0.78, wet: 0.72 });
      });
      break;
    }

    case 'forgeFail': {
      // Gentle downward retro synth dismiss
      playRhodes(g, {
        freq: N.F4,
        delay: 0,
        duration: 0.35,
        gain: 0.13,
        tine: 0.3,
        pitchEndRatio: 0.9,
        wet: 0.45,
      });
      break;
    }

    case 'promotionTrialStart': {
      // Sleek MiSide tension-shift: micro-glitch shimmer → deep analog pulse + high bell
      playGlitchBlip(g, { delay: 0, gain: 0.07, pitch: 1620 });
      playSubBloom(g, { startFreq: 122, endFreq: 48, delay: 0.04, duration: 0.72, gain: 0.25 });
      playAnalogPad(g, {
        freqs: [N.D4, N.A4, N.E5],
        delay: 0.05,
        attack: 0.14,
        duration: 1.05,
        gain: 0.16,
        cutoffPeak: 2400,
      });
      playAeroBell(g, { freq: N.A5, delay: 0.1, duration: 0.85, gain: 0.16, shimmer: 0.85, echo: 0.4 });
      break;
    }

    case 'promotionTrialPass': {
      // Crisp lock click bursting into radiant nostalgic victory chord!
      playAeroPop(g, { startFreq: 480, endFreq: 1080, duration: 0.055, gain: 0.2, clickNoise: 0.05 });
      playSubBloom(g, { startFreq: 118, endFreq: 56, delay: 0.05, duration: 0.5, gain: 0.2 });
      [N.F4, N.A4, N.C5, N.E5, N.G5, N.C6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.05 + i * 0.042, duration: 1.0, gain: 0.14, tine: 0.82, wet: 0.75 });
      });
      playAeroBell(g, { freq: N.F6, delay: 0.26, duration: 0.8, gain: 0.17, shimmer: 0.88, echo: 0.42 });
      break;
    }

    // =========================================================================
    // SECTION 8 — MENUS, TACTILE UI, SHADERS & THEME SWITCH (9 SOUNDS)
    // =========================================================================
    case 'uiClick': {
      // PSP / Wii / Switch glossy rounded glass bubble-pop
      playAeroPop(g, {
        startFreq: 520,
        endFreq: 960,
        duration: 0.046,
        gain: 0.19,
        clickNoise: 0.045,
        clickFreq: 3800,
        wet: 0.18,
      });
      break;
    }

    case 'uiHover': {
      // Feather-light glossy glass droplet micro-tick
      playAeroPop(g, { startFreq: 920, endFreq: 1380, duration: 0.024, gain: 0.055, wet: 0.15 });
      break;
    }

    case 'choiceSelect': {
      // Silky bubbly glass-marimba tile tap (addictive to tap!)
      playAeroPop(g, {
        startFreq: p(420),
        endFreq: p(780),
        duration: 0.058,
        gain: 0.2,
        clickNoise: 0.035,
        clickFreq: 3200,
        wet: 0.24,
      });
      playAeroBell(g, { freq: p(N.C6), delay: 0.008, duration: 0.14, gain: 0.065, shimmer: 0.45, wet: 0.3, echo: 0 });
      break;
    }

    case 'stageSelect': {
      // Synced with WebGL Shader cell burst: velvety sub bloom + glassy ripple wave!
      playSubBloom(g, { startFreq: 112, endFreq: 52, delay: 0, duration: 0.42, gain: 0.2 });
      playAirWhoosh(g, { fromHz: 650, toHz: 3200, duration: 0.24, gain: 0.065, wet: 0.5 });
      [N.F5, N.C6, N.G6].forEach((n, i) => {
        playAeroBell(g, { freq: n, delay: 0.02 + i * 0.045, duration: 0.48, gain: 0.11, shimmer: 0.72, echo: 0.32 });
      });
      break;
    }

    case 'modeLaunch': {
      // Confident retro-console confirm chime + airy dreamy forward whoosh into arena!
      playAeroPop(g, { startFreq: 560, endFreq: 1180, duration: 0.06, gain: 0.18, wet: 0.3 });
      playAirWhoosh(g, { fromHz: 480, toHz: 4200, delay: 0.04, duration: 0.32, gain: 0.08, wet: 0.6 });
      [N.F5, N.A5, N.C6].forEach((n, i) => {
        playRhodes(g, { freq: n, delay: 0.04 + i * 0.045, duration: 0.62, gain: 0.13, tine: 0.75, wet: 0.65 });
      });
      break;
    }

    case 'typingKey': {
      // Cozy, creamy retro computer keycap tap with subtle organic pitch drift
      const jitter = (Math.random() - 0.5) * 2.2;
      playAeroPop(g, {
        startFreq: semi(340, jitter),
        endFreq: semi(170, jitter),
        duration: 0.032,
        gain: 0.14,
        clickNoise: 0.065,
        clickFreq: semi(2600, jitter),
        wet: 0.08,
      });
      break;
    }

    case 'modalOpen': {
      // Smooth Frutiger Aero upward airy glass slide + tiny bubbly chime
      playAirWhoosh(g, { fromHz: 520, toHz: 3100, duration: 0.2, gain: 0.065, wet: 0.5 });
      playAeroBell(g, { freq: N.C6, delay: 0.04, duration: 0.28, gain: 0.09, shimmer: 0.6, echo: 0.2 });
      break;
    }

    case 'modalClose': {
      // Soft downward frosted-glass airy hush
      playAirWhoosh(g, { fromHz: 2400, toHz: 420, duration: 0.16, gain: 0.055, wet: 0.35 });
      playAeroPop(g, { startFreq: 640, endFreq: 380, duration: 0.05, gain: 0.1, wet: 0.2 });
      break;
    }

    case 'themeSwitch': {
      // Tactile light-switch click + bright glossy prism flip!
      playAeroPop(g, { startFreq: 460, endFreq: 980, duration: 0.042, gain: 0.18, clickNoise: 0.06, clickFreq: 4400 });
      playAeroBell(g, { freq: N.G5, delay: 0.025, duration: 0.24, gain: 0.11, shimmer: 0.7 });
      playAeroBell(g, { freq: N.E6, delay: 0.07, duration: 0.38, gain: 0.13, shimmer: 0.85, echo: 0.28 });
      break;
    }

    // =========================================================================
    // SECTION 9 — DEV ONLY VAULT 1101 (3 SOUNDS)
    // =========================================================================
    case 'pinDigit': {
      // Clean retro 2000s glossy touch-keypad beep
      playAeroPop(g, { startFreq: p(760), endFreq: p(1180), duration: 0.048, gain: 0.16, clickNoise: 0.04, wet: 0.25 });
      playAeroBell(g, { freq: p(N.C6), delay: 0.005, duration: 0.12, gain: 0.09, shimmer: 0.5, echo: 0 });
      break;
    }

    case 'pinUnlock': {
      // Crisp latch click + sleek 3-note nostalgic terminal access-granted chime
      playAeroPop(g, { startFreq: 380, endFreq: 740, duration: 0.04, gain: 0.16, clickNoise: 0.06 });
      [N.C5, N.F5, N.A5, N.C6].forEach((n, i) => {
        playAeroBell(g, { freq: n, delay: 0.04 + i * 0.062, duration: 0.42, gain: 0.14, shimmer: 0.75, echo: 0.3 });
      });
      break;
    }

    case 'pinError': {
      // Subtle glitchy retro terminal access-denied double-pulse
      playGlitchBlip(g, { delay: 0, gain: 0.065, pitch: 920 });
      playAeroPop(g, { startFreq: 260, endFreq: 180, delay: 0.02, duration: 0.09, gain: 0.19, wet: 0.2 });
      playAeroPop(g, { startFreq: 210, endFreq: 135, delay: 0.13, duration: 0.13, gain: 0.19, wet: 0.25 });
      break;
    }
  }
}

// =============================================================================
// DYNAMIC GAMEPLAY AUDIO HELPERS — EVOLVING BONUSES, STREAKS, GRADES & RANKS
// =============================================================================

/**
 * Evolving 5-Tier Bonus Sound Ladder!
 * Automatically scales from Tier 1 (+10..25) up to Tier 5 Jackpot (+131+),
 * with subtle intra-tier combo pitch-lift so stacked bonuses feel euphoric.
 */
export function playBonusSound(bonusPoints: number, combo = 1): SoundEffectName {
  let tier: SoundEffectName = 'bonusTier1';
  if (bonusPoints >= 131) tier = 'bonusTier5';
  else if (bonusPoints >= 86) tier = 'bonusTier4';
  else if (bonusPoints >= 51) tier = 'bonusTier3';
  else if (bonusPoints >= 26) tier = 'bonusTier2';
  playSound(tier, { combo });
  return tier;
}

/**
 * Fires escalating Winning Streak sound milestones (3x, 5x, 8x, 12x+).
 * Returns the sound fired if a milestone threshold was crossed, else null.
 */
export function playWinStreakSound(streak: number): SoundEffectName | null {
  if (streak >= 12 && (streak === 12 || streak % 4 === 0)) {
    playSound('winStreak12');
    return 'winStreak12';
  }
  if (streak === 8) {
    playSound('winStreak8');
    return 'winStreak8';
  }
  if (streak === 5) {
    playSound('winStreak5');
    return 'winStreak5';
  }
  if (streak === 3) {
    playSound('winStreak3');
    return 'winStreak3';
  }
  return null;
}

/**
 * Fires Losing Streak slump audio (2x Cracked Iron, 3x+ MiSide Cold Forge tape droop).
 */
export function playLoseStreakSound(lossStreak: number): SoundEffectName | null {
  if (lossStreak >= 3) {
    playSound('loseStreak3');
    return 'loseStreak3';
  }
  if (lossStreak === 2) {
    playSound('loseStreak2');
    return 'loseStreak2';
  }
  return null;
}

/** Plays grade-specific S / A-B / C-D / F finish fanfare! */
export function playGradeSound(grade: string): SoundEffectName {
  const g = grade.trim().toUpperCase();
  const id: SoundEffectName =
    g.startsWith('S')
      ? 'gradeS'
      : g.startsWith('A') || g.startsWith('B')
        ? 'gradeAB'
        : g.startsWith('C') || g.startsWith('D')
          ? 'gradeCD'
          : 'gradeF';
  playSound(id);
  return id;
}

/** Plays standard (Ranks 2–6) or Prestige (Ranks 7–12) Rank-Up celebration fanfare! */
export function playRankUpSound(rankNumber: number): SoundEffectName {
  const id: SoundEffectName = rankNumber >= 7 ? 'rankUpPrestige' : 'rankUpStandard';
  playSound(id);
  return id;
}

/** Plays Standard or Rare/Mythic Living Glyph Aura unlock stinger! */
export function playAuraUnlockSound(isRare: boolean): SoundEffectName {
  const id: SoundEffectName = isRare ? 'auraUnlockRare' : 'auraUnlockStandard';
  playSound(id);
  return id;
}
