import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  Flame,
  HelpCircle,
  Keyboard,
  Layers,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { ALL_KANJI } from '../../data/kanjiCatalog';
import { LEXICON_TOTAL_COUNT } from '../../data/lexiconIndex';
import { useColorMode } from '../../engine/colorMode';
import { playSound } from '../../engine/soundEngine';

type GuideTab = 'modes' | 'science' | 'progression';

interface AppGuideModalProps {
  onClose: () => void;
}

/**
 * Concise, interactive "?" Quick Guide explaining Kurogane's 4 modes,
 * FSRS/Bayesian learning engine, Specialized Rescue, Mastery Ranks, Auras & shortcuts.
 */
export const AppGuideModal: React.FC<AppGuideModalProps> = ({ onClose }) => {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const [tab, setTab] = useState<GuideTab>('modes');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playSound('modalClose');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const panelCls = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#08080c] border-white/[0.15] text-white';
  const cardCls = isLight
    ? 'bg-slate-50 border-slate-200/90'
    : 'bg-white/[0.03] border-white/[0.09]';
  const mutedCls = isLight ? 'text-slate-600' : 'text-[#a1a1aa]';
  const dividerCls = isLight ? 'border-slate-200' : 'border-white/[0.08]';

  return (
    <div
      data-testid="app-guide-modal"
      role="dialog"
      aria-modal="true"
      aria-label="How Kurogane Kanji Works"
      onClick={() => {
        playSound('modalClose');
        onClose();
      }}
      className={`fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 overflow-y-auto backdrop-blur-md ${
        isLight ? 'bg-slate-950/40' : 'bg-black/80'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-3xl max-h-[88vh] rounded-[12px] border flex flex-col overflow-hidden shadow-2xl animate-pop ${panelCls}`}
      >
        {/* Top Neon Accent Hairline */}
        <div
          className="pointer-events-none h-[2px] w-full shrink-0"
          style={{
            background: 'linear-gradient(90deg, transparent, #38bdf8, #a855f7, #f5d076, transparent)',
          }}
        />

        {/* Header */}
        <div className={`px-5 py-4 border-b ${dividerCls} flex flex-wrap items-center justify-between gap-3 shrink-0`}>
          <div className="flex items-center gap-2.5">
            <span
              className={`w-8 h-8 rounded-[8px] border inline-flex items-center justify-center shrink-0 ${
                isLight
                  ? 'bg-sky-50 border-sky-200 text-sky-600'
                  : 'bg-[#38bdf8]/15 border-[#38bdf8]/40 text-[#38bdf8]'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
            </span>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#38bdf8]">
                Kurogane Field Guide
              </div>
              <h2 className="font-[var(--font-display)] text-lg font-bold tracking-tight">
                How Kurogane Kanji Works
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Guide sections"
              className={`inline-flex items-center gap-1 p-1 rounded-[9px] border text-xs ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-black border-white/[0.10]'
              }`}
            >
              {(
                [
                  { id: 'modes', label: 'Training Modes' },
                  { id: 'science', label: 'Smart Engine' },
                  { id: 'progression', label: 'Ranks & Tips' },
                ] as const
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-keep-white={active && isLight ? 'true' : undefined}
                    onClick={() => setTab(t.id)}
                    className={`px-2.5 py-1.5 rounded-[6px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? isLight
                          ? 'bg-slate-900 text-white font-semibold'
                          : 'bg-white text-black font-semibold'
                        : isLight
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-[#a1a1aa] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                playSound('modalClose');
                onClose();
              }}
              aria-label="Close guide"
              className={`p-2 rounded-[8px] border cursor-pointer ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  : 'bg-white/[0.05] hover:bg-white/[0.12] border-white/[0.10] text-[#cfd6e3]'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs sm:text-sm">
          {tab === 'modes' && (
            <>
              <p className={`leading-relaxed ${mutedCls}`}>
                Kurogane trains <strong className={isLight ? 'text-slate-900' : 'text-white'}>{ALL_KANJI.length.toLocaleString()} Kanji</strong> across 6 balanced Official Jōyō Stages (356 each) + ★ Frontier (91) and a{' '}
                <strong className={isLight ? 'text-slate-900' : 'text-white'}>{LEXICON_TOTAL_COUNT.toLocaleString()}-word Lexicon</strong> through four connected stages of mastery:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`rounded-[10px] border p-4 space-y-1.5 ${cardCls}`}>
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Flame className="w-4 h-4 text-[#e05246] shrink-0" />
                    <span>Mode 1 · Kanji Forge</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Customizable meaning sessions (5–20 rounds, 6–16 choices, Guided / Adaptive / Hard). Flawless first guesses trigger the{' '}
                    <strong className="text-[#f5d076]">Golden Typing Bar</strong> so you actively type readings &amp; Japanese words to unlock the Lexicon.
                  </p>
                </div>

                <div className={`rounded-[10px] border p-4 space-y-1.5 ${cardCls}`}>
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Layers className="w-4 h-4 text-[#38bdf8] shrink-0" />
                    <span>Mode 2.0 · Living Context</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Read real visual-novel Japanese sentences across Kuroha, Hina &amp; Shiori&apos;s worlds and fill in the missing kanji. Summon character hints when stuck, and pass{' '}
                    <strong className="text-[#7dd3fc]">Type-Bar Promotion Trials</strong> to uncap higher Aura tiers.
                  </p>
                </div>

                <div className={`rounded-[10px] border p-4 space-y-1.5 ${cardCls}`}>
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Sparkles className="w-4 h-4 text-[#22d3ee] shrink-0" />
                    <span>Mode 2.5 · Reverse Match</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Flips the direction: given a standalone kanji, match it back to the real sentences you earned in Mode 2.0 to cement true bidirectional fluency and awaken{' '}
                    <strong className="text-[#22d3ee]">Resonance Echo</strong>.
                  </p>
                </div>

                <div className={`rounded-[10px] border p-4 space-y-1.5 ${cardCls}`}>
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Award className="w-4 h-4 text-[#f5d076] shrink-0" />
                    <span>Mode 3 · Kiwami Trial 「極」</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Unlocks once a kanji reaches ≥85% (3× right) in Mode 1 &amp; ≥80% across 2 sentences in Mode 2. Pass Reading Shifts, Stroke Craft &amp; Zero-Aid Synthesis to earn a permanent{' '}
                    <strong className="text-[#f5d076]">Kiwami Seal 「極」</strong>.
                  </p>
                </div>
              </div>

              <div className={`rounded-[10px] border p-4 flex items-start gap-3 ${cardCls}`}>
                <Zap className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-sm">Specialized Situational Rescue</div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Whenever 5+ kanji are flagged as struggling/failing in Mode 1 or Mode 2, a{' '}
                    <strong>Specialized Rescue</strong> banner appears on the hub. It pairs your weak kanji directly with real Mode 2 situations and repairs their memory stability in a timed sprint.
                  </p>
                </div>
              </div>
            </>
          )}

          {tab === 'science' && (
            <>
              <div className={`rounded-[10px] border p-4 flex items-start gap-3 ${cardCls}`}>
                <Brain className="w-4 h-4 text-[#38bdf8] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-sm">Built on Real Cognitive Science</div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Every session runs live psychometric models under the hood — no fake point inflation or guesswork.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`rounded-[10px] border p-3.5 space-y-1 ${cardCls}`}>
                  <div className="font-semibold text-xs text-[#38bdf8]">Pretesting &amp; Real Losses</div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    In Adaptive &amp; Hard modes, you must make at least 1 retrieval attempt before &ldquo;I Don&apos;t Know&rdquo; unlocks. Exhausting attempts or giving up logs a real 0-pt / 0-XP loss and schedules recovery.
                  </p>
                </div>

                <div className={`rounded-[10px] border p-3.5 space-y-1 ${cardCls}`}>
                  <div className="font-semibold text-xs text-[#34d399]">Beta–Binomial &amp; FSRS Memory</div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Each kanji tracks Bayesian recall probability, EWMA recent misses, and FSRS memory stability (in days) so the scheduler serves due or shaky kanji right before you forget them.
                  </p>
                </div>

                <div className={`rounded-[10px] border p-3.5 space-y-1 ${cardCls}`}>
                  <div className="font-semibold text-xs text-[#f5d076]">Hick–Hyman Speed Par &amp; Shannon XP</div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Target solve par times scale fairly with option count (6 vs 12 vs 16/18 tiles), while larger choice grids reward higher Shannon entropy XP multipliers.
                  </p>
                </div>

                <div className={`rounded-[10px] border p-3.5 space-y-1 ${cardCls}`}>
                  <div className="font-semibold text-xs text-[#c084fc]">True S–F Session Grading</div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Every Mode 1, Mode 2.0, Mode 2.5, and Specialized session ends with an honest S–F grade factoring accuracy, losses, speed par bonuses, and average misses per round.
                  </p>
                </div>
              </div>
            </>
          )}

          {tab === 'progression' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`rounded-[10px] border p-4 space-y-1.5 ${cardCls}`}>
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Trophy className="w-4 h-4 text-[#f5d076]" />
                    <span>12 Mastery Ranks &amp; Active Perks</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Climbing from Rank 01 to Rank 12 evolves your Cyberpunk Rank Crest and unlocks permanent{' '}
                    <strong>+4% → +50% Mastery XP Resonance</strong> plus mode-specific bonuses. Click the{' '}
                    <strong>Mastery Rank card</strong> anytime to inspect perks &amp; preview Level-Up FX.
                  </p>
                </div>

                <div className={`rounded-[10px] border p-4 space-y-1.5 ${cardCls}`}>
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Sparkles className="w-4 h-4 text-[#c084fc]" />
                    <span>17 Living Glyph Auras</span>
                  </div>
                  <p className={`text-xs leading-relaxed ${mutedCls}`}>
                    Individual kanji evolve visual auras (Starlight, Ascendant Flame, Glass, Black Hole, Tempered Gold, etc.) based on how you master them — and overlapping auras fuse into Apex Fusions.
                  </p>
                </div>
              </div>

              <div className={`rounded-[10px] border p-4 space-y-2.5 ${cardCls}`}>
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <BookOpen className="w-4 h-4 text-[#38bdf8]" />
                  <span>Quick Navigation &amp; Shortcuts</span>
                </div>
                <ul className={`text-xs space-y-1.5 leading-relaxed ${mutedCls}`}>
                  <li>
                    • <strong>Top Neon Banner:</strong> Displays your real learned Words &amp; Kanji — click anywhere on it to jump straight into the <strong>Codex &amp; 6,022 Lexicon</strong>.
                  </li>
                  <li>
                    • <strong>KUROGANE Pill (Top-Left):</strong> Quick popover for your <strong>Auras Showcase</strong> and full <strong>Codex</strong>.
                  </li>
                  <li>
                    • <strong>Top 4 Telemetry Cards:</strong> Every card is clickable — open Ranks, Kanji Stage coverage &amp; Struggle Radar, Lexicon &amp; Auras, or Kiwami readiness &amp; Session logs.
                  </li>
                  <li>
                    • <strong>Offline Auto-Save:</strong> Progress saves automatically in your browser; use <strong>Export / Import Save</strong> in the footer to move saves across devices.
                  </li>
                </ul>
                <div className={`pt-2 border-t ${dividerCls} flex flex-wrap items-center gap-2 text-[11px] font-mono ${mutedCls}`}>
                  <Keyboard className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>Keys:</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-white/15">1–0</kbd>
                  <span>Pick choice</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-white/15">Enter</kbd>
                  <span>Launch / Next</span>
                  <kbd className="px-1.5 py-0.5 rounded border border-white/15">Esc</kbd>
                  <span>Close modal</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer CTA */}
        <div className={`px-5 py-3.5 border-t ${dividerCls} flex items-center justify-between gap-3 shrink-0`}>
          <span className={`text-[11px] font-mono ${mutedCls}`}>
            Kurogane Kanji · 100% Offline Local Progress
          </span>
          <button
            type="button"
            data-sfx="custom"
            data-keep-white={isLight ? 'true' : undefined}
            onClick={() => {
              playSound('modalClose');
              onClose();
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
              isLight
                ? 'bg-slate-900 hover:bg-slate-800 text-white'
                : 'bg-white hover:bg-white/90 text-black'
            }`}
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
