import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Keyboard, ShieldAlert, X } from 'lucide-react';
import { getUnifiedKanjiSummary } from '../data/expansionKanji';
import { getKanjiByChar } from '../data/kanjiCatalog';
import { evaluateKanjiAuras } from '../engine/auras';
import {
  computeMode2PromotionStatus,
  Mode2PromotionValidationResult,
  validateMode2PromotionSubmission,
} from '../engine/mode2AdaptiveEngine';
import { PlayerSaveData } from '../types/kanji';
import { romajiToHiragana } from '../utils/japanese';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';
import { playSound } from '../engine/soundEngine';

interface Mode2PromotionGateModalProps {
  targetChar: string;
  save: PlayerSaveData;
  onComplete: (params: {
    targetChar: string;
    passed: boolean;
    typedReading?: string;
    typedWord?: string;
  }) => void;
  onClose: () => void;
}

export function Mode2PromotionGateModal({
  targetChar,
  save,
  onComplete,
  onClose,
}: Mode2PromotionGateModalProps) {
  const [readingInput, setReadingInput] = useState('');
  const [wordInput, setWordInput] = useState('');
  const [result, setResult] = useState<Mode2PromotionValidationResult | null>(null);

  const progress = save.progress[targetChar];
  const promo = useMemo(() => computeMode2PromotionStatus(progress), [progress]);
  const auraProfile = useMemo(() => evaluateKanjiAuras(progress), [progress]);
  const catalogEntry = useMemo(() => getKanjiByChar(targetChar), [targetChar]);
  const unified = useMemo(() => getUnifiedKanjiSummary(targetChar), [targetChar]);

  const practicedWords = useMemo(() => {
    const out: Array<{ word: string; reading: string; meaning: string }> = [];
    const seen = new Set<string>();
    for (const mem of Object.values(save.mode2WordMemory ?? {})) {
      if (mem.targetChar === targetChar && !seen.has(mem.word)) {
        seen.add(mem.word);
        out.push({ word: mem.word, reading: mem.reading, meaning: mem.meaning });
      }
    }
    return out;
  }, [save.mode2WordMemory, targetChar]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    playSound('promotionTrialStart');
  }, [targetChar]);

  const readingPreview = useMemo(() => {
    const t = readingInput.trim();
    if (!t) return '';
    return /[a-zA-Z]/.test(t) ? romajiToHiragana(t.toLowerCase()) : t;
  }, [readingInput]);

  const wordPreview = useMemo(() => {
    const t = wordInput.trim();
    if (!t) return '';
    return /[a-zA-Z]/.test(t) ? romajiToHiragana(t.toLowerCase()) : t;
  }, [wordInput]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (result?.passed) return;

    const validation = validateMode2PromotionSubmission({
      targetChar,
      readingInput,
      wordInput,
      practicedWords,
    });
    setResult(validation);
    playSound(validation.passed ? 'promotionTrialPass' : 'wrong');
    onComplete({
      targetChar,
      passed: validation.passed,
      typedReading: validation.passed ? validation.normalizedReadingInput : undefined,
      typedWord: validation.passed ? validation.normalizedWordInput : undefined,
    });
  };

  const meaningText = catalogEntry?.meaning ?? unified?.meaning ?? 'context kanji';
  const nextStageLabel = promo.nextStage ? `Stage ${promo.nextStage}` : 'Apex Stage V';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Mode 2 Promotion Trial for ${targetChar}`}
      data-testid="mode2-promotion-gate-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-[20px] bg-[#10141f] border border-white/[0.12] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#0d1018] border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs text-[#f5d076] font-medium">
              Mode 2.0 Type-Bar Promotion Trial · Zero Hints
            </div>
            <h2 className="font-[var(--font-display)] text-lg font-semibold text-white truncate">
              Unlock {nextStageLabel} & Gated Aura Tier
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close promotion trial"
            className="p-2 rounded-[10px] text-[#9aa5ba] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Kanji Anchor Row */}
          <div className="flex flex-col sm:flex-row items-center gap-5 pb-5 border-b border-white/[0.08]">
            <KanjiAuraFrame profile={auraProfile} size="md">
              <div className="w-24 h-24 rounded-[16px] bg-[#151a28] flex items-center justify-center">
                <LivingKanjiGlyph
                  char={targetChar}
                  profile={auraProfile}
                  className="text-5xl font-semibold text-white"
                />
              </div>
            </KanjiAuraFrame>

            <div className="flex-1 space-y-1.5 text-center sm:text-left">
              <div className="text-xs text-[#9aa5ba] tabular-nums">
                Current Stage {promo.currentStage} · {promo.stageXp}/{promo.stageXpCap} XP (Capped) ·{' '}
                {promo.cleanReps} clean reps
              </div>
              <div className="text-base font-semibold text-white">
                Core Meaning: <span className="text-[#f5d076]">{meaningText}</span>
              </div>
              <p className="text-xs text-[#a5b0c7] leading-relaxed">
                Demonstrate active recall from memory without hints to lift the XP cap and unlock
                higher Mode 2 Aura evolutions.
              </p>
            </div>
          </div>

          {/* Practiced Word Clues (Meanings Only — never spoils readings!) */}
          {practicedWords.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#c5cedf]">
                Practiced Mode 2 Vocabulary Meanings (type any matching word below):
              </div>
              <div className="text-xs text-[#9aa5ba] leading-relaxed">
                {practicedWords
                  .slice(0, 5)
                  .map((w) => w.meaning)
                  .join(' · ')}
              </div>
            </div>
          )}

          {/* Type-Bar Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="promo-reading-input"
                className="flex items-center justify-between text-xs font-medium text-[#dce3f0]"
              >
                <span>1. Type a reading for 「{targetChar}」 (Romaji or Hiragana)</span>
                {readingPreview && (
                  <span className="font-[var(--font-jp)] text-[#f5d076]" lang="ja">
                    → {readingPreview}
                  </span>
                )}
              </label>
              <input
                id="promo-reading-input"
                data-testid="promo-reading-input"
                type="text"
                autoFocus
                disabled={Boolean(result?.passed)}
                value={readingInput}
                onChange={(e) => {
                  playSound('typingKey');
                  setReadingInput(e.target.value);
                }}
                placeholder="e.g. yoru / ya / ひかり"
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#0c1019] border border-white/[0.14] focus:border-[#f5d076]/70 focus:outline-none text-sm text-white placeholder:text-[#657089]"
              />
            </div>

            {practicedWords.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="promo-word-input"
                  className="flex items-center justify-between text-xs font-medium text-[#dce3f0]"
                >
                  <span>2. Type one practiced Mode 2 word (Romaji, Kana, or Kanji)</span>
                  {wordPreview && (
                    <span className="font-[var(--font-jp)] text-[#7dd3fc]" lang="ja">
                      → {wordPreview}
                    </span>
                  )}
                </label>
                <input
                  id="promo-word-input"
                  data-testid="promo-word-input"
                  type="text"
                  disabled={Boolean(result?.passed)}
                  value={wordInput}
                  onChange={(e) => {
                    playSound('typingKey');
                    setWordInput(e.target.value);
                  }}
                  placeholder="Type a word you solved in Mode 2"
                  className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#0c1019] border border-white/[0.14] focus:border-[#7dd3fc]/70 focus:outline-none text-sm text-white placeholder:text-[#657089]"
                />
              </div>
            )}

            {/* Validation Feedback */}
            {result && (
              <div
                data-testid="promo-validation-feedback"
                className={`p-3.5 rounded-[12px] border text-xs leading-relaxed flex items-start gap-2.5 ${
                  result.passed
                    ? 'bg-[#2ec486]/12 border-[#2ec486]/45 text-[#b6f5d8]'
                    : 'bg-[#fb7185]/12 border-[#fb7185]/40 text-[#fecdd3]'
                }`}
              >
                {result.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[#fb7185] shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="font-semibold">
                    {result.passed ? 'Promotion Trial Passed (+25 XP Burst)' : 'Not Quite Yet'}
                  </div>
                  <p>{result.feedback}</p>
                  {!result.passed && result.expectedReadings.length > 0 && (
                    <p className="text-[#e2e8f0] font-[var(--font-jp)]" lang="ja">
                      Reference readings: {result.expectedReadings.slice(0, 4).join('・')}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-[10px] text-xs font-medium text-[#c5cedf] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] cursor-pointer whitespace-nowrap"
              >
                {result?.passed ? 'Done' : 'Cancel'}
              </button>
              {!result?.passed && (
                <button
                  type="submit"
                  data-testid="promo-submit-btn"
                  disabled={!readingInput.trim() || (practicedWords.length > 0 && !wordInput.trim())}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-semibold text-[#0d1018] bg-[#f5d076] hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Verify Recall</span>
                </button>
              )}
              {result?.passed && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-semibold text-[#0d1018] bg-[#34d399] hover:brightness-105 cursor-pointer whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Continue Learning</span>
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
