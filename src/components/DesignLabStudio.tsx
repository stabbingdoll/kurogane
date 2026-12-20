import React, { useState } from 'react';
import { Layers, Sparkles } from 'lucide-react';
import { PlayerSaveData, StageNumber } from '../types/kanji';
import { ReflectMcpProfile } from './ReflectMcpProfile';
import { ReflectMockHub } from './ReflectMockHub';

export type DesignLabProfileId = 'reflect_mcp_v2' | 'reflect_v1';

interface DesignLabStudioProps {
  save: PlayerSaveData;
  initialStage: StageNumber;
  onExit: () => void;
}

const PROFILES: Array<{
  id: DesignLabProfileId;
  label: string;
  tag: string;
}> = [
  { id: 'reflect_mcp_v2', label: 'Profile 2 · Reflect × MCP', tag: 'Exact Black Hole + App Shell' },
  { id: 'reflect_v1', label: 'Profile 1 · Reflect V1', tag: 'Cards + Button Switcher' },
];

export function DesignLabStudio({ save, initialStage, onExit }: DesignLabStudioProps) {
  const [activeProfile, setActiveProfile] = useState<DesignLabProfileId>('reflect_mcp_v2');

  return (
    <div data-testid="design-lab-studio" className="relative min-h-screen bg-[#030014]">
      {/* Active Mockup Profile */}
      {activeProfile === 'reflect_mcp_v2' ? (
        <ReflectMcpProfile save={save} initialStage={initialStage} onExit={onExit} />
      ) : (
        <ReflectMockHub save={save} initialStage={initialStage} onExit={onExit} />
      )}

      {/* Floating Bottom-Center Multi-Profile Switcher Dock (Stays Out of the Way of Hero & Header!) */}
      <div
        data-testid="design-lab-profile-dock"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#09051d]/90 backdrop-blur-xl border border-[#ba9cff]/35 shadow-[0_12px_36px_rgba(0,0,0,0.78),inset_0_0_14px_rgba(186,156,255,0.14)]"
        role="tablist"
        aria-label="Design Lab Mockup Profiles"
      >
        <span className="hidden sm:inline-flex items-center gap-1 pl-2 pr-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#ba9cff]">
          <Layers className="w-3 h-3" />
          Profiles
        </span>
        {PROFILES.map((p) => {
          const active = activeProfile === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`design-profile-tab-${p.id}`}
              onClick={() => {
                setActiveProfile(p.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-[#712fff]/45 text-white border border-[#cfb8ff]/50 shadow-[inset_0_0_10px_rgba(207,184,255,0.28)]'
                  : 'text-[#efedfd]/65 hover:text-white hover:bg-white/[0.06] border border-transparent'
              }`}
            >
              {active && <Sparkles className="w-3 h-3 text-[#cfb8ff]" />}
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
