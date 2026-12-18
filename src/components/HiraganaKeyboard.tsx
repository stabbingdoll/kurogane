import React from 'react';
import { Delete, RotateCcw } from 'lucide-react';

interface HiraganaKeyboardProps {
  onChar: (ch: string) => void;
  onModifier: (mod: 'dakuten' | 'handakuten' | 'small') => void;
  onBackspace: () => void;
  onClear: () => void;
  disabled?: boolean;
}

const LEFT_ROWS: string[][] = [
  ['あ', 'い', 'う', 'え', 'お'],
  ['か', 'き', 'く', 'け', 'こ'],
  ['さ', 'し', 'す', 'せ', 'そ'],
  ['た', 'ち', 'つ', 'て', 'と'],
  ['な', 'に', 'ぬ', 'ね', 'の'],
];

type RightKey =
  | { kind: 'kana'; label: string; value: string }
  | { kind: 'mod'; label: string; mod: 'dakuten' | 'handakuten' | 'small'; title: string };

const RIGHT_ROWS: RightKey[][] = [
  ['は', 'ひ', 'ふ', 'へ', 'ほ'].map((c) => ({ kind: 'kana', label: c, value: c })),
  ['ま', 'み', 'む', 'め', 'も'].map((c) => ({ kind: 'kana', label: c, value: c })),
  ['ら', 'り', 'る', 'れ', 'ろ'].map((c) => ({ kind: 'kana', label: c, value: c })),
  [
    { kind: 'kana', label: 'や', value: 'や' },
    { kind: 'kana', label: 'ゆ', value: 'ゆ' },
    { kind: 'kana', label: 'よ', value: 'よ' },
    { kind: 'mod', label: '゛', mod: 'dakuten', title: 'Toggle dakuten (e.g. か → が)' },
    { kind: 'mod', label: '゜', mod: 'handakuten', title: 'Toggle handakuten (e.g. は → ぱ)' },
  ],
  [
    { kind: 'kana', label: 'わ', value: 'わ' },
    { kind: 'kana', label: 'を', value: 'を' },
    { kind: 'kana', label: 'ん', value: 'ん' },
    { kind: 'mod', label: '小', mod: 'small', title: 'Toggle small kana (ゃ ゅ ょ っ)' },
    { kind: 'kana', label: 'ー', value: 'ー' },
  ],
];

/**
 * Full 46-key Gojuon Hiragana on-screen keyboard with dakuten (゛), handakuten (゜),
 * small kana (小), long vowel (ー), backspace, and clear.
 * Always displays all 46 base hiragana characters (never filtered to target letters).
 */
export function HiraganaKeyboard({
  onChar,
  onModifier,
  onBackspace,
  onClear,
  disabled = false,
}: HiraganaKeyboardProps) {
  return (
    <div
      data-testid="hiragana-keyboard"
      aria-label="Full Hiragana Keyboard"
      className="rounded-[18px] bg-[#101219]/90 border border-[#f5d076]/20 p-2.5 sm:p-3 space-y-2"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 sm:gap-2">
        {/* Left Gojuon Block: あ・か・さ・た・な */}
        <div className="space-y-1">
          {LEFT_ROWS.map((row, rIdx) => (
            <div key={`left-${rIdx}`} className="grid grid-cols-5 gap-1">
              {row.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  disabled={disabled}
                  data-hiragana-key={ch}
                  aria-label={`Hiragana ${ch}`}
                  onClick={() => onChar(ch)}
                  className="squircle-btn min-h-[38px] sm:min-h-[40px] flex items-center justify-center text-[15px] sm:text-base font-medium text-[#eef2f8] bg-[#1a1f2b] hover:bg-[#252c3d] hover:border-[#f5d076]/45 border border-white/[0.07] disabled:opacity-40 cursor-pointer select-none"
                  style={{ fontFamily: 'var(--font-jp)' }}
                >
                  {ch}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* Right Gojuon Block: は・ま・ら・や/ modifiers・わ/ん/ modifiers */}
        <div className="space-y-1">
          {RIGHT_ROWS.map((row, rIdx) => (
            <div key={`right-${rIdx}`} className="grid grid-cols-5 gap-1">
              {row.map((keyItem) => {
                if (keyItem.kind === 'mod') {
                  return (
                    <button
                      key={keyItem.label}
                      type="button"
                      disabled={disabled}
                      title={keyItem.title}
                      aria-label={keyItem.title}
                      data-hiragana-mod={keyItem.mod}
                      onClick={() => onModifier(keyItem.mod)}
                      className="squircle-btn min-h-[38px] sm:min-h-[40px] flex flex-col items-center justify-center leading-none font-semibold text-[#f5d076] bg-[#2a2214] hover:bg-[#3a2e1a] border border-[#f5d076]/35 disabled:opacity-40 cursor-pointer select-none"
                      style={{ fontFamily: 'var(--font-jp)' }}
                    >
                      {keyItem.mod === 'dakuten' ? (
                        <svg
                          viewBox="0 0 24 20"
                          className="w-4 h-3.5"
                          aria-hidden="true"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        >
                          <path d="M6.5 4.5 L10 11.5" />
                          <path d="M13.5 4.5 L17 11.5" />
                        </svg>
                      ) : keyItem.mod === 'handakuten' ? (
                        <svg
                          viewBox="0 0 24 20"
                          className="w-4 h-3.5"
                          aria-hidden="true"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                        >
                          <circle cx="12" cy="10" r="4.5" />
                        </svg>
                      ) : (
                        <span className="text-[13px] sm:text-sm leading-none">{keyItem.label}</span>
                      )}
                      <span className="text-[9px] font-mono font-medium text-[#d6be84]/85 mt-0.5 leading-none">
                        {keyItem.mod === 'dakuten'
                          ? 'ga'
                          : keyItem.mod === 'handakuten'
                            ? 'pa'
                            : 'ゃっ'}
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={keyItem.value}
                    type="button"
                    disabled={disabled}
                    data-hiragana-key={keyItem.value}
                    aria-label={`Hiragana ${keyItem.label}`}
                    onClick={() => onChar(keyItem.value)}
                    className="squircle-btn min-h-[38px] sm:min-h-[40px] flex items-center justify-center text-[15px] sm:text-base font-medium text-[#eef2f8] bg-[#1a1f2b] hover:bg-[#252c3d] hover:border-[#f5d076]/45 border border-white/[0.07] disabled:opacity-40 cursor-pointer select-none"
                    style={{ fontFamily: 'var(--font-jp)' }}
                  >
                    {keyItem.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Tactile Utility Strip */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
        <span className="text-[11px] text-[#98a2b7] leading-tight">
          Tap kana, then <span className="text-[#f5d076] font-medium">゛</span> /{' '}
          <span className="text-[#f5d076] font-medium">゜</span> /{' '}
          <span className="text-[#f5d076] font-medium">小</span> to voice or shrink the last letter
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={disabled}
            onClick={onBackspace}
            aria-label="Backspace"
            className="squircle-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#d5dce8] bg-[#1b202d] hover:bg-[#252c3d] border border-white/10 cursor-pointer"
          >
            <Delete className="w-3.5 h-3.5" />
            <span>Del</span>
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onClear}
            aria-label="Clear input"
            className="squircle-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#98a2b7] hover:text-white bg-[#151923] hover:bg-[#1e2433] border border-white/[0.08] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>
    </div>
  );
}
