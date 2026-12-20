import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import { toggleSoundEnabled, useSoundSettings } from '../../engine/soundEngine';

export const SoundToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { enabled } = useSoundSettings();
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  return (
    <button
      type="button"
      data-testid="sound-toggle-btn"
      data-sfx="custom"
      aria-pressed={enabled}
      aria-label={enabled ? 'Mute sound effects' : 'Enable sound effects'}
      title={enabled ? 'Sound FX: ON (Click to mute)' : 'Sound FX: MUTED (Click to enable)'}
      onClick={toggleSoundEnabled}
      className={`inline-flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-md transition-colors cursor-pointer ${
        isLight
          ? enabled
            ? 'bg-white/90 hover:bg-white border-slate-300/90 text-slate-800 shadow-sm'
            : 'bg-white/75 hover:bg-white border-slate-300/75 text-slate-400'
          : enabled
            ? 'bg-black/70 hover:bg-black/90 border-white/20 text-[#38bdf8] shadow-lg'
            : 'bg-black/55 hover:bg-black/80 border-white/12 text-[#71717a]'
      } ${className}`}
    >
      {enabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
    </button>
  );
};
