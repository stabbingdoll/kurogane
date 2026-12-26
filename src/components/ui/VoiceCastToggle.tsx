import { useEffect, useRef, useState } from 'react';
import { Play, RefreshCw, RotateCcw, Sliders, Sparkles, Volume2, X } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import {
  DEFAULT_JP_VOICE_PREFS,
  JP_NEURAL_PRESET_ORDER,
  JP_NEURAL_PRESETS,
  JP_VOICE_PREFS_CHANGE_EVENT,
  type JpNeuralPresetId,
  type JpVoicePreferences,
  type JpVoiceServerStatus,
  loadJpVoicePrefs,
  saveJpVoicePrefs,
} from '../../engine/jpVoiceCatalog';
import { playSound } from '../../engine/soundEngine';
import { fetchJpVoiceServerStatus, speakJapanese } from '../../utils/japaneseSpeech';
import { VoiSonaPresetStudioModal } from './VoiSonaPresetStudioModal';

interface VoiceCastToggleProps {
  popoverDirection?: 'up' | 'down';
  popoverAlign?: 'left' | 'right';
}

/**
 * Compact Japanese Voice Cast Switcher pill (Yuki Soft · 歌愛風, AI.RI Kuudere, Hina Seiyuu,
 * Nanami Tokyo + automatic local VOICEVOX / AivisSpeech anime voicebank bridge!).
 */
