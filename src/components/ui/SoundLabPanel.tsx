import React, { useRef, useState } from 'react';
import {
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Zap,
} from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import {
  clearCustomSoundOverride,
  hasCustomSoundLoaded,
  playBonusSound,
  playSound,
  registerCustomSoundFromBlob,
  resetSoundPrefs,
  SOUND_CATALOG,
  SOUND_CATEGORIES,
  type SoundCategoryId,
  type SoundEffectName,
  updateSoundPrefs,
  useSoundSettings,
} from '../../engine/soundEngine';
import GlowingEffect from './GlowingEffect';

/**
 * Live 50-Sound MiSide × Frutiger Aero Studio Audition Lab
 * Mounted inside the password-locked Dev Only (1101) vault so the creator can:
 * - Click & audition every one of the 50 Kurogane SFX live
 * - Run 1-click Escalation Demos (Bonus Tier 1→5, Win Streak 3×→12×, Slump→Comeback)
 * - Tune Reverb, MiSide Nostalgia Detune, Brightness & Master Volume in real time
 * - Drop in custom ElevenLabs .mp3/.wav overrides per slot to A/B compare vs synth
 */
export const SoundLabPanel: React.FC = () => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const prefs = useSoundSettings();

  const [activeCat, setActiveCat] = useState<SoundCategoryId | 'all'>('all');
  const [lastPlayed, setLastPlayed] = useState<SoundEffectName | null>(null);
  const [demoRunning, setDemoRunning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRef = useRef<SoundEffectName | null>(null);
  const demoTimersRef = useRef<number[]>([]);

  const clearDemoTimers = () => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  };

  const triggerPlay = (id: SoundEffectName) => {
    playSound(id);
    setLastPlayed(id);
  };

  const runDemoChain = (
    demoId: string,
    steps: Array<{ delayMs: number; action: () => SoundEffectName }>
  ) => {
    clearDemoTimers();
    setDemoRunning(demoId);
    steps.forEach((step) => {
      const tid = window.setTimeout(() => {
        const played = step.action();
        setLastPlayed(played);
      }, step.delayMs);
      demoTimersRef.current.push(tid);
    });
    const endTid = window.setTimeout(
      () => setDemoRunning(null),
      (steps[steps.length - 1]?.delayMs ?? 0) + 1200
    );
    demoTimersRef.current.push(endTid);
  };

  const filteredItems =
    activeCat === 'all'
      ? SOUND_CATALOG
      : SOUND_CATALOG.filter((item) => item.category === activeCat);

  const handleUploadClick = (id: SoundEffectName) => {
    uploadTargetRef.current = id;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = uploadTargetRef.current;
    e.target.value = '';
    if (!file || !target) return;
    const ok = await registerCustomSoundFromBlob(target, file);
    if (ok) {
      triggerPlay(target);
    }
  };

  return (
    <section
      data-testid="dev-sound-lab-panel"
      className={`relative rounded-[8px] border p-5 sm:p-6 space-y-5 ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#08080a] border-white/[0.10] text-white'
      }`}
    >
      <GlowingEffect targetId="dev-sound-lab" targetLabel="MiSide Sound Lab" />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${
          isLight ? 'border-slate-200' : 'border-white/[0.08]'
        }`}
      >
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#38bdf8]">
            <Volume2 className="w-3.5 h-3.5" />
            MiSide × Frutiger Aero Studio Synth · 50 Unique Sounds (F Maj9)
          </div>
          <h3 className="text-sm sm:text-base font-semibold mt-0.5">
            Kurogane Live Sound Lab &amp; Hybrid SFX Audition Board
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-sfx="custom"
            onClick={() => updateSoundPrefs({ useCustomFiles: !prefs.useCustomFiles })}
            className={`px-2.5 py-1.5 rounded-[6px] border text-xs font-mono cursor-pointer transition-colors ${
              prefs.useCustomFiles
                ? 'bg-[#38bdf8]/15 border-[#38bdf8]/40 text-[#38bdf8]'
                : isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-600'
                  : 'bg-white/[0.04] border-white/[0.10] text-[#a1a1aa]'
            }`}
          >
            Custom Overrides: {prefs.useCustomFiles ? 'ON' : 'SYNTH ONLY'}
          </button>

          <button
            type="button"
            data-sfx="custom"
            onClick={() => {
              resetSoundPrefs();
              playSound('uiClick');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border text-xs cursor-pointer ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.10] text-[#a1a1aa] hover:text-white'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Tone
          </button>
        </div>
      </div>

      {/* Live Studio Tone Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(
          [
            {
              key: 'volume',
              label: 'Master Volume',
              value: prefs.volume,
              min: 0.05,
              max: 1,
              step: 0.05,
              display: `${Math.round(prefs.volume * 100)}%`,
            },
            {
              key: 'reverbMix',
              label: 'Aero Shimmer Reverb',
              value: prefs.reverbMix,
              min: 0,
              max: 1,
              step: 0.05,
              display: `${Math.round(prefs.reverbMix * 100)}%`,
            },
            {
              key: 'nostalgiaDetune',
              label: 'MiSide Tape Nostalgia',
              value: prefs.nostalgiaDetune,
              min: 0,
              max: 1,
              step: 0.05,
              display: `${Math.round(prefs.nostalgiaDetune * 100)}%`,
            },
            {
              key: 'brightness',
              label: 'Glassy Brightness',
              value: prefs.brightness,
              min: 0.5,
              max: 1.4,
              step: 0.05,
              display: `${Math.round(prefs.brightness * 100)}%`,
            },
          ] as const
        ).map((ctrl) => (
          <label
            key={ctrl.key}
            className={`block rounded-[8px] border p-3 space-y-1.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0b0b0f] border-white/[0.08]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium">
                <Sliders className="w-3 h-3 opacity-60" />
                {ctrl.label}
              </span>
              <span className="font-mono tabular-nums text-[#38bdf8]">{ctrl.display}</span>
            </div>
            <input
              type="range"
              min={ctrl.min}
              max={ctrl.max}
              step={ctrl.step}
              value={ctrl.value}
              onChange={(e) => updateSoundPrefs({ [ctrl.key]: Number(e.target.value) })}
              className="w-full accent-[#38bdf8] h-1.5 rounded-lg cursor-pointer"
            />
          </label>
        ))}
      </div>

      {/* Interactive Live Escalation Chains */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-mono uppercase tracking-wider opacity-65 mr-1">
          Live Escalation Demos:
        </span>

        <button
          type="button"
          data-sfx="custom"
          onClick={() =>
            runDemoChain('bonus', [
              { delayMs: 0, action: () => playBonusSound(20, 1) },
              { delayMs: 750, action: () => playBonusSound(45, 2) },
              { delayMs: 1600, action: () => playBonusSound(75, 3) },
              { delayMs: 2600, action: () => playBonusSound(115, 4) },
              { delayMs: 3800, action: () => playBonusSound(160, 5) },
            ])
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border text-xs font-semibold cursor-pointer transition-all ${
            demoRunning === 'bonus'
              ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-[#38bdf8]'
              : isLight
                ? 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900'
                : 'bg-[#38bdf8]/10 hover:bg-[#38bdf8]/20 border-[#38bdf8]/35 text-[#bae6fd]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Evolving Bonus (Tier 1 → 5)
        </button>

        <button
          type="button"
          data-sfx="custom"
          onClick={() =>
            runDemoChain('win', [
              { delayMs: 0, action: () => (playSound('winStreak3'), 'winStreak3') },
              { delayMs: 1100, action: () => (playSound('winStreak5'), 'winStreak5') },
              { delayMs: 2300, action: () => (playSound('winStreak8'), 'winStreak8') },
              { delayMs: 3700, action: () => (playSound('winStreak12'), 'winStreak12') },
            ])
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border text-xs font-semibold cursor-pointer transition-all ${
            demoRunning === 'win'
              ? 'bg-[#f5d076]/25 border-[#f5d076] text-[#f5d076]'
              : isLight
                ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900'
                : 'bg-[#f5d076]/10 hover:bg-[#f5d076]/20 border-[#f5d076]/35 text-[#fde68a]'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          Win Streak (3× → 12×+)
        </button>

        <button
          type="button"
          data-sfx="custom"
          onClick={() =>
            runDemoChain('slump', [
              { delayMs: 0, action: () => (playSound('wrong'), 'wrong') },
              { delayMs: 850, action: () => (playSound('loseStreak2'), 'loseStreak2') },
              { delayMs: 1900, action: () => (playSound('loseStreak3'), 'loseStreak3') },
              { delayMs: 3250, action: () => (playSound('streakComeback'), 'streakComeback') },
            ])
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border text-xs font-semibold cursor-pointer transition-all ${
            demoRunning === 'slump'
              ? 'bg-[#f472b6]/25 border-[#f472b6] text-[#f472b6]'
              : isLight
                ? 'bg-pink-50 hover:bg-pink-100 border-pink-200 text-pink-900'
                : 'bg-[#f472b6]/10 hover:bg-[#f472b6]/20 border-[#f472b6]/35 text-[#fbcfe8]'
          }`}
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          MiSide Slump → Comeback
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-sfx="custom"
          onClick={() => {
            playSound('uiClick');
            setActiveCat('all');
          }}
          className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
            activeCat === 'all'
              ? isLight
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white text-black border-white font-semibold'
              : isLight
                ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                : 'bg-white/[0.04] border-white/[0.10] text-[#d4d4d8] hover:bg-white/[0.10]'
          }`}
        >
          All ({SOUND_CATALOG.length})
        </button>

        {SOUND_CATEGORIES.map((cat) => {
          const active = activeCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              data-sfx="custom"
              onClick={() => {
                playSound('uiClick');
                setActiveCat(cat.id);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                active
                  ? isLight
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white/15 border-white/40 text-white font-semibold'
                  : isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    : 'bg-white/[0.03] border-white/[0.09] text-[#a1a1aa] hover:text-white'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: cat.accent }}
              />
              {cat.title}
            </button>
          );
        })}
      </div>

      {/* 50-Sound Audition Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[430px] overflow-y-auto pr-1">
        {filteredItems.map((item) => {
          const isRecent = lastPlayed === item.id;
          const isCustom = hasCustomSoundLoaded(item.id);
          const catAccent =
            SOUND_CATEGORIES.find((c) => c.id === item.category)?.accent ?? '#38bdf8';

          return (
            <div
              key={item.id}
              className={`group rounded-[8px] border p-3 transition-all flex items-start justify-between gap-2 ${
                isRecent
                  ? isLight
                    ? 'bg-sky-50 border-sky-400 shadow-sm'
                    : 'bg-[#38bdf8]/12 border-[#38bdf8]/55 shadow-[0_0_20px_rgba(56,189,248,0.18)]'
                  : isLight
                    ? 'bg-slate-50/70 hover:bg-slate-100 border-slate-200'
                    : 'bg-[#0b0b0f] hover:bg-white/[0.04] border-white/[0.08]'
              }`}
            >
              <button
                type="button"
                data-sfx="custom"
                onClick={() => triggerPlay(item.id)}
                className="flex-1 min-w-0 text-left cursor-pointer space-y-1"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: catAccent }}
                  />
                  <span className="text-xs font-semibold truncate">{item.label}</span>
                  {isCustom && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#34d399]/15 text-[#34d399] border border-[#34d399]/30">
                      CUSTOM
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-mono opacity-60 truncate">{item.id}</div>
                <div className="text-[11px] opacity-80 leading-snug">{item.trigger}</div>
                <div className="text-[10px] opacity-60 leading-snug">{item.vibe}</div>
              </button>

              <div className="flex flex-col items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => triggerPlay(item.id)}
                  title={`Play ${item.label}`}
                  className={`w-7 h-7 rounded-[6px] border inline-flex items-center justify-center cursor-pointer transition-colors ${
                    isRecent
                      ? 'bg-[#38bdf8] border-[#38bdf8] text-black'
                      : isLight
                        ? 'bg-white hover:bg-slate-900 hover:text-white border-slate-200 text-slate-800'
                        : 'bg-white/[0.06] hover:bg-white hover:text-black border-white/[0.12] text-white'
                  }`}
                >
                  <Play className="w-3 h-3 fill-current" />
                </button>

                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => handleUploadClick(item.id)}
                  title={`Test custom .mp3/.wav override for ${item.id}`}
                  className={`w-7 h-6 rounded-[5px] border inline-flex items-center justify-center cursor-pointer opacity-70 hover:opacity-100 ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-600'
                      : 'bg-white/[0.03] border-white/[0.08] text-[#a1a1aa] hover:text-white'
                  }`}
                >
                  <Upload className="w-3 h-3" />
                </button>

                {isCustom && (
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => clearCustomSoundOverride(item.id)}
                    title="Revert to built-in MiSide synth"
                    className="w-7 h-6 rounded-[5px] border border-rose-500/35 bg-rose-500/10 text-rose-400 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
