import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, CornerDownLeft, Keyboard, Sparkles } from 'lucide-react';
import {
  evaluateForgeSubmission,
  FORGE_MAX_READINGS,
  FORGE_MAX_WORDS,
  ForgeAcceptedEntry,
  ForgeScriptTier,
} from '../engine/typingForge';
import { playSound } from '../engine/soundEngine';
import { KanjiEntry, KanjiProgress } from '../types/kanji';
import { applyHiraganaModifier } from '../utils/japanese';
import { HiraganaKeyboard } from './HiraganaKeyboard';

interface GoldenTypingBarProps {
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  dailyStreak: number;
  onEntryAccepted: (entry: ForgeAcceptedEntry) => void;
  onDone: () => void;
}

interface FloatingPop {
  id: number;
  xp: number;
  headline: string;
  sublabel: string;
}

function scriptTierLabel(tier: ForgeScriptTier): string {
  switch (tier) {
    case 'kanji_native':
      return 'Native Kanji 1.6×';
    case 'kana_native':
      return 'Native Kana 1.35×';
    case 'romaji_exact':
      return 'Exact Romaji 1.0×';
    case 'fuzzy_close':
      return 'Close Match 0.6×';
  }
}

/**
 * Golden Active Recall Forge ("Typing Bar").
 * Triggered selectively on zero-hint, first-guess Mode 1 solves.
 * Rewards active typing of up to 2 common readings and 2 Japanese words containing the kanji
 * in romaji, hiragana, or full kanji+okurigana, paired with a full 46-key Hiragana keyboard.
 */
