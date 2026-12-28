import React from 'react';

export interface RescueSprintTileProps {
  id: string;
  label: string;
  sublabel?: string;
  hotkeyLabel?: string;
  state: 'idle' | 'hit' | 'miss' | 'dim';
  isReadingMode?: boolean;
  disabled?: boolean;
  onSelect: (id: string) => void;
}

/**
 * High-FPS pitch-dark Sprint answer tile.
 * ZERO blur filters, ZERO GlowingEffect, ZERO pointermove React state, GPU-composited transitions only.
 */
export const RescueSprintTile: React.FC<RescueSprintTileProps> = React.memo(
  ({
    id,
    label,
    sublabel,
    hotkeyLabel,
    state,
    isReadingMode = false,
    disabled = false,
    onSelect,
  }) => {
    const stateClasses =
      state === 'hit'
        ? 'bg-[#0b2a22] border-[#34d399] text-[#ecfdf5] scale-[0.98]'
        : state === 'miss'
          ? 'bg-[#2c0d16] border-[#fb7185] text-[#ffe4e6]'
          : state === 'dim'
            ? 'bg-[#07080c] border-white/[0.06] text-[#64748b] opacity-55'
            : 'bg-[#090b10] hover:bg-[#111520] border-white/[0.12] hover:border-[#38bdf8]/60 text-white active:scale-[0.96]';

    return (
      <button
        type="button"
        data-sprint-tile="true"
        data-testid={`sprint-tile-${id}`}
        disabled={disabled}
        onClick={() => onSelect(id)}
        className={`relative rounded-[12px] border flex flex-col items-center justify-center select-none cursor-pointer disabled:cursor-default ${
          isReadingMode ? 'min-h-[68px] px-3 py-2.5' : 'min-h-[82px] px-2 py-2.5'
        } ${stateClasses}`}
        style={{
          transition:
            'transform 90ms ease-out, background-color 110ms ease-out, border-color 110ms ease-out, opacity 120ms ease-out',
        }}
      >
        {hotkeyLabel && (
          <span className="absolute top-1.5 left-2 text-[9px] font-mono text-white/35">
            {hotkeyLabel}
          </span>
        )}
        <span
          className={
            isReadingMode
              ? 'font-[var(--font-jp)] text-lg font-bold tracking-wide leading-tight'
              : 'font-[var(--font-kanji)] text-3xl sm:text-[34px] font-bold leading-none'
          }
          lang="ja"
        >
          {label}
        </span>
        {sublabel && (
          <span className="text-[10px] font-mono text-[#94a3b8] mt-1 truncate max-w-full">
            {sublabel}
          </span>
        )}
      </button>
    );
  }
);
RescueSprintTile.displayName = 'RescueSprintTile';
