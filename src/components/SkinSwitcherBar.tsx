import React from 'react';
import {
  BLACK_SHADER_CHECKPOINT_IDS,
  PRIMARY_UI_SKIN_ORDER,
  UI_SKINS,
  UiSkinId,
} from '../engine/uiSkin';

interface SkinSwitcherBarProps {
  activeSkin: UiSkinId;
  onSelectSkin: (skin: UiSkinId) => void;
  variant?: 'default' | 'reflect';
}

export function SkinSwitcherBar({
  activeSkin,
  onSelectSkin,
  variant = 'default',
}: SkinSwitcherBarProps) {
  const isCheckpointActive = BLACK_SHADER_CHECKPOINT_IDS.includes(activeSkin);

  return (
    <div
      data-testid="skin-switcher"
      role="group"
      aria-label="Select UI profile skin"
      className={`inline-flex flex-wrap items-center gap-1 p-1 ${
        variant === 'reflect'
          ? 'rounded-full bg-white/[0.04] border border-white/[0.10]'
          : 'rounded-[10px] bg-[#0e1118] border border-white/[0.08]'
      }`}
    >
      {PRIMARY_UI_SKIN_ORDER.map((skinId) => {
        const skin = UI_SKINS[skinId];
        const isSelected = activeSkin === skinId;
        return (
          <button
            key={skinId}
            type="button"
            data-testid={`skin-option-${skinId}`}
            aria-pressed={isSelected}
            title={skin.tagline}
            onClick={() => onSelectSkin(skinId)}
            className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              variant === 'reflect'
                ? `rounded-full ${
                    isSelected
                      ? 'bg-[#712fff]/45 text-white border border-[#cfb8ff]/45'
                      : 'text-[#efedfd]/60 hover:text-white border border-transparent'
                  }`
                : `rounded-[6px] ${
                    isSelected ? 'bg-white/14 text-white font-semibold' : 'text-[#8994a9] hover:text-white'
                  }`
            }`}
          >
            {skin.shortName}
          </button>
        );
      })}

      {/* 5 Saved Profile 2 Black Shader Checkpoints */}
      <select
        data-testid="skin-checkpoint-select"
        aria-label="Profile 2 Black Shader saved copies"
        value={isCheckpointActive ? activeSkin : ''}
        onChange={(e) => {
          const val = e.target.value as UiSkinId;
          if (val) onSelectSkin(val);
        }}
        className={`px-2 py-1 text-xs font-medium cursor-pointer focus:outline-none ${
          variant === 'reflect'
            ? `rounded-full border ${
                isCheckpointActive
                  ? 'bg-[#712fff]/45 text-white border-[#cfb8ff]/45'
                  : 'bg-transparent text-[#efedfd]/70 border-white/[0.10]'
              }`
            : `rounded-[6px] border ${
                isCheckpointActive
                  ? 'bg-white/14 text-white border-white/25 font-semibold'
                  : 'bg-[#0b0b0d] text-[#a1a1aa] border-white/[0.08] hover:text-white'
              }`
        }`}
      >
        <option value="" disabled className="bg-[#0a0a0c] text-[#a1a1aa]">
          P2 Black Shader (5) ▾
        </option>
        {BLACK_SHADER_CHECKPOINT_IDS.map((id) => (
          <option key={id} value={id} className="bg-[#0a0a0c] text-white">
            {UI_SKINS[id].name}
          </option>
        ))}
      </select>
    </div>
  );
}
