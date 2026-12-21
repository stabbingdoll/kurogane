import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { type ColorModePreference, useColorMode } from '../../engine/colorMode';
import { playSound } from '../../engine/soundEngine';

interface ThemeModeToggleProps {
  className?: string;
  compact?: boolean;
}

/**
 * Minimalist 3-way System / Light / Dark rounded pill switcher
 * matching the clean circular-highlight icon toggle design.
 */
export const ThemeModeToggle: React.FC<ThemeModeToggleProps> = ({
  className = '',
  compact = false,
}) => {
  const { preference, resolvedTheme, setPreference } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const items: Array<{ id: ColorModePreference; label: string; Icon: typeof Monitor }> = [
    { id: 'system', label: 'System theme', Icon: Monitor },
    { id: 'light', label: 'Light mode', Icon: Sun },
    { id: 'dark', label: 'Dark mode', Icon: Moon },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Color theme mode"
      data-testid="theme-mode-toggle"
      className={`inline-flex items-center rounded-full border p-0.5 transition-colors select-none ${
        isLight
          ? 'bg-white border-slate-200/90 shadow-sm'
          : 'bg-[#09090c] border-white/[0.14] shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
      } ${className}`}
    >
      {items.map(({ id, label, Icon }) => {
        const active = preference === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            data-testid={`theme-mode-${id}`}
            data-sfx="custom"
            onClick={() => {
              if (preference !== id) {
                playSound('themeSwitch');
                setPreference(id);
              }
            }}
            className={`relative inline-flex items-center justify-center rounded-full transition-all cursor-pointer ${
              compact ? 'w-7 h-7' : 'w-8 h-8'
            } ${
              active
                ? isLight
                  ? 'bg-slate-100 text-slate-950 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)]'
                  : 'bg-white/[0.16] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]'
                : isLight
                  ? 'text-slate-500 hover:text-slate-900'
                  : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Icon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} strokeWidth={1.9} />
          </button>
        );
      })}
    </div>
  );
};
