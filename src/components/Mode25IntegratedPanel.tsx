import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Languages,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { resolveChibiMood, sanitizeRomajiDisplay } from '../data/betaMode2Mock';
import { evaluateKanjiAuras, detectAuraEvolution, AuraEvolutionEvent } from '../engine/auras';
import {
  buildMode25HistoryHint1,
  buildMode25Round,
  buildMode25SessionQueue,
  buildPersonalityWholeWordHint,
  computeKanjiUnderstanding,
  getEligibleMode25Memories,
  Mode25RoundPayload,
  Mode25SentenceOption,
} from '../engine/mode2SmartEngine';
import { applyMode25ReverseOutcome } from '../engine/storage';
import { PlayerSaveData } from '../types/kanji';
import { KanjiAuraFrame, LivingKanjiGlyph } from './KanjiAuraFrame';
import { ChibiOverrideBubble, KurohaChibiMascot } from './KurohaChibiMascot';

interface Mode25IntegratedPanelProps {
  save: PlayerSaveData;
  r2LiveKeys: Set<string>;
  onRecordMode25Outcome: (params: Parameters<typeof applyMode25ReverseOutcome>[1]) => void;
  onJumpToMode2: () => void;
  onReviewKanjiInMode2?: (targetChar: string) => void;
}

/**
 * Merged Mode 2.5 Reverse Match inside Mode 2:
 * - Strictly tailored to sentences the user has already solved with good accuracy in Mode 2.
 * - Active round is snapshotted in state so saving an outcome NEVER mutates or swaps the current
 *   kanji or sentence choices mid-round!
 * - Heroine stays hidden initially (hintStage === 0).
 * - Hint is ALWAYS available with 2 stages:
 *   1) Hint 1: Heroine owning the correct sentence bursts in with her 魔法少女 きらきら animation
 *      and comments on the player's history with that word (rare, frequent, struggled, fast, strong).
 *   2) Hint 2: Heroine switches to her Explaining stance and gives a whole-word clue in her personal slang.
 * - Clean solves evolve the Mode 2.5 Exclusive Resonance Echo aura directly in the live profile.
 */
