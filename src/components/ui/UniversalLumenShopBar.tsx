import React, { useState } from 'react';
import { Sparkles, Check } from 'lucide-react';
import type { UniversalLumenHintSpec } from '../../engine/universalLumenEngine';
import { LumenIcon, LumenCounter, emitLumenSpend } from './LumenIcon';

export interface UniversalLumenShopBarProps {
  balance: number;
  hints: UniversalLumenHintSpec[];
  usedHintIds: ReadonlySet<string>;
  disabledHintIds?: ReadonlySet<string>;
  locked?: boolean;
  lockedReason?: string;
  deltaBanner?: { delta: number; label: string; key: number } | null;
  onPurchaseHint: (hint: UniversalLumenHintSpec, triggerEl: HTMLElement | null) => boolean;
  compact?: boolean;
}

/**
 * Shared Session-Local Lumen Hint Bar for Mode 1 Kana, Conjugation Forge,
 * Sentence Forge, Particle & Grammar Arena, Sense Drill, and Talking with AI.RI.
 * Reuses the authentic Proto-Aether WebGL2 LumenIcon + Point 01 cost-scaled
 * supernova detonation on verified paid hint purchases.
 * Lumen is strictly session-scoped: resets each session with zero global carryover.
 */
export function UniversalLumenShopBar({
  balance,
  hints,
  usedHintIds,
  disabledHintIds,
  locked = false,
  lockedReason = 'Hints locked for this challenge round',
  deltaBanner = null,
  onPurchaseHint,
  compact = false,
}: UniversalLumenShopBarProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (hints.length === 0) return null;

  return (
    <div
      data-testid="universal-lumen-shop"
      className={`rounded-[14px] border border-white/[0.09] bg-[#090b10]/90 ${
        compact ? 'px-3 py-2.5 space-y-2' : 'px-3.5 py-3 space-y-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LumenIcon variant="balance" sealTier={5} size={22} balanceAnchorId="shop" />
          <div className="flex items-baseline gap-1.5">
            <LumenCounter value={balance} className="font-mono text-sm font-bold text-white" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#7dd3fc]">
              Lumen
            </span>
          </div>
          {deltaBanner && (
            <span
              key={deltaBanner.key}
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                deltaBanner.delta >= 0
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-400/35 text-rose-300'
              }`}
            >
              {deltaBanner.delta >= 0 ? `+${deltaBanner.delta}` : deltaBanner.delta}{' '}
              {deltaBanner.label}
            </span>
          )}
        </div>
        <span className="text-[10px] font-mono text-[#7c869b]">
          {locked ? lockedReason : 'Session Lumen · Resets each session'}
        </span>
      </div>

      {!locked && (
        <div className="flex flex-wrap gap-2">
          {hints.map((hint) => {
            const alreadyUsed = usedHintIds.has(hint.id);
            const externallyDisabled = Boolean(disabledHintIds?.has(hint.id));
            const canAfford = balance >= hint.cost;
            const disabled = alreadyUsed || externallyDisabled || !canAfford;

            return (
              <button
                key={hint.id}
                type="button"
                data-testid={`universal-hint-${hint.id}`}
                data-hint-cost={hint.cost}
                disabled={disabled}
                title={`${hint.label} (${hint.cost} Lumen): ${hint.description}`}
                onMouseEnter={() => setHoveredId(hint.id)}
                onMouseLeave={() => setHoveredId((cur) => (cur === hint.id ? null : cur))}
                onFocus={() => setHoveredId(hint.id)}
                onBlur={() => setHoveredId((cur) => (cur === hint.id ? null : cur))}
                onClick={(e) => {
                  const targetEl = e.currentTarget;
                  const purchased = onPurchaseHint(hint, targetEl);
                  if (purchased && hint.cost > 0) {
                    emitLumenSpend({
                      amount: hint.cost,
                      targetEl,
                      sealTier: hint.sealTier,
                      sourceId: 'shop',
                    });
                  }
                }}
                className={`relative inline-flex items-center justify-between gap-2.5 px-3 py-2 rounded-[10px] border text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                  alreadyUsed
                    ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                    : hint.isPremium
                      ? 'bg-gradient-to-r from-[#a855f7]/20 to-[#38bdf8]/18 border-[#c084fc]/50 text-[#f5f3ff] hover:border-[#d8b4fe]'
                      : 'bg-white/[0.035] border-white/[0.11] text-[#dce3f0] hover:border-[#38bdf8]/45 hover:bg-white/[0.06]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold">
                  {alreadyUsed ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
                  )}
                  <span>{hint.shortLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold shrink-0">
                  {alreadyUsed ? (
                    <span className="text-[10px] text-emerald-300">ACTIVE</span>
                  ) : (
                    <>
                      <span className={canAfford ? 'text-[#bae6fd]' : 'text-rose-400'}>
                        {hint.cost}
                      </span>
                      <LumenIcon
                        variant="price"
                        sealTier={hint.sealTier}
                        size={20}
                        hovered={hoveredId === hint.id && !disabled}
                      />
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
