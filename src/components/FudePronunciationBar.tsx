import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  Eye,
  EyeOff,
  Keyboard,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  buildFudePronunciationTargets,
  evaluateFudePronunciationInput,
  type FudePronunciationEvalResult,
  type FudePronunciationTarget,
  loadFudePronunciationAutoAudioPref,
  loadFudePronunciationHidePref,
  previewFudePronunciationKana,
  saveFudePronunciationAutoAudioPref,
  saveFudePronunciationHidePref,
} from '../engine/fudePronunciationDrill';
import { playSound } from '../engine/soundEngine';
import { KanjiEntry } from '../types/kanji';
import { applyHiraganaModifier } from '../utils/japanese';
import { isJapaneseSpeechSupported, speakJapanese } from '../utils/japaneseSpeech';
import { HiraganaKeyboard } from './HiraganaKeyboard';

interface FudePronunciationBarProps {
  kanji: KanjiEntry;
  /** Current writing rep number (1-indexed) inside the Mode 4 Drill Workbook */
  currentRepNumber: number;
  totalReps: number;
  onPronunciationMatched?: (res: FudePronunciationEvalResult) => void;
}

/**
 * Mode 4 Standalone Pronunciation Typing Bar (音声練習).
 * Completely separate from Mode 1/2's Golden Active Recall Forge.
 * Designed specifically for Mode 4's repeated kanji drill workbook so learners type
 * and hear the kanji's readings & words alongside repeated stroke practice.
 */