export function GoldenTypingBar({
  kanji,
  progress,
  dailyStreak,
  onEntryAccepted,
  onDone,
}: GoldenTypingBarProps) {
  const [inputValue, setInputValue] = useState('');
  const [acceptedEntries, setAcceptedEntries] = useState<ForgeAcceptedEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fuzzyCoaching, setFuzzyCoaching] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);
  const [floatingPop, setFloatingPop] = useState<FloatingPop | null>(null);
  const [showKeyboard, setShowKeyboard] = useState(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const sessionReadings = acceptedEntries
    .filter((e) => e.kind === 'reading')
    .map((e) => e.canonicalId);
  const sessionWordIds = acceptedEntries
    .filter((e) => e.kind === 'word')
    .map((e) => e.canonicalId);
  const totalForgeXp = acceptedEntries.reduce((sum, e) => sum + e.xpAwarded, 0);
  const allSlotsFull =
    sessionReadings.length >= FORGE_MAX_READINGS && sessionWordIds.length >= FORGE_MAX_WORDS;

  const shineTier = Math.min(3, acceptedEntries.length);
  const shineClass =
    shineTier >= 3
      ? 'golden-forge-shell--shine-3'
      : shineTier === 2
        ? 'golden-forge-shell--shine-2'
        : shineTier === 1
          ? 'golden-forge-shell--shine-1'
          : '';

  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [kanji.id]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (allSlotsFull) return;

    const result = evaluateForgeSubmission({
      rawInput: inputValue,
      kanji,
      progress,
      sessionReadings,
      sessionWordIds,
      dailyStreak,
    });

    if (!result.accepted || !result.entry) {
      playSound('wrong');
      setErrorMsg(result.errorReason ?? 'Try another reading or compound word.');
      setFuzzyCoaching(null);
      setShakeTick((t) => t + 1);
      return;
    }

    const entry = result.entry;
    playSound('forgeAccept');
    if (entry.isFirstDiscovery) {
      window.setTimeout(() => playSound('learned'), 220);
    }
    setAcceptedEntries((prev) => [...prev, entry]);
    setInputValue('');
    setErrorMsg(null);
    setFuzzyCoaching(
      entry.fuzzyCorrection
        ? `Close spelling! Exact form: ${entry.fuzzyCorrection} — partial bonus awarded.`
        : null
    );
    setFloatingPop({
      id: Date.now(),
      xp: entry.xpAwarded,
      headline: entry.isFirstDiscovery ? 'First Discovery!' : 'Memory Recall',
      sublabel: scriptTierLabel(entry.scriptTier),
    });

    onEntryAccepted(entry);
    inputRef.current?.focus();
  };

  const handleKeyboardChar = (ch: string) => {
    playSound('typingKey');
    setErrorMsg(null);
    setInputValue((prev) => prev + ch);
    inputRef.current?.focus();
  };

  const handleKeyboardModifier = (mod: 'dakuten' | 'handakuten' | 'small') => {
    playSound('typingKey');
    setErrorMsg(null);
    setInputValue((prev) => applyHiraganaModifier(prev, mod));
    inputRef.current?.focus();
  };

  const handleKeyboardBackspace = () => {
    setErrorMsg(null);
    setInputValue((prev) => prev.slice(0, -1));
    inputRef.current?.focus();
  };

  const handleKeyboardClear = () => {
    setErrorMsg(null);
    setInputValue('');
    inputRef.current?.focus();
  };

  return (
    <section
      data-testid="golden-forge-bar"
      data-shine-level={shineTier}
      aria-label="Golden Active Recall Forge"
      className={`relative rounded-[24px] overflow-hidden golden-forge-shell ${shineClass} animate-fade-up`}
    >
      {/* Animated Champagne-Gold Top Glint Bar */}
      <div className="h-[3px] w-full golden-forge-shimmer-bar" aria-hidden="true" />

      <div className="p-4 sm:p-5 space-y-4">
        {/* Header & Purpose Note */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#f5d076]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Golden Active Recall Forge</span>
              <span className="text-[#8e7d55]">·</span>
              <span className="font-mono text-[#fef3c7] tabular-nums whitespace-nowrap">
                +{totalForgeXp} XP
              </span>
            </div>
            <p className="text-xs text-[#d9cfba] leading-relaxed max-w-2xl">
              Zero-hint first try! Prove active recall by typing up to{' '}
              <span className="text-white font-medium">2 common readings</span> and{' '}
              <span className="text-white font-medium">
                2 Japanese words containing 「{kanji.char}」
              </span>{' '}
              in romaji, hiragana, or native kanji to earn bonus Mastery XP and evolve{' '}
              <span className="text-[#f5d076] font-medium">Scribe&apos;s Gilt「筆」</span>.
            </p>
          </div>

          {/* Slot Counters (zero static pills — crisp inline typography) */}
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0 pt-0.5 whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <span className="text-[#a89a7a]">Readings</span>
              <span
                data-testid="forge-readings-count"
                className={
                  sessionReadings.length >= FORGE_MAX_READINGS
                    ? 'text-[#f5d076] font-semibold'
                    : 'text-white font-semibold'
                }
              >
                {sessionReadings.length}/{FORGE_MAX_READINGS}
              </span>
            </div>
            <span className="text-white/15">|</span>
            <div className="flex items-center gap-1.5">
              <span className="text-[#a89a7a]">Words</span>
              <span
                data-testid="forge-words-count"
                className={
                  sessionWordIds.length >= FORGE_MAX_WORDS
                    ? 'text-[#f5d076] font-semibold'
                    : 'text-white font-semibold'
                }
              >
                {sessionWordIds.length}/{FORGE_MAX_WORDS}
              </span>
            </div>
          </div>
        </div>

        {/* Non-overlapping Golden +XP Reward Toast positioned cleanly below counters */}
        {floatingPop && (
          <div className="flex justify-end">
            <div
              key={floatingPop.id}
              data-testid="forge-xp-pop"
              aria-live="polite"
              className="animate-bubbly-xp inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#f5d076] via-[#fef08a] to-[#eab308] px-3.5 py-1.5 text-[#171207] shadow-lg shadow-[#f5d076]/30"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <div className="leading-tight flex items-center gap-2">
                <span className="font-mono text-sm font-bold tabular-nums whitespace-nowrap">
                  +{floatingPop.xp} XP
                </span>
                <span className="text-[10px] font-semibold tracking-wide uppercase opacity-85">
                  {floatingPop.headline} · {floatingPop.sublabel}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Input Row */}
        <form
          onSubmit={handleSubmit}
          key={shakeTick > 0 ? `shake-${shakeTick}` : 'steady'}
          className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 ${
            shakeTick > 0 ? 'animate-shake' : ''
          }`}
        >
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              disabled={allSlotsFull}
              data-testid="golden-forge-input"
              onChange={(e) => {
                playSound('typingKey');
                setErrorMsg(null);
                setInputValue(e.target.value);
              }}
              placeholder={
                allSlotsFull
                  ? 'All 4 Forge slots filled — click Done to continue!'
                  : `Romaji, hiragana, or ${kanji.char} word…`
              }
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="w-full rounded-[16px] bg-[#0e1017] border border-[#f5d076]/40 focus:border-[#fef08a] focus:outline-none px-4 py-3 text-base text-white placeholder-[#7a7364] transition-colors"
              style={{ fontFamily: 'var(--font-jp)' }}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={allSlotsFull || !inputValue.trim()}
              data-testid="golden-forge-submit"
              className="squircle-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#171207] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-110 disabled:opacity-40 cursor-pointer"
            >
              <span>Forge</span>
              <CornerDownLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onDone}
              data-testid="golden-forge-done"
              className="squircle-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-white bg-[#242a3a] hover:bg-[#2f374c] border border-white/15 cursor-pointer"
            >
              <Check className="w-4 h-4 text-[#f5d076]" />
              <span>Done</span>
            </button>
          </div>
        </form>

        {/* Inline Feedback (Error or Close-Spelling Coaching) */}
        {errorMsg && (
          <p data-testid="forge-error" className="text-xs text-[#f28b82] leading-snug">
            {errorMsg}
          </p>
        )}
        {fuzzyCoaching && (
          <p data-testid="forge-fuzzy-coaching" className="text-xs text-[#fbbf24] leading-snug">
            {fuzzyCoaching}
          </p>
        )}

        {/* Logged Golden Entries */}
        {acceptedEntries.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {acceptedEntries.map((entry, idx) => (
              <div
                key={`${entry.kind}-${entry.canonicalId}-${idx}`}
                data-testid="forge-accepted-entry"
                className="animate-spring-reward flex items-center justify-between gap-2.5 rounded-[14px] bg-[#241e12]/90 border border-[#f5d076]/35 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span
                      className="text-base font-semibold text-[#fffbeb] truncate"
                      style={{ fontFamily: 'var(--font-jp)' }}
                    >
                      {entry.displayText}
                    </span>
                    {entry.kind === 'word' && entry.reading !== entry.displayText && (
                      <span
                        className="text-xs text-[#d6c7a1] shrink-0"
                        style={{ fontFamily: 'var(--font-jp)' }}
                      >
                        {entry.reading}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#b8aa8a] truncate">
                    {entry.kind === 'word'
                      ? `${entry.meaning ?? 'Word'} · ${entry.isFirstDiscovery ? 'First Discovery' : 'Memory Recall'}`
                      : `Common Reading · ${entry.isFirstDiscovery ? 'First Discovery' : 'Memory Recall'}`}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-xs font-bold text-[#f5d076] tabular-nums">
                    +{entry.xpAwarded} XP
                  </div>
                  <div className="text-[10px] text-[#c7b589]">{scriptTierLabel(entry.scriptTier)}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Full 46-Key Hiragana Keyboard Section */}
        <div className="pt-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowKeyboard((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#d6c7a1] hover:text-white cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5 text-[#f5d076]" />
              <span>Full Hiragana Keyboard (46 keys)</span>
              {showKeyboard ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            <span className="text-[11px] text-[#8f856e]">
              Native Kanji 1.6× · Hiragana 1.35× · Romaji 1.0×
            </span>
          </div>

          {showKeyboard && (
            <HiraganaKeyboard
              onChar={handleKeyboardChar}
              onModifier={handleKeyboardModifier}
              onBackspace={handleKeyboardBackspace}
              onClear={handleKeyboardClear}
              disabled={allSlotsFull}
            />
          )}
        </div>
      </div>
    </section>
  );
}
