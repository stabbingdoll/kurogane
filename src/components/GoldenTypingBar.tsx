import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Award, Check, CornerDownLeft, HelpCircle, Sparkles, XCircle } from 'lucide-react';
import {
  evaluateForgeSubmission,
  FORGE_MAX_READINGS,
  FORGE_MAX_WORDS,
  ForgeAcceptedEntry,
  ForgeScriptTier,
} from '../engine/typingForge';
import {
  computeKanjiCoverageSummary,
  evaluateActiveRecallSubmission,
  OPEN_RECALL_DIVERSITY_BONUS_POINTS,
  type ActiveRecallEvalResult,
} from '../engine/mode1ActiveRecall';
import { playSound } from '../engine/soundEngine';
import { KanjiEntry, KanjiProgress, Mode1ActiveRecallTarget } from '../types/kanji';

interface GoldenTypingBarProps {
  kanji: KanjiEntry;
  progress?: KanjiProgress;
  dailyStreak: number;
  /** 'active_recall' = K1 round-first single target; 'forge' = legacy multi-entry fallback */
  mode?: 'active_recall' | 'forge';
  /** Required when mode === 'active_recall' */
  activeRecallTarget?: Mode1ActiveRecallTarget;
  onActiveRecallComplete?: (outcome: {
    clean: boolean;
    gaveUp: boolean;
    hadTypoBeforeSuccess: boolean;
    wrongAttempts: number;
    elapsedMs: number;
    evalResult?: ActiveRecallEvalResult;
  }) => void;
  onEntryAccepted?: (entry: ForgeAcceptedEntry, elapsedMs: number) => void;
  onDone?: () => void;
}

interface FloatingPop {
  id: number;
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
      return 'Typo Coaching';
  }
}

/**
 * Golden Active Recall Typing Bar (K1 Round-First & Hardened §K).
 * - Furigana on-screen keyboard removed (§04); uses native physical keyboard & IME cleanly.
 * - Full IME composition guard prevents half-composed submissions.
 * - In `active_recall` mode: presents ONE narrow cue, displays curated coverage counts,
 *   evaluates EXCLUSIVELY against the intended target, and reports real elapsed time.
 * - In `forge` mode: surfaces homophone disambiguation chips & honest typo suggestions
 *   without silently substituting unrelated lexicon words.
 */
