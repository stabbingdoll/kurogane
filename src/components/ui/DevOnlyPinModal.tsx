import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { useColorMode } from '../../engine/colorMode';
import { verifyAndUnlockDevMode } from '../../engine/devAuth';
import { playSound } from '../../engine/soundEngine';

interface DevOnlyPinModalProps {
  onUnlocked: () => void;
  onClose: () => void;
}

/**
 * Cyberpunk 4-digit PIN vault protecting the Dev Only lab & UI Profile switcher (Passcode: 1101).
 */
export const DevOnlyPinModal: React.FC<DevOnlyPinModalProps> = ({ onUnlocked, onClose }) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';

  const [digits, setDigits] = useState('');
  const [errorShake, setErrorShake] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pushDigit = useCallback(
    (d: string) => {
      setErrorMsg(null);
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        playSound('pinDigit', { pitchIndex: Number(d) });
        if (next.length === 4) {
          window.setTimeout(() => {
            if (verifyAndUnlockDevMode(next)) {
              playSound('pinUnlock');
              onUnlocked();
            } else {
              playSound('pinError');
              setErrorMsg('Access denied · Invalid passcode');
              setErrorShake((s) => s + 1);
              setDigits('');
            }
          }, 110);
        }
        return next;
      });
    },
    [onUnlocked]
  );

  const backspace = useCallback(() => {
    playSound('uiClick');
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playSound('modalClose');
        onClose();
      } else if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [backspace, onClose, pushDigit]);

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      data-testid="dev-only-pin-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Dev Only Passcode Gate"
      onClick={() => {
        playSound('modalClose');
        onClose();
      }}
      className={`fixed inset-0 z-[85] flex items-center justify-center p-4 backdrop-blur-lg ${
        isLight ? 'bg-slate-950/40' : 'bg-black/80'
      }`}
    >
      <div
        key={errorShake}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-xs rounded-[12px] border p-5 shadow-2xl space-y-4 ${
          errorShake > 0 ? 'animate-shake' : 'animate-pop'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#08080c] border-white/[0.16] text-white'
        }`}
      >
        <div
          className="pointer-events-none absolute top-0 inset-x-6 h-[2px]"
          style={{
            background: 'linear-gradient(90deg, transparent, #38bdf8, #a855f7, transparent)',
          }}
        />

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-[7px] border inline-flex items-center justify-center ${
                isLight
                  ? 'bg-sky-50 border-sky-200 text-sky-600'
                  : 'bg-[#38bdf8]/15 border-[#38bdf8]/40 text-[#38bdf8]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
            </span>
            <div>
              <div className="text-xs font-bold tracking-wide">Dev Only Vault</div>
              <div className={`text-[10px] font-mono ${isLight ? 'text-slate-500' : 'text-[#8994a9]'}`}>
                Enter 4-digit passcode
              </div>
            </div>
          </div>

          <button
            type="button"
            data-sfx="custom"
            onClick={() => {
              playSound('modalClose');
              onClose();
            }}
            aria-label="Close passcode prompt"
            className={`p-1.5 rounded-lg cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-white/10 text-[#a1a1aa]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 PIN Indicators */}
        <div className="flex items-center justify-center gap-3 py-2">
          {[0, 1, 2, 3].map((i) => {
            const filled = i < digits.length;
            return (
              <div
                key={i}
                className={`w-10 h-11 rounded-[8px] border flex items-center justify-center font-mono text-lg font-bold transition-all ${
                  filled
                    ? isLight
                      ? 'bg-sky-50 border-sky-400 text-sky-700'
                      : 'bg-[#38bdf8]/18 border-[#38bdf8] text-[#7dd3fc] shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                    : isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-300'
                      : 'bg-black/60 border-white/[0.12] text-[#3f3f46]'
                }`}
              >
                {filled ? '●' : '·'}
              </div>
            );
          })}
        </div>

        {errorMsg && (
          <div className="text-center text-[11px] font-mono text-[#fb7185]">{errorMsg}</div>
        )}

        {/* Tactile Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              data-sfx="custom"
              onClick={() => pushDigit(k)}
              className={`h-11 rounded-[8px] border font-mono text-sm font-bold cursor-pointer active:scale-95 transition-all ${
                isLight
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                  : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.10] text-white'
              }`}
            >
              {k}
            </button>
          ))}

          <button
            type="button"
            data-sfx="custom"
            onClick={() => {
              playSound('uiClick');
              setDigits('');
              setErrorMsg(null);
            }}
            className={`h-11 rounded-[8px] border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-500'
                : 'bg-white/[0.02] hover:bg-white/[0.08] border-white/[0.08] text-[#a1a1aa]'
            }`}
          >
            CLR
          </button>

          <button
            type="button"
            data-sfx="custom"
            onClick={() => pushDigit('0')}
            className={`h-11 rounded-[8px] border font-mono text-sm font-bold cursor-pointer active:scale-95 transition-all ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.10] text-white'
            }`}
          >
            0
          </button>

          <button
            type="button"
            data-sfx="custom"
            onClick={backspace}
            aria-label="Delete digit"
            className={`h-11 rounded-[8px] border inline-flex items-center justify-center cursor-pointer transition-colors ${
              isLight
                ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                : 'bg-white/[0.02] hover:bg-white/[0.08] border-white/[0.08] text-[#a1a1aa]'
            }`}
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        <div className={`flex items-center justify-center gap-1.5 text-[10px] font-mono ${isLight ? 'text-slate-400' : 'text-[#71717a]'}`}>
          <ShieldCheck className="w-3 h-3" />
          <span>Unlocks UI Profiles, Sandboxes &amp; In-Editor</span>
        </div>
      </div>
    </div>
  );
};