export function Mode25IntegratedPanel({
  save,
  r2LiveKeys,
  onRecordMode25Outcome,
  onJumpToMode2,
  onReviewKanjiInMode2,
}: Mode25IntegratedPanelProps) {
  const earnedMemories = useMemo(() => getEligibleMode25Memories(save), [save]);
  const [activeRound, setActiveRound] = useState<Mode25RoundPayload | null>(() => {
    const initialQueue = buildMode25SessionQueue(getEligibleMode25Memories(save));
    const first = initialQueue[0];
    return first ? buildMode25Round(first, initialQueue, 1, r2LiveKeys) : null;
  });
  const upcomingQueueRef = useRef<string[]>(
    buildMode25SessionQueue(earnedMemories)
      .slice(1)
      .map((m) => m.wordKey)
  );
  const seedRef = useRef<number>(2);

  const [showRomaji, setShowRomaji] = useState(true);
  const [hintStage, setHintStage] = useState<0 | 1 | 2>(0);
  const [wrongOptionIds, setWrongOptionIds] = useState<string[]>([]);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [wrongPulseActive, setWrongPulseActive] = useState(false);
  const [chibiReactionNonce, setChibiReactionNonce] = useState(0);
  const wrongPulseTimerRef = useRef<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [justBrightened, setJustBrightened] = useState(false);
  const [evolutionBanner, setEvolutionBanner] = useState<AuraEvolutionEvent | null>(null);
  const roundStartedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    return () => {
      if (wrongPulseTimerRef.current !== null) {
        window.clearTimeout(wrongPulseTimerRef.current);
      }
    };
  }, []);

  // Initialize a round ONLY if none is active yet and earned sentences just became available
  useEffect(() => {
    if (!activeRound && earnedMemories.length > 0) {
      const queue = buildMode25SessionQueue(earnedMemories);
      const first = queue[0];
      if (first) {
        upcomingQueueRef.current = queue.slice(1).map((m) => m.wordKey);
        const nextSeed = seedRef.current++;
        setActiveRound(buildMode25Round(first, earnedMemories, nextSeed, r2LiveKeys));
        roundStartedAtRef.current = Date.now();
      }
    }
  }, [activeRound, earnedMemories, r2LiveKeys]);

  const activeMemory = activeRound?.targetMemory ?? null;
  const targetChar = activeMemory?.targetChar ?? '';
  const targetProgress = targetChar ? save.progress[targetChar] : undefined;
  const ownerCharacterId = activeMemory?.characterId ?? 'shiori';

  // Snapshot Hint 1 & Hint 2 cleanly against the frozen round's memory & card (hooks always run!)
  const hint1Data = useMemo(() => {
    if (!activeMemory) return null;
    return buildMode25HistoryHint1(activeMemory, targetProgress, ownerCharacterId);
  }, [activeMemory, targetProgress, ownerCharacterId]);

  const hint2Data = useMemo(() => {
    if (!activeRound) return null;
    return buildPersonalityWholeWordHint(activeRound.targetCard, ownerCharacterId);
  }, [activeRound, ownerCharacterId]);

  if (!activeMemory || !activeRound || !hint1Data || !hint2Data) {
    return (
      <div
        data-testid="mode25-empty-state"
        className="mt-5 squircle-panel p-8 sm:p-10 text-center space-y-4 border border-white/[0.10]"
      >
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#22d3ee]/15 border border-[#22d3ee]/35 text-[#22d3ee] mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>
        <div className="space-y-1.5 max-w-lg mx-auto">
          <div className="text-xs font-mono uppercase tracking-widest text-[#22d3ee]">
            Mode 2.5 · Smart Reverse Synthesis
          </div>
          <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white">
            Solve Sentences in Mode 2.0 to Unlock Mode 2.5
          </h2>
          <p className="text-sm text-[#9aa5ba] leading-relaxed">
            Mode 2.5 only pulls sentences you have guessed correctly with solid understanding in
            Mode 2.0. Solve your first sentence to start pairing standalone kanji back to their
            earned heroine scenes and awaken the{' '}
            <span className="text-[#22d3ee] font-medium">Resonance Echo</span> aura!
          </p>
        </div>
        <button
          type="button"
          data-testid="mode25-jump-to-mode2"
          onClick={onJumpToMode2}
          className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#f5d076] to-[#e5b64c] hover:brightness-105 cursor-pointer"
        >
          <span>Play Mode 2.0 Sentences</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const round = activeRound;
  const understanding = computeKanjiUnderstanding(targetProgress);

  const handleRequestHint = () => {
    setHintStage((prev) => (prev === 0 ? 1 : 2));
  };

  const handlePickOption = (opt: Mode25SentenceOption) => {
    if (solved || wrongOptionIds.includes(opt.id)) return;
    if (opt.isTarget) {
      const elapsedMs = Math.max(400, Date.now() - roundStartedAtRef.current);
      const beforeAura = evaluateKanjiAuras(targetProgress);
      const params = {
        targetChar,
        wordKey: activeMemory.wordKey,
        wrongAttempts: wrongOptionIds.length,
        hintsUsed: hintStage,
        elapsedMs,
      };
      const projected = applyMode25ReverseOutcome(save, params);
      const afterAura = evaluateKanjiAuras(projected.progress[targetChar]);
      const ev = detectAuraEvolution(beforeAura, afterAura);

      setSolved(true);
      setJustBrightened(true);
      setEvolutionBanner(ev);
      onRecordMode25Outcome(params);
      window.setTimeout(() => setJustBrightened(false), 950);
    } else {
      setWrongOptionIds((prev) => [...prev, opt.id]);
      setShakeId(opt.id);
      setWrongPulseActive(true);
      setChibiReactionNonce((n) => n + 1);
      if (wrongPulseTimerRef.current !== null) {
        window.clearTimeout(wrongPulseTimerRef.current);
      }
      wrongPulseTimerRef.current = window.setTimeout(() => {
        setWrongPulseActive(false);
        wrongPulseTimerRef.current = null;
      }, 1800);
      window.setTimeout(() => setShakeId(null), 320);
    }
  };

  const handleNextRound = () => {
    const byKey = new Map(earnedMemories.map((m) => [m.wordKey, m]));
    let nextMem = null;

    // Pop next valid memory from current cycle queue (avoiding immediate back-to-back repeats)
    while (upcomingQueueRef.current.length > 0 && !nextMem) {
      const key = upcomingQueueRef.current.shift()!;
      const found = byKey.get(key);
      if (found && (earnedMemories.length <= 1 || found.wordKey !== activeMemory.wordKey)) {
        nextMem = found;
      }
    }

    // If cycle completed, build a fresh full cycle excluding the word/kanji just played
    if (!nextMem && earnedMemories.length > 0) {
      const freshCycle = buildMode25SessionQueue(
        earnedMemories,
        activeMemory.wordKey,
        activeMemory.targetChar
      );
      nextMem = freshCycle[0] ?? null;
      upcomingQueueRef.current = freshCycle.slice(1).map((m) => m.wordKey);
    }

    const nextSeed = seedRef.current++;
    if (nextMem) {
      setActiveRound(buildMode25Round(nextMem, earnedMemories, nextSeed, r2LiveKeys));
    }
    if (wrongPulseTimerRef.current !== null) {
      window.clearTimeout(wrongPulseTimerRef.current);
      wrongPulseTimerRef.current = null;
    }
    setHintStage(0);
    setWrongOptionIds([]);
    setShakeId(null);
    setWrongPulseActive(false);
    setSolved(false);
    setJustBrightened(false);
    setEvolutionBanner(null);
    roundStartedAtRef.current = Date.now();
  };

  const liveMode25ChibiMood = resolveChibiMood({
    solved,
    wrongCount: wrongOptionIds.length,
    targetChar,
    sameKanjiStreak: null,
    showHint: hintStage > 0,
    hintMode: hintStage === 1 ? 'kirakira' : 'explain',
    wrongPulseActive,
  });

  // On solve or wrong-pulse, clear hint override so the heroine immediately displays her authentic reaction line
  const activeBubble: ChibiOverrideBubble | null =
    solved || wrongPulseActive
      ? null
      : hintStage === 1
        ? {
            jp: hint1Data.jpLine,
            en: hint1Data.enLine,
            tag: hint1Data.statPill,
          }
        : hintStage === 2
          ? {
              jp: hint2Data.jpIntro,
              en: hint2Data.clueEn,
              tag: `${hint2Data.slangTag} · Hint 2/2`,
            }
          : null;

  return (
    <div
      data-testid="mode25-integrated-panel"
      className="mt-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_235px] gap-5 items-start"
    >
      {/* Main Reverse Match Arena */}
      <div className="space-y-4 min-w-0">
        {/* Compact Mobile Chibi Banner when summoned in Mode 2.5 */}
        {hintStage > 0 && (
          <KurohaChibiMascot
            layout="mobile-banner"
            skin={ownerCharacterId}
            mood={liveMode25ChibiMood}
            isManualOverride={false}
            sameKanjiStreak={null}
            overrideBubble={activeBubble}
            reactionNonce={chibiReactionNonce}
            compactControls
            onSelectManualMood={() => {}}
            onResetAuto={() => {}}
          />
        )}

        {/* Top Monolith & Smart Understanding Card */}
        <div className="squircle-panel p-5 sm:p-6 border border-white/[0.11] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div className="text-xs text-[#c5cedf]">
              <span className="font-mono text-[#22d3ee] font-semibold">MODE 2.5 · REVERSE</span>
              <span aria-hidden="true" className="mx-2 text-white/25">
                ·
              </span>
              <span className="tabular-nums">
                {earnedMemories.length} earned sentence{earnedMemories.length > 1 ? 's' : ''} in
                your smart pool
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRomaji((v) => !v)}
                aria-pressed={showRomaji}
                className={`squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium border whitespace-nowrap cursor-pointer ${
                  showRomaji
                    ? 'bg-[#7e9bc8]/30 border-[#7e9bc8]/60 text-white'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/12 text-[#dce3f0]'
                }`}
              >
                <Languages className="w-3.5 h-3.5" />
                Romaji {showRomaji ? 'On' : 'Off'}
              </button>

              {!solved && (
                <button
                  type="button"
                  data-testid="mode25-hint-btn"
                  disabled={hintStage >= 2}
                  onClick={handleRequestHint}
                  className="squircle-btn inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold border bg-gradient-to-r from-[#f472b6]/20 to-[#f5d076]/20 hover:from-[#f472b6]/32 hover:to-[#f5d076]/32 border-[#f5d076]/55 text-[#fef3c7] disabled:opacity-45 whitespace-nowrap cursor-pointer disabled:cursor-default"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#f5d076]" />
                  {hintStage === 0
                    ? 'Hint 1/2 · Summon Heroine ✨'
                    : hintStage === 1
                      ? 'Hint 2/2 · Whole-Word Slang Clue'
                      : 'All 2 Hints Active'}
                </button>
              )}
            </div>
          </div>

          {/* Centerpiece Kanji Monolith */}
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <KanjiAuraFrame
              progress={targetProgress}
              size="lg"
              interactiveBadge
              className={`kanji-monolith w-36 h-36 sm:w-40 sm:h-40 shrink-0 flex items-center justify-center ${
                justBrightened ? 'kanji-brighten-burst' : ''
              }`}
            >
              <LivingKanjiGlyph
                char={targetChar}
                progress={targetProgress}
                justEvolved={justBrightened}
                className="font-[var(--font-kanji)] text-7xl leading-none select-none"
              />
            </KanjiAuraFrame>

            <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
              <div className="text-xs font-mono uppercase tracking-wider text-[#9bb0d4]">
                Match this Kanji back to its earned Mode 2 sentence
              </div>
              <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-white">
                Which sentence belongs with 「
                <span className="font-[var(--font-kanji)] text-[#f5d076]" lang="ja">
                  {targetChar}
                </span>
                」?
              </h3>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1 text-xs text-[#9aa5ba] font-mono tabular-nums">
                <span className="text-[#22d3ee]">
                  Understanding Lv.{understanding.level}/10 ({understanding.label})
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span>
                  {understanding.distinctWordsAcquainted} words acq /{' '}
                  {understanding.distinctWordsMastered} mastered
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span>{understanding.accuracyPct}% accuracy</span>
              </div>

              {evolutionBanner && (
                <div
                  data-testid="mode25-evolution-banner"
                  className="mt-2 rounded-[12px] px-3 py-2 bg-[#111928] border text-xs flex items-center gap-2 animate-pop"
                  style={{ borderColor: `${evolutionBanner.accentHex}70` }}
                >
                  <span style={{ color: evolutionBanner.accentHex }} className="text-sm">
                    {evolutionBanner.symbol}
                  </span>
                  <div className="min-w-0">
                    <span className="font-semibold text-white">{evolutionBanner.headline}</span>
                    <span className="text-[#9aa5ba] ml-2">{evolutionBanner.detail}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4 Candidate Sentences */}
        <div
          className="grid grid-cols-1 gap-2.5"
          role="group"
          aria-label="Mode 2.5 candidate sentences"
        >
          {round.options.map((opt, idx) => {
            const isWrong = wrongOptionIds.includes(opt.id);
            const isSolvedTarget = solved && opt.isTarget;
            const isShaking = shakeId === opt.id;
            const v = opt.card.variants.casual;
            const maskedTokens = v.tokens;

            let cardCls =
              'bg-[#131824] hover:bg-[#1a2132] border-white/[0.09] hover:border-white/25';
            if (isSolvedTarget) {
              cardCls = 'bg-[#122622] border-[#68e6b0]/70 shadow-[0_0_24px_-8px_rgba(104,230,176,0.4)]';
            } else if (isWrong) {
              cardCls = 'bg-[#261419] border-[#f06464]/45 opacity-50';
            } else if (solved) {
              cardCls = 'bg-[#0e121a] border-white/[0.05] opacity-45';
            }

            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`mode25-option-${idx}`}
                data-is-target={opt.isTarget ? 'true' : 'false'}
                disabled={solved || isWrong}
                onClick={() => handlePickOption(opt)}
                className={`squircle-btn w-full text-left p-4 border transition-all cursor-pointer disabled:cursor-default ${cardCls} ${
                  isShaking ? 'animate-shake' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div
                      className="flex flex-wrap items-start gap-x-0.5 gap-y-1 text-lg sm:text-xl font-[var(--font-jp)] text-white leading-snug"
                      lang="ja"
                    >
                      {maskedTokens.map((tok, tIdx) => {
                        const cleanRomaji = sanitizeRomajiDisplay(tok.romaji);
                        if (tok.isPunct) {
                          return (
                            <span key={tIdx} className="inline-flex flex-col items-center py-0.5 text-white/80">
                              <span>{tok.kanjiForm}</span>
                              {showRomaji && (
                                <span
                                  aria-hidden="true"
                                  className="text-[10px] font-mono leading-none mt-0.5 select-none opacity-0"
                                >
                                  &nbsp;
                                </span>
                              )}
                            </span>
                          );
                        }
                        if (tok.isBlank) {
                          return (
                            <span
                              key={tIdx}
                              className={`inline-flex flex-col items-center mx-1 px-2 py-0.5 rounded-[8px] border font-[var(--font-kanji)] ${
                                isSolvedTarget
                                  ? 'bg-[#2ec486]/25 border-[#68e6b0]/70 text-[#a7f3d0]'
                                  : 'bg-[#0b0e15] border-[#f5d076]/50 text-[#f5d076]'
                              }`}
                            >
                              <span>{isSolvedTarget ? opt.targetChar : '　'}</span>
                              {showRomaji && (
                                <span className="text-[10px] font-mono text-[#f5d076]/80 leading-none mt-0.5">
                                  {solved ? cleanRomaji : '···'}
                                </span>
                              )}
                            </span>
                          );
                        }
                        return (
                          <span key={tIdx} className="inline-flex flex-col items-center py-0.5">
                            <span>{tok.kanjiForm}</span>
                            {showRomaji && (
                              <span className="text-[10px] font-mono text-[#8fa2c2] leading-none mt-0.5">
                                {cleanRomaji || '\u00A0'}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>

                    {solved && (
                      <div className="text-xs text-[#c5cedf] pt-1">
                        <span style={{ color: opt.characterAccent }} className="font-semibold">
                          {opt.characterName}
                        </span>
                        <span className="text-white/30 mx-1.5">·</span>
                        <span className="text-[#f5d076] font-[var(--font-jp)]" lang="ja">
                          {opt.word} ({opt.reading})
                        </span>
                        <span className="text-white/30 mx-1.5">—</span>
                        <span>{v.english}</span>
                      </div>
                    )}
                  </div>

                  <span className="font-mono text-xs text-[#7c869b] shrink-0 pt-1">
                    {isSolvedTarget ? (
                      <CheckCircle2 className="w-5 h-5 text-[#68e6b0]" />
                    ) : isWrong ? (
                      <span className="text-[#f06464]">Miss</span>
                    ) : (
                      `0${idx + 1}`
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Post-Solve Action Bar */}
        {solved && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 animate-fade-up">
            <div data-testid="mode25-solved-summary" className="text-xs text-[#9bf0c9]">
              {wrongOptionIds.length === 0 && hintStage === 0 ? (
                <>
                  Paired 「{targetChar}」 cleanly into{' '}
                  <strong className="text-white font-[var(--font-jp)]" lang="ja">
                    {activeMemory.word}
                  </strong>{' '}
                  ({activeMemory.meaning})!
                </>
              ) : wrongOptionIds.length > 0 && hintStage > 0 ? (
                <>
                  Paired 「{targetChar}」 into{' '}
                  <strong className="text-white font-[var(--font-jp)]" lang="ja">
                    {activeMemory.word}
                  </strong>{' '}
                  ({activeMemory.meaning}) after retry &amp; hints.
                </>
              ) : hintStage > 0 ? (
                <>
                  Paired 「{targetChar}」 into{' '}
                  <strong className="text-white font-[var(--font-jp)]" lang="ja">
                    {activeMemory.word}
                  </strong>{' '}
                  ({activeMemory.meaning}) (with hints).
                </>
              ) : (
                <>
                  Paired 「{targetChar}」 into{' '}
                  <strong className="text-white font-[var(--font-jp)]" lang="ja">
                    {activeMemory.word}
                  </strong>{' '}
                  ({activeMemory.meaning}) after retry.
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {wrongOptionIds.length > 0 && onReviewKanjiInMode2 && (
                <button
                  type="button"
                  data-testid="mode25-review-in-mode2-btn"
                  onClick={() => onReviewKanjiInMode2(targetChar)}
                  className="squircle-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#fef3c7] bg-[#f5d076]/14 hover:bg-[#f5d076]/24 border border-[#f5d076]/40 cursor-pointer"
                >
                  <span>Review 「{targetChar}」 in Mode 2.0</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleNextRound}
                data-testid="mode25-next-btn"
                className="squircle-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0e1017] bg-gradient-to-r from-[#22d3ee] to-[#68e6b0] hover:brightness-105 cursor-pointer"
              >
                <span>Next Reverse Match</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Heroine Hidden Until Hint Requested -> きらきら Entrance on Hint 1, Explain on Hint 2 */}
      <div className="hidden lg:flex flex-col items-center">
        {hintStage === 0 ? (
          <div
            data-testid="mode25-chibi-hidden"
            className="w-full max-w-[220px] rounded-[20px] border border-dashed border-white/[0.12] bg-[#0e121c]/70 p-5 text-center space-y-3 lg:sticky lg:top-20"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#f5d076]/75">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-white">Heroine Standing By</div>
              <p className="text-[11px] text-[#8994a9] leading-relaxed">
                No heroine is shown right away in Mode 2.5. Tap{' '}
                <strong className="text-[#f5d076]">Hint 1/2</strong> anytime to summon the heroine
                behind the right sentence!
              </p>
            </div>
            {!solved && (
              <button
                type="button"
                onClick={handleRequestHint}
                className="squircle-btn w-full py-2 px-3 text-xs font-semibold text-[#fef3c7] bg-[#f472b6]/18 hover:bg-[#f472b6]/30 border border-[#f472b6]/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#f5d076]" />
                Summon Hint ✨
              </button>
            )}
            {solved && (
              <button
                type="button"
                onClick={() => setHintStage(1)}
                className="squircle-btn w-full py-1.5 px-3 text-xs text-[#9bb0d4] hover:text-white bg-white/[0.04] border border-white/10 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                See Heroine Telemetry
              </button>
            )}
          </div>
        ) : (
          <div data-testid="mode25-chibi-summoned" className="w-full flex flex-col items-center">
            <KurohaChibiMascot
              skin={ownerCharacterId}
              mood={liveMode25ChibiMood}
              isManualOverride={false}
              sameKanjiStreak={null}
              overrideBubble={activeBubble}
              reactionNonce={chibiReactionNonce}
              compactControls
              onSelectManualMood={() => {}}
              onResetAuto={() => {}}
            />
            {hintStage === 1 && !solved && (
              <button
                type="button"
                data-testid="mode25-hint2-btn"
                onClick={() => setHintStage(2)}
                className="mt-3 squircle-btn px-3.5 py-1.5 text-xs font-semibold text-[#fef3c7] bg-[#f5d076]/18 hover:bg-[#f5d076]/30 border border-[#f5d076]/45 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#f5d076]" />
                Ask Hint 2/2 · Slang Clue
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