export function GoldenTypingBar({
  kanji,
  progress,
  dailyStreak,
  mode = 'forge',
  activeRecallTarget,
  onActiveRecallComplete,
  onEntryAccepted,
  onDone,
}: GoldenTypingBarProps) {
  const [inputValue, setInputValue] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [acceptedEntries, setAcceptedEntries] = useState<ForgeAcceptedEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [typoCoaching, setTypoCoaching] = useState<string | null>(null);
  const [ambiguousChoices, setAmbiguousChoices] = useState<
    Array<{ id: string; word: string; reading: string; meaning: string }>
  >([]);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hadTypo, setHadTypo] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);
  const [floatingPop, setFloatingPop] = useState<FloatingPop | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const isActiveRecall = mode === 'active_recall' && Boolean(activeRecallTarget);
  const isOpenRecall = Boolean(isActiveRecall && activeRecallTarget?.openRecallMode);
  const coverage = computeKanjiCoverageSummary(kanji, progress);

  const sessionReadings = acceptedEntries
    .filter((e) => e.kind === 'reading')
    .map((e) => e.canonicalId);
  const sessionWordIds = acceptedEntries
    .filter((e) => e.kind === 'word')
    .map((e) => e.canonicalId);
  const allSlotsFull =
    !isActiveRecall &&
    sessionReadings.length >= FORGE_MAX_READINGS &&
    sessionWordIds.length >= FORGE_MAX_WORDS;

  const shineTier = isActiveRecall ? 1 : Math.min(3, acceptedEntries.length);
  const shineClass =
    shineTier >= 3
      ? 'golden-forge-shell--shine-3'
      : shineTier === 2
        ? 'golden-forge-shell--shine-2'
        : shineTier === 1
          ? 'golden-forge-shell--shine-1'
          : '';

  useEffect(() => {
    startedAtRef.current = Date.now();
    setInputValue('');
    setErrorMsg(null);
    setTypoCoaching(null);
    setAmbiguousChoices([]);
    setWrongAttempts(0);
    setHadTypo(false);
    setConfirmGiveUp(false);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [kanji.id, activeRecallTarget?.targetId, mode]);

  useEffect(() => {
    if (!confirmGiveUp) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playSound('uiClick');
        setConfirmGiveUp(false);
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [confirmGiveUp]);

  const submitValue = (rawOverride?: string) => {
    if (isComposing || allSlotsFull) return;
    const raw = (rawOverride ?? inputValue).trim();
    if (!raw) return;
    const elapsedMs = Math.max(400, Date.now() - startedAtRef.current);

    if (isActiveRecall && activeRecallTarget) {
      const res = evaluateActiveRecallSubmission({
        rawInput: raw,
        target: activeRecallTarget,
        kanji,
      });
      if (res.accepted) {
        playSound('forgeAccept');
        setErrorMsg(null);
        setTypoCoaching(res.coachingTip ?? null);
        onActiveRecallComplete?.({
          clean: true,
          gaveUp: false,
          hadTypoBeforeSuccess: hadTypo,
          wrongAttempts,
          elapsedMs,
          evalResult: res,
        });
        return;
      }

      playSound('wrong');
      setShakeTick((t) => t + 1);
      if (res.outcome === 'typo_suggestion') {
        setHadTypo(true);
        setTypoCoaching(res.coachingTip ?? 'Close spelling. Retype carefully to lock recall.');
        setErrorMsg(null);
      } else {
        setWrongAttempts((n) => n + 1);
        setTypoCoaching(null);
        setErrorMsg(res.errorReason ?? 'Try again or choose "I don\'t know".');
      }
      inputRef.current?.focus();
      return;
    }

    // Hardened legacy multi-slot Forge path (§K)
    const result = evaluateForgeSubmission({
      rawInput: raw,
      kanji,
      progress,
      sessionReadings,
      sessionWordIds,
      dailyStreak,
    });

    if (result.ambiguousCandidates && result.ambiguousCandidates.length > 1) {
      setAmbiguousChoices(result.ambiguousCandidates);
      setErrorMsg(result.errorReason ?? 'Multiple words match. Pick the one you meant:');
      setTypoCoaching(null);
      return;
    }

    if (!result.accepted || !result.entry) {
      playSound('wrong');
      setAmbiguousChoices([]);
      setErrorMsg(result.errorReason ?? 'Try another reading or compound word.');
      setTypoCoaching(result.suggestedForm ? `Suggested form: ${result.suggestedForm}` : null);
      setShakeTick((t) => t + 1);
      return;
    }

    const entry = result.entry;
    playSound('forgeAccept');
    if (entry.isFirstDiscovery) {
      window.setTimeout(() => playSound('learned'), 220);
    }
    setAmbiguousChoices([]);
    setAcceptedEntries((prev) => [...prev, entry]);
    setInputValue('');
    setErrorMsg(null);
    setTypoCoaching(null);
    setFloatingPop({
      id: Date.now(),
      headline: entry.isFirstDiscovery ? 'First Discovery!' : 'Memory Recall',
      sublabel: scriptTierLabel(entry.scriptTier),
    });

    onEntryAccepted?.(entry, elapsedMs);
    inputRef.current?.focus();
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    submitValue();
  };

  const handleGiveUpConfirm = () => {
    setConfirmGiveUp(false);
    const elapsedMs = Math.max(400, Date.now() - startedAtRef.current);
    onActiveRecallComplete?.({
      clean: false,
      gaveUp: true,
      hadTypoBeforeSuccess: hadTypo,
      wrongAttempts,
      elapsedMs,
    });
  };

  return (
    <section
      data-testid="golden-forge-bar"
      data-mode={isActiveRecall ? 'active-recall' : 'forge'}
      data-shine-level={shineTier}
      aria-label={isActiveRecall ? 'Active Recall Typing Challenge' : 'Golden Active Recall Forge'}
      className={`relative rounded-[20px] overflow-hidden golden-forge-shell ${shineClass} animate-fade-up`}
    >
      <div className="h-[3px] w-full golden-forge-shimmer-bar" aria-hidden="true" />

      <div className="p-4 sm:p-5 space-y-3.5">
        {/* Header & Coverage */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#f5d076]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isOpenRecall
                  ? 'Typing Bar 2.0 · Open Japanese Recall'
                  : isActiveRecall
                    ? 'Active Recall'
                    : 'Golden Active Recall Forge'}
              </span>
              {isActiveRecall && !isOpenRecall && activeRecallTarget?.readingKind && (
                <>
                  <span className="text-[#8e7d55]">·</span>
                  <span className="text-[#fef3c7] font-mono">
                    {activeRecallTarget.readingKind === 'on'
                      ? "ON'YOMI"
                      : activeRecallTarget.readingKind === 'kun'
                        ? "KUN'YOMI"
                        : 'WORD'}
                  </span>
                </>
              )}
            </div>

            {isActiveRecall && activeRecallTarget ? (
              <div className="space-y-1 pt-0.5">
                <div
                  data-testid="active-recall-cue"
                  className="text-base sm:text-lg font-semibold text-white leading-snug"
                  style={{ fontFamily: 'var(--font-jp)' }}
                >
                  {activeRecallTarget.cuePrimary}
                </div>
                <p className="text-xs text-[#d9cfba] leading-relaxed">
                  {activeRecallTarget.cueSublabel}
                </p>
                {activeRecallTarget.bonusTarget && (
                  <div
                    data-testid="open-recall-bonus-ribbon"
                    className="mt-1.5 rounded-[12px] bg-[#f5d076]/[0.08] border border-[#f5d076]/30 px-3 py-2 flex flex-wrap items-center gap-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f5d076]/20 text-[#fde68a] font-mono text-[10px] font-semibold uppercase tracking-wider shrink-0">
                      <Award className="w-3 h-3" />
                      <span>Optional Bonus +{OPEN_RECALL_DIVERSITY_BONUS_POINTS} pts</span>
                    </span>
                    <span className="text-[#f1e5c8] leading-snug">
                      Target sense: <strong className="text-white">&ldquo;{activeRecallTarget.bonusTarget.meaningCue}&rdquo;</strong>
                      <span className="text-[#b8aa8d]"> (optional; any valid Japanese reading or word still passes)</span>
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#d9cfba] leading-relaxed max-w-2xl">
                Type exact readings or real Japanese words containing 「{kanji.char}」 in romaji, hiragana, or native kanji.
              </p>
            )}
          </div>

          <div
            data-testid="kanji-coverage-summary"
            className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums shrink-0 pt-0.5 text-[#c7b589]"
          >
            {isActiveRecall ? (
              <>
                <span>
                  Meanings{' '}
                  <strong className="text-white">
                    {coverage.meaningsRecognized}/{coverage.meaningsTotal}
                  </strong>
                </span>
                <span className="text-white/15">|</span>
                <span>
                  Readings{' '}
                  <strong className="text-white">
                    {coverage.readingsRecognized}/{coverage.readingsTotal}
                  </strong>
                </span>
              </>
            ) : (
              <>
                <span>
                  Readings{' '}
                  <strong data-testid="forge-readings-count" className="text-white">
                    {sessionReadings.length}/{FORGE_MAX_READINGS}
                  </strong>
                </span>
                <span className="text-white/15">|</span>
                <span>
                  Words{' '}
                  <strong data-testid="forge-words-count" className="text-white">
                    {sessionWordIds.length}/{FORGE_MAX_WORDS}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        {floatingPop && (
          <div className="flex justify-end">
            <div
              key={floatingPop.id}
              data-testid="forge-xp-pop"
              aria-live="polite"
              className="animate-bubbly-xp inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#f5d076] via-[#fef08a] to-[#eab308] px-3.5 py-1.5 text-[#171207] shadow-lg shadow-[#f5d076]/30"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="text-[10px] font-semibold tracking-wide uppercase opacity-85">
                {floatingPop.headline} · {floatingPop.sublabel}
              </span>
            </div>
          </div>
        )}

        {/* Input Row (Native keyboard / IME only — furigana keyboard removed per §04) */}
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
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              onChange={(e) => {
                playSound('typingKey');
                setErrorMsg(null);
                setAmbiguousChoices([]);
                setInputValue(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (isComposing || e.nativeEvent.isComposing)) {
                  e.preventDefault();
                }
              }}
              placeholder={
                isOpenRecall
                  ? `Type any Japanese reading or word for 「${kanji.char}」 (hiragana, romaji, or kanji)…`
                  : isActiveRecall
                    ? activeRecallTarget?.kind === 'word'
                      ? 'Type the Japanese word (kanji, hiragana, or romaji)…'
                      : 'Type the Japanese reading in hiragana or romaji…'
                    : allSlotsFull
                      ? 'All slots filled. Press Done to continue.'
                      : `Romaji, hiragana, or ${kanji.char} word…`
              }
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="w-full rounded-[14px] bg-[#0a0b10] border border-[#f5d076]/40 focus:border-[#fef08a] focus:outline-none px-4 py-3 text-base text-white placeholder-[#7a7364] transition-colors"
              style={{ fontFamily: 'var(--font-jp)' }}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={allSlotsFull || !inputValue.trim() || isComposing}
              data-testid="golden-forge-submit"
              className="squircle-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#171207] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-110 disabled:opacity-40 cursor-pointer"
            >
              <span>{isActiveRecall ? 'Check' : 'Forge'}</span>
              <CornerDownLeft className="w-4 h-4" />
            </button>

            {isActiveRecall ? (
              <button
                type="button"
                onClick={() => {
                  playSound('uiClick');
                  setConfirmGiveUp((v) => !v);
                }}
                data-testid="active-recall-idk"
                className="squircle-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-3 text-xs font-semibold text-[#cbd5e1] bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>I don&apos;t know</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onDone}
                data-testid="golden-forge-done"
                className="squircle-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-white bg-[#242a3a] hover:bg-[#2f374c] border border-white/15 cursor-pointer"
              >
                <Check className="w-4 h-4 text-[#f5d076]" />
                <span>Done</span>
              </button>
            )}
          </div>
        </form>

        {/* Betterment 2.0 #11: Polished inline confirmation for Typing Bar "I don't know" */}
        {isActiveRecall && confirmGiveUp && (
          <div
            role="dialog"
            aria-label="Confirm reveal answer"
            data-testid="active-recall-idk-confirm"
            className="rounded-[14px] bg-[#0b0d14] border border-[#fb7185]/45 p-3.5 space-y-2.5 animate-pop"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-white font-semibold">
                Confirm Skip &amp; Reveal
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#f43f5e]/15 border border-[#fb7185]/35 text-[#fda4af]">
                Logs as Loss · 0 pts
              </span>
            </div>
            <p className="text-xs text-[#cbd5e1] leading-relaxed">
              Returning keeps your typing turn active with no penalty. Confirm below to reveal the readings and examples for 「{kanji.char}」.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.07]">
              <button
                type="button"
                data-testid="active-recall-idk-return"
                onClick={() => {
                  playSound('uiClick');
                  setConfirmGiveUp(false);
                  inputRef.current?.focus();
                }}
                className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/[0.09] hover:bg-white/[0.16] border border-white/20 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Typing</span>
                <span className="text-[10px] font-mono text-[#94a3b8]">Esc</span>
              </button>
              <button
                type="button"
                data-testid="active-recall-idk-confirm-btn"
                onClick={handleGiveUpConfirm}
                className="squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#ffe4e6] bg-[#e11d48]/25 hover:bg-[#e11d48]/40 border border-[#fb7185]/55 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Confirm Reveal (0 pts)</span>
              </button>
            </div>
          </div>
        )}

        {/* Disambiguation Chips for Homophones / Homographs (§K) */}
        {ambiguousChoices.length > 1 && (
          <div data-testid="forge-disambiguation" className="flex flex-wrap gap-2 pt-0.5">
            {ambiguousChoices.map((cand) => (
              <button
                key={cand.id}
                type="button"
                onClick={() => submitValue(cand.word)}
                className="px-2.5 py-1.5 rounded-[10px] bg-white/[0.06] hover:bg-[#f5d076]/20 border border-[#f5d076]/35 text-xs text-white cursor-pointer"
              >
                <span className="font-semibold" lang="ja">{cand.word}</span>{' '}
                <span className="text-[#d6c7a1]" lang="ja">({cand.reading})</span>{' '}
                <span className="text-[#9aa5ba]">{cand.meaning}</span>
              </button>
            ))}
          </div>
        )}

        {/* Inline Feedback (Error or Honest Typo Coaching) */}
        {errorMsg && (
          <p data-testid="forge-error" className="text-xs text-[#f28b82] leading-snug">
            {errorMsg}
          </p>
        )}
        {typoCoaching && (
          <p data-testid="forge-fuzzy-coaching" className="text-xs text-[#fbbf24] leading-snug">
            {typoCoaching}
          </p>
        )}

        {/* Logged Golden Entries (forge mode only) */}
        {!isActiveRecall && acceptedEntries.length > 0 && (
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
                <div className="text-right shrink-0 text-[10px] text-[#c7b589]">
                  {scriptTierLabel(entry.scriptTier)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