export function FudePronunciationBar({
  kanji,
  currentRepNumber,
  totalReps,
  onPronunciationMatched,
}: FudePronunciationBarProps) {
  const [inputValue, setInputValue] = useState('');
  const [countsByTargetId, setCountsByTargetId] = useState<Record<string, number>>({});
  const [xpEarnedOnKanji, setXpEarnedOnKanji] = useState<number>(0);
  const [lastFeedback, setLastFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
    key: number;
  } | null>(null);
  const [hideReadings, setHideReadings] = useState<boolean>(() =>
    loadFudePronunciationHidePref()
  );
  const [autoAudio, setAutoAudio] = useState<boolean>(() =>
    loadFudePronunciationAutoAudioPref()
  );
  const [showKeyboard, setShowKeyboard] = useState<boolean>(false);
  const [shakeKey, setShakeKey] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const targets = useMemo(() => buildFudePronunciationTargets(kanji), [kanji]);
  const liveKanaPreview = useMemo(() => previewFudePronunciationKana(inputValue), [inputValue]);

  const totalTypedOnKanji = useMemo(
    () => Object.values(countsByTargetId).reduce((sum, n) => sum + n, 0),
    [countsByTargetId]
  );
  const uniqueUnlockedCount = useMemo(
    () => Object.keys(countsByTargetId).length,
    [countsByTargetId]
  );

  // Reset per-kanji typing stamps when advancing to a different kanji (keeping Hide/Audio preferences!)
  useEffect(() => {
    setInputValue('');
    setCountsByTargetId({});
    setXpEarnedOnKanji(0);
    setLastFeedback(null);
  }, [kanji.char]);

  const toggleHideReadings = () => {
    playSound('uiClick');
    setHideReadings((prev) => {
      const next = !prev;
      saveFudePronunciationHidePref(next);
      return next;
    });
  };

  const toggleAutoAudio = () => {
    playSound('uiClick');
    setAutoAudio((prev) => {
      const next = !prev;
      saveFudePronunciationAutoAudioPref(next);
      return next;
    });
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const res = evaluateFudePronunciationInput({
      rawInput: inputValue,
      kanji,
      countsByTargetId,
      xpEarnedOnKanji,
    });

    if (!res.accepted || !res.target) {
      playSound('wrong');
      setShakeKey((k) => k + 1);
      setLastFeedback({ tone: 'err', text: res.feedback, key: Date.now() });
      return;
    }

    const matched: FudePronunciationTarget = res.target;
    playSound('forgeAccept');
    if (autoAudio && isJapaneseSpeechSupported()) {
      speakJapanese(matched.kana);
    }

    setCountsByTargetId((prev) => ({
      ...prev,
      [matched.id]: res.typedCountForTarget,
    }));
    if (res.xpAwarded > 0) {
      setXpEarnedOnKanji((prev) => prev + res.xpAwarded);
    }
    setInputValue('');
    setLastFeedback({ tone: 'ok', text: res.feedback, key: Date.now() });
    onPronunciationMatched?.(res);
    inputRef.current?.focus();
  };

  const handleKeyboardChar = (ch: string) => {
    playSound('typingKey');
    setInputValue((prev) => prev + ch);
    inputRef.current?.focus();
  };

  const handleKeyboardModifier = (mod: 'dakuten' | 'handakuten' | 'small') => {
    playSound('typingKey');
    setInputValue((prev) => applyHiraganaModifier(prev, mod));
    inputRef.current?.focus();
  };

  const handleKeyboardBackspace = () => {
    setInputValue((prev) => prev.slice(0, -1));
    inputRef.current?.focus();
  };

  const handleKeyboardClear = () => {
    setInputValue('');
    inputRef.current?.focus();
  };

  return (
    <div
      data-testid="fude-pronunciation-bar"
      className="squircle-panel p-4 bg-[#070a13]/95 border border-[#38bdf8]/28 space-y-3"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
            <Keyboard className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
            <span className="font-[var(--font-jp)] text-[#7dd3fc]" lang="ja">
              音声練習
            </span>
            <span>Pronunciation Typing</span>
          </span>
          <span
            data-testid="fude-pron-counter"
            className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#38bdf8]/12 border border-[#38bdf8]/30 text-[#bae6fd] tabular-nums"
          >
            {totalTypedOnKanji} typed · {uniqueUnlockedCount}/{targets.length} linked · Rep{' '}
            {Math.min(currentRepNumber, totalReps)}/{totalReps}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="fude-pron-hide-toggle"
            aria-pressed={hideReadings}
            title={
              hideReadings
                ? 'Readings hidden for pure recall practice (saved). Click to show.'
                : 'Hide reading labels to test pronunciation from memory (saved).'
            }
            onClick={toggleHideReadings}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-[8px] text-[10.5px] font-mono border transition-colors cursor-pointer ${
              hideReadings
                ? 'bg-[#f59e0b]/14 border-[#f59e0b]/45 text-[#fde68a]'
                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-[#a8b3c7]'
            }`}
          >
            {hideReadings ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{hideReadings ? 'Recall (Hidden)' : 'Hide Readings'}</span>
          </button>

          {isJapaneseSpeechSupported() && (
            <button
              type="button"
              data-testid="fude-pron-audio-toggle"
              aria-pressed={autoAudio}
              title={autoAudio ? 'Auto-pronounce matched readings (ON)' : 'Auto-pronounce (OFF)'}
              onClick={toggleAutoAudio}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-[8px] text-[10.5px] font-mono border transition-colors cursor-pointer ${
                autoAudio
                  ? 'bg-[#38bdf8]/14 border-[#38bdf8]/40 text-[#7dd3fc]'
                  : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-[#7c869b]'
              }`}
            >
              {autoAudio ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              <span>Audio</span>
            </button>
          )}

          <button
            type="button"
            data-testid="fude-pron-keypad-toggle"
            aria-expanded={showKeyboard}
            onClick={() => {
              playSound('uiClick');
              setShowKeyboard((v) => !v);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] text-[10.5px] font-mono bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[#cbd5e1] cursor-pointer"
          >
            <span className="font-[var(--font-jp)]">あ</span>
            <span>Keypad</span>
            {showKeyboard ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>

      {/* Pronunciation & Word Practice Chips (Click to listen; light up & increment ×N as you type!) */}
      <div className="flex flex-wrap gap-1.5">
        {targets.map((t) => {
          const count = countsByTargetId[t.id] ?? 0;
          const unlocked = count > 0;
          const masked = hideReadings && !unlocked;
          const kindBadge =
            t.kind === 'kun' ? 'kun' : t.kind === 'on' ? 'on' : 'word';
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`fude-pron-chip-${t.id}`}
              data-typed-count={count}
              onClick={() => {
                if (isJapaneseSpeechSupported()) {
                  speakJapanese(t.kana);
                }
                inputRef.current?.focus();
              }}
              title={
                masked
                  ? `Hidden ${kindBadge} reading — type it to reveal, or click to listen`
                  : `Click to listen: ${t.kana} (${t.romaji})${t.meaningHint ? ` — ${t.meaningHint}` : ''}`
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[9px] text-[11px] border transition-all cursor-pointer ${
                unlocked
                  ? 'bg-[#052e16]/75 border-[#34d399]/50 text-[#d1fae5]'
                  : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.09] text-[#cbd5e1]'
              }`}
            >
              {unlocked && <Check className="w-3 h-3 text-[#34d399] shrink-0" />}
              <span
                className={`text-[9px] font-mono uppercase px-1 py-0.2 rounded ${
                  t.kind === 'kun'
                    ? 'bg-[#38bdf8]/15 text-[#7dd3fc]'
                    : t.kind === 'on'
                      ? 'bg-[#a855f7]/15 text-[#d8b4fe]'
                      : 'bg-[#10b981]/15 text-[#6ee7b7]'
                }`}
              >
                {kindBadge}
              </span>
              {masked ? (
                <span className="font-mono text-[#7c869b]">
                  {t.kind === 'word' && t.wordKanji ? `${t.wordKanji} · •••` : '•••'}
                </span>
              ) : (
                <span className="font-[var(--font-jp)] font-semibold" lang="ja">
                  {t.kind === 'word' && t.wordKanji ? `${t.wordKanji} (${t.kana})` : t.displayLabel}
                  <span className="ml-1 font-mono font-normal text-[10px] text-[#94a3b8]">
                    {t.romaji}
                  </span>
                </span>
              )}
              {count > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[9.5px] font-mono font-bold bg-[#34d399]/20 text-[#6ee7b7]">
                  ×{count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Typing Input Bar + Live Romaji -> Kana Preview */}
      <form
        onSubmit={handleSubmit}
        className={`flex flex-wrap sm:flex-nowrap items-center gap-2 ${
          shakeKey > 0 && lastFeedback?.tone === 'err' ? 'animate-shake' : ''
        }`}
        key={lastFeedback?.tone === 'err' ? `err-${shakeKey}` : 'pron-form'}
      >
        <div className="relative flex-1 min-w-[200px]">
          <input
            ref={inputRef}
            type="text"
            data-testid="fude-pron-input"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (lastFeedback?.tone === 'err') setLastFeedback(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
              }
            }}
            autoComplete="off"
            spellCheck={false}
            placeholder={`Type pronunciation of 「${kanji.char}」 in romaji or かな (repeat as you write)...`}
            className="w-full px-3 py-2 pr-24 rounded-[10px] bg-black/55 border border-white/[0.12] focus:border-[#38bdf8]/60 focus:outline-none text-xs sm:text-sm text-white placeholder:text-[#6d7688]"
          />
          {liveKanaPreview && (
            <span
              data-testid="fude-pron-kana-preview"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-[#38bdf8]/15 border border-[#38bdf8]/35 font-[var(--font-jp)] text-xs font-semibold text-[#bae6fd]"
              lang="ja"
            >
              → {liveKanaPreview}
            </span>
          )}
        </div>

        <button
          type="submit"
          data-testid="fude-pron-submit"
          data-sfx="custom"
          disabled={!inputValue.trim()}
          className="squircle-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 disabled:opacity-40 border border-[#38bdf8]/45 text-[#bae6fd] whitespace-nowrap cursor-pointer shrink-0"
        >
          <span>Check</span>
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Instant Match / Coaching Feedback */}
      {lastFeedback && (
        <div
          key={lastFeedback.key}
          data-testid="fude-pron-feedback"
          data-tone={lastFeedback.tone}
          className={`rounded-[9px] px-3 py-1.5 border text-xs animate-fade-up ${
            lastFeedback.tone === 'ok'
              ? 'bg-[#052e16]/75 border-[#34d399]/45 text-[#6ee7b7]'
              : 'bg-[#2a0c14]/80 border-[#fb7185]/45 text-[#fda4af]'
          }`}
        >
          {lastFeedback.text}
        </div>
      )}

      {/* Optional Collapsible 46-Key Hiragana Keypad */}
      {showKeyboard && (
        <div className="pt-1 border-t border-white/[0.07]">
          <HiraganaKeyboard
            onChar={handleKeyboardChar}
            onModifier={handleKeyboardModifier}
            onBackspace={handleKeyboardBackspace}
            onClear={handleKeyboardClear}
          />
        </div>
      )}
    </div>
  );
}
