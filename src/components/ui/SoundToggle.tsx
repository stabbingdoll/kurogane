import React from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, Volume1, Volume2, VolumeX, X } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import {
  playSound,
  setSoundVolume,
  setVoiceVolume,
  toggleSoundEnabled,
  useSoundSettings,
} from '../../engine/soundEngine';
import { FluxVolumeSlider } from './FluxVolumeSlider';
import './livingUiPrimitives.css';

export const SoundToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { enabled, volume, voiceVolume } = useSoundSettings();
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = React.useState<{ top: number; left: number }>({
    top: 56,
    left: 16,
  });

  const reposition = React.useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const estHeight = 278;
    const openUp =
      window.innerHeight - rect.bottom < estHeight + 16 && rect.top > estHeight + 16;
    const top = openUp
      ? Math.max(12, rect.top - estHeight - 10)
      : Math.min(window.innerHeight - estHeight - 12, rect.bottom + 10);
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.right - width));
    setCoords({ top, left });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    reposition();
    const onResize = () => reposition();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, reposition]);

  const sfxPct = Math.round(volume * 100);
  const voicePct = Math.round(voiceVolume * 100);
  const isAllMuted = (!enabled || sfxPct === 0) && voicePct === 0;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid="sound-toggle-btn"
        data-sfx="custom"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open global audio volume mixer"
        title={`Audio Mixer · SFX ${enabled ? `${sfxPct}%` : 'MUTED'} · AI.RI ${voicePct}%`}
        onClick={() => setOpen((v) => !v)}
        className={`relative inline-flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-md transition-colors cursor-pointer ${
          isLight
            ? !isAllMuted
              ? 'bg-white/90 hover:bg-white border-slate-300/90 text-slate-800 shadow-sm'
              : 'bg-white/75 hover:bg-white border-slate-300/75 text-slate-400'
            : !isAllMuted
              ? 'bg-black/70 hover:bg-black/90 border-white/20 text-[#74e1ff] shadow-lg'
              : 'bg-black/55 hover:bg-black/80 border-white/12 text-[#71717a]'
        } ${className}`}
      >
        {isAllMuted ? (
          <VolumeX className="w-3.5 h-3.5" />
        ) : sfxPct < 50 && voicePct < 50 ? (
          <Volume1 className="w-3.5 h-3.5" />
        ) : (
          <Volume2 className="w-3.5 h-3.5" />
        )}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Global Audio Volume Mixer"
            data-testid="global-audio-mixer-popover"
            className="lui-scope lui-audio-mixer"
            style={{ top: coords.top, left: coords.left }}
          >
            <div className="lui-audio-mixer-head">
              <div>
                <div className="lui-audio-mixer-kicker">GLOBAL AUDIO MIXER</div>
                <strong className="lui-audio-mixer-title">SFX &amp; AI.RI Volume</strong>
              </div>
              <button
                type="button"
                className="lui-audio-chip"
                aria-label="Close audio mixer"
                onClick={() => setOpen(false)}
              >
                <X size={13} />
              </button>
            </div>

            <FluxVolumeSlider
              label="Sound Effects (SFX)"
              sublabel="Clicks, snaps, chimes &amp; feedback"
              value={sfxPct}
              min={0}
              max={200}
              unityMark={100}
              showBoostBadge
              muted={!enabled}
              fluxFrom="#1d6ffb"
              fluxTo="#74e1ff"
              data-testid="audio-slider-sfx"
              onChange={(pct) => {
                if (!enabled && pct > 0) toggleSoundEnabled();
                setSoundVolume(pct / 100);
              }}
              onDoubleClickReset={() => setSoundVolume(1.0)}
            />

            <FluxVolumeSlider
              label="AI.RI / VoiSona Voice"
              sublabel="Live gain for Ui Talk, VOICEVOX &amp; TTS"
              value={voicePct}
              min={0}
              max={200}
              unityMark={100}
              showBoostBadge
              fluxFrom="#6366f1"
              fluxTo="#74e1ff"
              data-testid="audio-slider-voice"
              onChange={(pct) => setVoiceVolume(pct / 100)}
              onDoubleClickReset={() => setVoiceVolume(1.0)}
            />

            <div className="lui-audio-mixer-actions">
              <button
                type="button"
                className="lui-audio-chip"
                data-active={!enabled ? 'true' : undefined}
                onClick={toggleSoundEnabled}
              >
                {enabled ? <VolumeX size={12} /> : <Volume2 size={12} />}
                {enabled ? 'Mute SFX' : 'Unmute SFX'}
              </button>
              <button
                type="button"
                className="lui-audio-chip"
                onClick={() => playSound('uiClick')}
              >
                Test Chime
              </button>
              <button
                type="button"
                className="lui-audio-chip"
                onClick={() => {
                  setSoundVolume(0.76);
                  setVoiceVolume(1.0);
                }}
              >
                <RotateCcw size={11} />
                Reset
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