export function VoiceCastToggle({
  popoverDirection = 'up',
  popoverAlign = 'left',
}: VoiceCastToggleProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const [open, setOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [prefs, setPrefs] = useState<JpVoicePreferences>(() => loadJpVoicePrefs());
  const [serverStatus, setServerStatus] = useState<JpVoiceServerStatus | null>(null);
  const [probing, setProbing] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Sync preferences across tabs/components
  useEffect(() => {
    const onChange = (ev: Event) => {
      const next = (ev as CustomEvent<JpVoicePreferences>).detail;
      if (next) setPrefs(next);
    };
    window.addEventListener(JP_VOICE_PREFS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(JP_VOICE_PREFS_CHANGE_EVENT, onChange);
  }, []);

  // Probe server TTS & local VOICEVOX once on mount (fast, 0 Gemini quota)
  useEffect(() => {
    let alive = true;
    fetchJpVoiceServerStatus(false).then((st) => {
      if (alive && st) setServerStatus(st);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Close popover cleanly on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const updatePrefs = (patch: Partial<JpVoicePreferences>, previewText?: string) => {
    const next: JpVoicePreferences = { ...prefs, ...patch };
    setPrefs(next);
    saveJpVoicePrefs(next);
    if (previewText) {
      speakJapanese(previewText, { prefsOverride: next });
    }
  };

  const handleRefreshVoicevox = async () => {
    playSound('uiClick');
    setProbing(true);
    const st = await fetchJpVoiceServerStatus(true);
    setProbing(false);
    if (st) {
      setServerStatus(st);
      if (st.voicevoxAvailable && st.recommendedVoicevoxId !== null && prefs.voicevoxSpeakerId === null) {
        updatePrefs({ voicevoxSpeakerId: st.recommendedVoicevoxId });
      }
    }
  };

  const activePreset = JP_NEURAL_PRESETS[prefs.neuralPresetId] ?? JP_NEURAL_PRESETS.yuki_soft;
  const voisonaActiveNow =
    Boolean(serverStatus?.voisonaAvailable || (serverStatus?.voisonaConfigured && (serverStatus?.voisonaCacheCount ?? 0) > 0)) &&
    (prefs.engine === 'auto' || prefs.engine === 'voisona');

  const voicevoxActiveNow =
    !voisonaActiveNow &&
    Boolean(serverStatus?.voicevoxAvailable) &&
    (prefs.engine === 'auto' || prefs.engine === 'voicevox');

  const activeVoicevoxSpeaker =
    voicevoxActiveNow && serverStatus
      ? serverStatus.voicevoxSpeakers.find((s) => s.id === prefs.voicevoxSpeakerId) ??
        serverStatus.voicevoxSpeakers[0] ??
        null
      : null;

  const pillLabel =
    prefs.engine === 'browser'
      ? 'Browser TTS'
      : voisonaActiveNow
        ? `VoiSona · ${serverStatus?.voisonaDisplayName ?? '雨衣 (Ui)'}`
        : activeVoicevoxSpeaker
          ? `${serverStatus?.voicevoxEngineLabel ?? 'VOICEVOX'} · ${activeVoicevoxSpeaker.characterName}`
          : activePreset.label;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        data-testid="voice-cast-toggle"
        data-voice-engine={
          prefs.engine === 'browser'
            ? 'browser'
            : voisonaActiveNow
              ? 'voisona'
              : voicevoxActiveNow
                ? 'voicevox'
                : 'neural'
        }
        data-voice-preset={prefs.neuralPresetId}
        onClick={() => {
          playSound('uiClick');
          setOpen((v) => !v);
        }}
        title="Japanese Pronunciation Voice Cast (VoiSona Ui / VOICEVOX / Vocaloid Soft)"
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono border backdrop-blur-md transition-all cursor-pointer ${
          isLight
            ? open
              ? 'bg-sky-50 border-sky-500 text-sky-950 shadow-sm'
              : 'bg-white/95 hover:bg-slate-50 border-slate-300 text-slate-800 hover:text-slate-950 shadow-sm'
            : open
              ? 'bg-[#0c1626]/95 border-[#38bdf8]/65 text-white shadow-[0_8px_24px_-10px_rgba(0,0,0,0.85)]'
              : 'bg-[#090c14]/88 hover:bg-[#0f1624]/95 border-white/[0.14] hover:border-[#38bdf8]/45 text-[#cbd5e1] hover:text-white shadow-[0_8px_24px_-10px_rgba(0,0,0,0.85)]'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            voisonaActiveNow
              ? 'bg-[#c084fc] shadow-[0_0_8px_#c084fc]'
              : voicevoxActiveNow
                ? 'bg-[#ec4899] shadow-[0_0_8px_#f472b6]'
                : prefs.engine === 'browser'
                  ? 'bg-[#94a3b8]'
                  : 'bg-[#0284c7] shadow-[0_0_8px_#38bdf8]'
          }`}
        />
        <Volume2 className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-sky-700' : 'text-[#7dd3fc]'}`} />
        <span className="max-w-[168px] truncate">{pillLabel}</span>
      </button>

      {open && (
        <div
          data-testid="voice-cast-popover"
          className={`absolute z-50 w-[332px] sm:w-[360px] rounded-[18px] bg-[#080b14]/98 border border-[#38bdf8]/35 shadow-[0_20px_60px_-14px_rgba(0,0,0,0.92)] backdrop-blur-xl p-4 space-y-3.5 animate-pop ${
            popoverDirection === 'up' ? 'bottom-full mb-2.5' : 'top-full mt-2.5'
          } ${popoverAlign === 'left' ? 'left-0' : 'right-0'}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#7dd3fc]" />
              <span className="text-xs font-bold text-white">Japanese Voice Cast</span>
              <span className="text-[10px] font-[var(--font-jp)] text-[#7dd3fc]" lang="ja">
                音声設定
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="voice-cast-preview-btn"
                onClick={() => speakJapanese(activePreset.previewText)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-mono font-semibold bg-[#38bdf8]/18 hover:bg-[#38bdf8]/30 border border-[#38bdf8]/45 text-[#bae6fd] cursor-pointer"
              >
                <Play className="w-2.5 h-2.5 fill-current" />
                Test Voice
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close voice settings"
                className="p-1 rounded-full text-[#8d98ad] hover:text-white hover:bg-white/[0.08] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 0. Local VoiSona Talk (Ui) Lossless WAV Bridge & Mood Preset Studio */}
          {(serverStatus?.voisonaConfigured || serverStatus?.voisonaAvailable) && (
            <div className="rounded-[12px] border border-[#c084fc]/35 bg-[#120a20]/80 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[10.5px] font-mono min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      serverStatus?.voisonaAvailable
                        ? 'bg-[#34d399] shadow-[0_0_8px_#34d399]'
                        : 'bg-amber-400'
                    }`}
                  />
                  <span className="font-semibold text-white truncate">
                    VoiSona · {serverStatus?.voisonaDisplayName ?? '雨衣 (Ui)'}
                  </span>
                </div>
                <span className="text-[9.5px] font-mono text-[#d8b4fe] shrink-0">
                  {serverStatus?.voisonaAvailable ? 'Live WAV' : 'Cache'} ·{' '}
                  {serverStatus?.voisonaCacheCount ?? 0} clips
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 text-[10px] font-mono">
                  <button
                    type="button"
                    data-testid="voice-use-voisona-btn"
                    onClick={() =>
                      updatePrefs(
                        { engine: 'auto' },
                        '準備はできた。感情は必要ない。ただ、いつも通り、次へ進む。'
                      )
                    }
                    className={`px-2 py-0.5 rounded-full border cursor-pointer ${
                      voisonaActiveNow
                        ? 'bg-[#c084fc]/22 border-[#c084fc]/60 text-[#f5d0fe]'
                        : 'bg-white/[0.04] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    Use VoiSona Ui
                  </button>
                  <button
                    type="button"
                    data-testid="voice-open-voisona-studio-btn"
                    onClick={() => {
                      playSound('uiClick');
                      setOpen(false);
                      setStudioOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-[#38bdf8]/15 hover:bg-[#38bdf8]/28 border-[#38bdf8]/45 text-[#bae6fd] cursor-pointer"
                  >
                    <Sliders className="w-2.5 h-2.5" />
                    Mood Presets ({serverStatus?.voisonaPresetCount ?? 9})
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 1. Built-In Formant-Sculpted Neural Seiyuu / Vocaloid-Soft Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] text-[#8f9bb3]">
              <span>Built-In Anime / Vocaloid Presets</span>
              <span className="text-[#7dd3fc]">Free · Cached</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {JP_NEURAL_PRESET_ORDER.map((id: JpNeuralPresetId) => {
                const p = JP_NEURAL_PRESETS[id];
                const selected =
                  !voisonaActiveNow &&
                  !voicevoxActiveNow &&
                  prefs.engine !== 'browser' &&
                  prefs.neuralPresetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`voice-preset-${id}`}
                    onClick={() => {
                      playSound('uiClick');
                      updatePrefs(
                        {
                          engine: prefs.engine === 'browser' || prefs.engine === 'voicevox' ? 'neural' : prefs.engine,
                          neuralPresetId: id,
                        },
                        p.previewText
                      );
                    }}
                    className={`rounded-[11px] p-2.5 text-left border transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#38bdf8]/16 border-[#38bdf8]/60 text-white shadow-[0_0_16px_-8px_rgba(56,189,248,0.65)]'
                        : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-[#cbd5e1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11.5px] font-semibold text-white truncate">
                        {p.label}
                      </span>
                      <span
                        className="text-[9.5px] font-[var(--font-jp)] text-[#7dd3fc] shrink-0"
                        lang="ja"
                      >
                        {p.jpLabel}
                      </span>
                    </div>
                    <div className="text-[9.5px] font-mono text-[#94a3b8] mt-0.5 truncate">
                      {p.vibeTag}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Local VOICEVOX / AivisSpeech Authentic Anime Voicebank Bridge */}
          <div className="rounded-[12px] border border-white/[0.09] bg-white/[0.025] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10.5px] font-mono">
                <span
                  className={`w-2 h-2 rounded-full ${
                    serverStatus?.voicevoxAvailable ? 'bg-[#34d399]' : 'bg-[#64748b]'
                  }`}
                />
                <span className="font-semibold text-white">
                  {serverStatus?.voicevoxAvailable
                    ? `${serverStatus.voicevoxEngineLabel ?? 'VOICEVOX'} Connected`
                    : 'VOICEVOX / AivisSpeech Bridge'}
                </span>
              </div>
              <button
                type="button"
                data-testid="voice-detect-voicevox-btn"
                disabled={probing}
                onClick={() => void handleRefreshVoicevox()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] text-[10px] font-mono bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-[#cbd5e1] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-2.5 h-2.5 ${probing ? 'animate-spin' : ''}`} />
                {probing ? 'Scanning...' : 'Detect'}
              </button>
            </div>

            {serverStatus?.voicevoxAvailable && serverStatus.voicevoxSpeakers.length > 0 ? (
              <div className="space-y-1.5">
                <select
                  data-testid="voice-voicevox-select"
                  value={
                    prefs.voicevoxSpeakerId ??
                    serverStatus.recommendedVoicevoxId ??
                    serverStatus.voicevoxSpeakers[0].id
                  }
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    updatePrefs(
                      { engine: 'auto', voicevoxSpeakerId: id },
                      'みず、すいようび。一緒に練習しようね。'
                    );
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[8px] bg-black/60 border border-[#f472b6]/45 text-xs text-white focus:outline-none"
                >
                  {serverStatus.voicevoxSpeakers.map((sp) => (
                    <option key={sp.id} value={sp.id} className="bg-[#0b0e17] text-white">
                      {sp.displayName}
                      {sp.badge ? ` — ${sp.badge}` : ''}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() => updatePrefs({ engine: 'voicevox' })}
                    className={`px-2 py-0.5 rounded-full border cursor-pointer ${
                      voicevoxActiveNow
                        ? 'bg-[#f472b6]/18 border-[#f472b6]/50 text-[#fbcfe8]'
                        : 'bg-white/[0.04] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    Use {serverStatus.voicevoxEngineLabel ?? 'VOICEVOX'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePrefs({ engine: 'neural' })}
                    className={`px-2 py-0.5 rounded-full border cursor-pointer ${
                      prefs.engine === 'neural'
                        ? 'bg-[#38bdf8]/18 border-[#38bdf8]/50 text-[#bae6fd]'
                        : 'bg-white/[0.04] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    Use Built-In Neural
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[10.5px] leading-relaxed text-[#94a3b8]">
                Using built-in <span className="text-[#bae6fd] font-medium">{activePreset.label}</span> right now.
                For real Vocaloid/anime character banks (<span className="font-[var(--font-jp)] text-white" lang="ja">猫使ビィ</span>,{' '}
                <span className="font-[var(--font-jp)] text-white" lang="ja">雨晴はう</span>,{' '}
                <span className="font-[var(--font-jp)] text-white" lang="ja">ナースロボ＿タイプＴ</span>), open free{' '}
                <span className="text-white">VOICEVOX</span> (port 50021) or <span className="text-white">AivisSpeech</span> (10101) and tap Detect.
              </p>
            )}
          </div>

          {/* 3. Speed & Pitch Sliders */}
          <div className="space-y-2 pt-1 border-t border-white/[0.08]">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#9aa5ba]">Speed</span>
              <span className="text-white tabular-nums">{prefs.speedScale.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.25}
              step={0.05}
              value={prefs.speedScale}
              onChange={(e) => updatePrefs({ speedScale: Number(e.target.value) })}
              className="w-full accent-[#38bdf8] cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#9aa5ba]">Pitch Trim (Cuter ↑ / Deeper ↓)</span>
              <span className="text-white tabular-nums">
                {prefs.pitchOffset > 0 ? `+${prefs.pitchOffset}` : prefs.pitchOffset}
              </span>
            </div>
            <input
              type="range"
              min={-4}
              max={6}
              step={1}
              value={prefs.pitchOffset}
              onChange={(e) => updatePrefs({ pitchOffset: Number(e.target.value) })}
              className="w-full accent-[#f472b6] cursor-pointer"
            />

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() =>
                  updatePrefs({
                    engine: prefs.engine === 'browser' ? 'auto' : 'browser',
                  })
                }
                className="text-[10px] font-mono text-[#7c869b] hover:text-white cursor-pointer"
              >
                {prefs.engine === 'browser' ? '← Back to Anime Neural' : 'Switch to Browser TTS'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('uiClick');
                  updatePrefs({ ...DEFAULT_JP_VOICE_PREFS }, JP_NEURAL_PRESETS.yuki_soft.previewText);
                }}
                className="inline-flex items-center gap-1 text-[10px] font-mono text-[#7dd3fc] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                Reset Default
              </button>
            </div>
          </div>
        </div>
      )}

      <VoiSonaPresetStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        voiceDisplayName={serverStatus?.voisonaDisplayName ?? '雨衣 (Ui)'}
        voisonaAvailable={Boolean(serverStatus?.voisonaAvailable)}
        onSaved={() => {
          void fetchJpVoiceServerStatus(true).then((st) => {
            if (st) setServerStatus(st);
          });
        }}
      />
    </div>
  );
}
