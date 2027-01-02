import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Keyboard,
  Layers,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { KanaTierKey } from '../data/kanaCurriculum';
import {
  buildKanaHintContent,
  buildMode1KanaQueue,
  classifyKanaRoundReward,
  DEFAULT_MODE1_KANA_CONFIG,
  getEligibleKanaSentences,
  gradeMode1KanaTypedInput,
  summarizeKanaScriptMastery,
  type Mode1KanaQuestion,
  type Mode1KanaSessionConfig,
} from '../engine/mode1KanaEngine';
import { playSound } from '../engine/soundEngine';
import {
  createSessionLumenBank,
  earnSessionLumen,
  spendSessionLumen,
  UNIVERSAL_LUMEN_SCHEDULES,
  type SessionLumenBank,
  type UniversalLumenHintSpec,
} from '../engine/universalLumenEngine';
import type { KanaProgressStateV1, KanaScriptKind } from '../types/kanji';
import { isJapaneseSpeechSupported, speakJapanese } from '../utils/japaneseSpeech';
import {
  PracticeEndReport,
  type PracticeEndReportItem,
} from './ui/PracticeSessionShell';
import { UniversalLumenShopBar } from './ui/UniversalLumenShopBar';

export interface Mode1KanaPanelProps {
  script: KanaScriptKind;
  kanaProgress?: KanaProgressStateV1 | null;
  onRecordKanaOutcome: (params: {
    script: KanaScriptKind;
    symbol?: string;
    isSentence?: boolean;
    sentenceId?: string;
    supportedPreview?: boolean;
    correct: boolean;
    clean: boolean;
    wasTyped?: boolean;
    confusedWithSymbol?: string;
    sessionComplete?: boolean;
    attemptId?: string;
  }) => void;
  onExitToHub: () => void;
}

const KANA_TIER_LABELS: Array<{ id: 'all' | KanaTierKey; label: string; sub: string; kataOnly?: boolean }> = [
  { id: 'basic', label: 'Basic Gojuon', sub: '46 core characters' },
  { id: 'voiced', label: 'Voiced & P-Row', sub: '25 dakuten / handakuten' },
  { id: 'yoon', label: 'Combinations', sub: '33 yoon glides (kya/sha...)' },
  { id: 'extended', label: 'Loanwords & ー', sub: '14 extended katakana', kataOnly: true },
  { id: 'all', label: 'Full Adaptive Mix', sub: 'All script groups' },
];

/**
 * Hiragana & Katakana Learning Track INSIDE Mode 1 (Point 07).
 * Mirrors Mode 1's hierarchy, visual polish, adaptive MCQ -> round-first Typing Bar,
 * optional level-appropriate sentence-making (tiles OR typing), Universal Lumen hints
 * (with Point 01 supernova bursts), and independent Kana mastery persistence.
 */
export function Mode1KanaPanel({
  script,
  kanaProgress,
  onRecordKanaOutcome,
  onExitToHub,
}: Mode1KanaPanelProps) {
  const [config, setConfig] = useState<Mode1KanaSessionConfig>(() => ({
    ...DEFAULT_MODE1_KANA_CONFIG,
    script,
  }));

  // Keep config.script synced with Mode 1's top Script Selector
  const effectiveConfig: Mode1KanaSessionConfig = useMemo(
    () => ({
      ...config,
      script,
      tierFilter: script === 'hiragana' && config.tierFilter === 'extended' ? 'basic' : config.tierFilter,
    }),
    [config, script]
  );

  const [phase, setPhase] = useState<'setup' | 'playing' | 'report'>('setup');
  const [sessionId, setSessionId] = useState<string>(() => `kana_${Date.now()}`);
  const [lumenBank, setLumenBank] = useState<SessionLumenBank>(() =>
    createSessionLumenBank({ modeId: 'mode1_kana', roundCount: DEFAULT_MODE1_KANA_CONFIG.roundCount })
  );
  const [queue, setQueue] = useState<Mode1KanaQuestion[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionEarned, setSessionEarned] = useState(0);
  const [sessionSpent, setSessionSpent] = useState(0);
  const [deltaBanner, setDeltaBanner] = useState<{ delta: number; label: string; key: number } | null>(null);
  const [reportItems, setReportItems] = useState<PracticeEndReportItem[]>([]);

  // Per-round interactive state
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [eliminatedChoices, setEliminatedChoices] = useState<string[]>([]);
  const [usedHintIds, setUsedHintIds] = useState<Set<string>>(new Set());
  const [revealedHints, setRevealedHints] = useState<Array<{ title: string; text: string }>>([]);
  const [typedInput, setTypedInput] = useState('');
  const [selectedTiles, setSelectedTiles] = useState<string[]>([]);
  const [sentenceUseTyping, setSentenceUseTyping] = useState(false);
  const [resolved, setResolved] = useState<{
    correct: boolean;
    clean: boolean;
    feedbackEn: string;
    pointsEarned: number;
  } | null>(null);
  const sessionSolvedSentenceIdsRef = useRef<Set<string>>(new Set());

  // Cleanly reset active Kana session & transient badges when switching Hiragana <-> Katakana
  useEffect(() => {
    setPhase('setup');
    setQueue([]);
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setSessionEarned(0);
    setSessionSpent(0);
    setDeltaBanner(null);
    setReportItems([]);
    setWrongPicks([]);
    setEliminatedChoices([]);
    setUsedHintIds(new Set());
    setRevealedHints([]);
    setTypedInput('');
    setSelectedTiles([]);
    setSentenceUseTyping(false);
    setResolved(null);
  }, [script]);

  const mastery = useMemo(
    () => summarizeKanaScriptMastery(script, kanaProgress),
    [script, kanaProgress]
  );
  const eligibleSentenceCount = useMemo(
    () => getEligibleKanaSentences(script, kanaProgress, effectiveConfig.tierFilter).length,
    [script, kanaProgress, effectiveConfig.tierFilter]
  );

  const scriptTitle = script === 'katakana' ? 'Katakana Forge' : 'Hiragana Forge';
  const scriptJp = script === 'katakana' ? 'カタカナ鍛錬' : 'ひらがな鍛錬';
  const accentHex = script === 'katakana' ? '#f472b6' : '#38bdf8';

  const resetRoundState = () => {
    setWrongPicks([]);
    setEliminatedChoices([]);
    setUsedHintIds(new Set());
    setRevealedHints([]);
    setTypedInput('');
    setSelectedTiles([]);
    setSentenceUseTyping(false);
    setResolved(null);
  };

  const kanaTierDifficulty = useMemo(() => {
    switch (effectiveConfig.tierFilter) {
      case 'basic':
        return 'beginner';
      case 'voiced':
        return 'standard';
      case 'yoon':
        return 'intermediate';
      case 'extended':
        return 'advanced';
      default:
        return 'adaptive';
    }
  }, [effectiveConfig.tierFilter]);

  const computeKanaUnfamiliarRatio = (items: Mode1KanaQuestion[]): number => {
    if (items.length === 0) return mastery.total > 0 ? 1 - mastery.solid / mastery.total : 1;
    const bucket = kanaProgress?.[script] ?? {};
    const solvedSet = new Set(kanaProgress?.solvedSentenceIds ?? []);
    let unfamiliar = 0;
    for (const q of items) {
      if (q.kind === 'sentence_make' && q.sentence) {
        if (!solvedSet.has(q.sentence.id)) unfamiliar += 1;
      } else if (q.entry) {
        const p = bucket[q.entry.symbol];
        if (!p || p.cleanCount < 2 || p.wrongCount > p.cleanCount) unfamiliar += 1;
      }
    }
    return unfamiliar / items.length;
  };

  const previewLumenBank = useMemo(() => {
    const unfamRatio = mastery.total > 0 ? Math.max(0, Math.min(1, 1 - mastery.solid / mastery.total)) : 1;
    return createSessionLumenBank({
      modeId: 'mode1_kana',
      roundCount: effectiveConfig.roundCount,
      difficulty: kanaTierDifficulty,
      unfamiliarRatio: unfamRatio,
    });
  }, [effectiveConfig.roundCount, kanaTierDifficulty, mastery.solid, mastery.total]);

  const launchSession = () => {
    playSound('stageSelect');
    const built = buildMode1KanaQueue(effectiveConfig, kanaProgress);
    const newSessionId = `kana_${script}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    sessionSolvedSentenceIdsRef.current = new Set();
    setSessionId(newSessionId);
    setLumenBank(
      createSessionLumenBank({
        modeId: 'mode1_kana',
        roundCount: built.length,
        difficulty: kanaTierDifficulty,
        unfamiliarRatio: computeKanaUnfamiliarRatio(built),
      })
    );
    setQueue(built);
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setSessionEarned(0);
    setSessionSpent(0);
    setDeltaBanner(null);
    setReportItems([]);
    resetRoundState();
    setPhase('playing');
  };

  const currentQ = queue[roundIdx] ?? null;

  const finalizeRound = (params: {
    correct: boolean;
    wasTyped: boolean;
    feedbackEn: string;
    confusedWithSymbol?: string;
  }) => {
    if (!currentQ || resolved) return;
    const nowTs = Date.now();
    const attemptId = `${sessionId}:r${roundIdx}:${currentQ.id}`;
    const rewardCls = classifyKanaRoundReward({
      question: currentQ,
      kanaProgress,
      sessionSolvedSentenceIds: sessionSolvedSentenceIdsRef.current,
      correct: params.correct,
      wrongPickCount: wrongPicks.length,
      usedHintCount: usedHintIds.size,
      nowMs: nowTs,
    });
    const { isSupportedPreview, isPracticeRepeat, isClean, points: pts, reportOutcome, suffixNoteEn } =
      rewardCls;
    if (isClean && currentQ.kind === 'sentence_make' && currentQ.sentence?.id) {
      sessionSolvedSentenceIdsRef.current.add(currentQ.sentence.id);
    }
    const nextStreak =
      params.correct && !isSupportedPreview && !isPracticeRepeat
        ? streak + 1
        : params.correct
          ? streak
          : 0;

    setScore((s) => s + pts);
    setStreak(nextStreak);
    setResolved({
      correct: params.correct,
      clean: isClean,
      feedbackEn: suffixNoteEn ? `${params.feedbackEn} (${suffixNoteEn})` : params.feedbackEn,
      pointsEarned: pts,
    });

    playSound(params.correct ? 'correct' : 'wrong');
    if (isJapaneseSpeechSupported() && currentQ.audioText) {
      speakJapanese(currentQ.audioText, { speechKind: 'isolated_vocab' });
    }

    // Calibrated Session-Local Lumen earnings for genuine clean Kana rounds (never on repeats/previews)
    const sched = UNIVERSAL_LUMEN_SCHEDULES.mode1_kana;
    if (isClean) {
      const bonus = nextStreak > 0 && nextStreak % sched.streakBonusEvery === 0 ? sched.streakBonusAmount : 0;
      const earnAmt = sched.cleanReward + bonus;
      const res = earnSessionLumen(lumenBank, {
        amount: earnAmt,
        txId: `kana_earn_${attemptId}`,
      });
      setLumenBank(res.bank);
      if (res.delta > 0) {
        setSessionEarned((e) => e + res.delta);
        setDeltaBanner({ delta: res.delta, label: bonus > 0 ? 'Streak' : 'Clean', key: nowTs });
      }
    }

    onRecordKanaOutcome({
      script,
      symbol: currentQ.entry?.symbol,
      isSentence: currentQ.kind === 'sentence_make',
      sentenceId: currentQ.sentence?.id,
      supportedPreview: isSupportedPreview,
      correct: params.correct,
      clean: isClean,
      wasTyped: params.wasTyped,
      confusedWithSymbol: params.confusedWithSymbol,
      attemptId,
    });

    setReportItems((prev) => [
      ...prev,
      {
        id: `${attemptId}_${prev.length}`,
        promptJp: currentQ.kind === 'sentence_make' ? currentQ.sentence!.promptEn : currentQ.promptPrimary,
        answerJp: currentQ.correctAnswer,
        english:
          currentQ.kind === 'sentence_make'
            ? currentQ.sentence!.grammarNoteEn
            : currentQ.entry
              ? `${currentQ.entry.romaji} · ${currentQ.entry.exampleWord.jp} (${currentQ.entry.exampleWord.en})`
              : '',
        ...(suffixNoteEn ? { note: suffixNoteEn } : {}),
        outcome: reportOutcome,
      },
    ]);
  };

  const handleMcqPick = (choice: string) => {
    if (!currentQ || resolved || wrongPicks.includes(choice) || eliminatedChoices.includes(choice)) return;
    if (choice === currentQ.correctAnswer) {
      const ex = currentQ.entry?.exampleWord;
      finalizeRound({
        correct: true,
        wasTyped: false,
        feedbackEn: ex
          ? `Exact match! ${currentQ.entry!.symbol} (${currentQ.entry!.romaji}) as in ${ex.jp} (${ex.en}).`
          : 'Exact match!',
      });
      return;
    }

    const nextWrong = [...wrongPicks, choice];
    setWrongPicks(nextWrong);
    playSound('wrong');
    if (nextWrong.length >= 2) {
      finalizeRound({
        correct: false,
        wasTyped: false,
        confusedWithSymbol: currentQ.kind === 'sound_to_kana' ? choice : undefined,
        feedbackEn: currentQ.entry
          ? `${currentQ.entry.symbol} reads "${currentQ.entry.romaji}". ${currentQ.entry.mnemonic}`
          : `Answer: ${currentQ.correctAnswer}`,
      });
    }
  };

  const handleSubmitTyping = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentQ || resolved) return;
    const candidate =
      currentQ.kind === 'sentence_make' && !sentenceUseTyping
        ? selectedTiles.join('')
        : typedInput;
    const graded = gradeMode1KanaTypedInput(currentQ, candidate);
    finalizeRound({
      correct: graded.correct,
      wasTyped: currentQ.kind === 'active_typing' || sentenceUseTyping,
      feedbackEn: graded.feedbackEn,
    });
  };

  const handlePurchaseKanaHint = (hint: UniversalLumenHintSpec): boolean => {
    if (!currentQ || resolved || usedHintIds.has(hint.id)) return false;
    const txId = `${sessionId}:r${roundIdx}:hint:${hint.id}`;
    const spent = spendSessionLumen(lumenBank, { amount: hint.cost, txId });
    if (!spent.ok) return false;
    setLumenBank(spent.bank);
    setSessionSpent((s) => s + hint.cost);
    setDeltaBanner({ delta: -hint.cost, label: hint.shortLabel, key: Date.now() });
    const nextUsed = new Set(usedHintIds);
    nextUsed.add(hint.id);
    setUsedHintIds(nextUsed);

    const content = buildKanaHintContent(hint.id, currentQ);
    setRevealedHints((prev) => [...prev, { title: content.title, text: content.text }]);
    if (content.eliminatedChoices && content.eliminatedChoices.length > 0) {
      setEliminatedChoices((prev) => Array.from(new Set([...prev, ...content.eliminatedChoices!])));
    }
    return true;
  };

  const handleAdvance = () => {
    playSound('uiClick');
    if (roundIdx + 1 >= queue.length) {
      onRecordKanaOutcome({
        script,
        correct: true,
        clean: true,
        sessionComplete: true,
      });
      setPhase('report');
      return;
    }
    setRoundIdx((i) => i + 1);
    resetRoundState();
  };

  if (phase === 'report') {
    const cleanCount = reportItems.filter((r) => r.outcome === 'clean').length;
    const recoveredCount = reportItems.filter((r) => r.outcome === 'recovered' || r.outcome === 'assisted').length;
    const practiceCount = reportItems.filter((r) => r.outcome === 'practice').length;
    const missedCount = reportItems.filter((r) => r.outcome === 'missed').length;
    return (
      <PracticeEndReport
        title={`${scriptTitle} Complete`}
        subtitle={`${script === 'katakana' ? 'Katakana' : 'Hiragana'} script recognition, typing & sentence practice`}
        accentHex={accentHex}
        totalRounds={reportItems.length}
        cleanCount={cleanCount}
        recoveredCount={recoveredCount}
        practiceCount={practiceCount}
        missedCount={missedCount}
        totalScore={score}
        lumenEarned={sessionEarned}
        lumenSpent={sessionSpent}
        airiSummaryJp={
          missedCount === 0
            ? '……綺麗に通ったね。仮名の形と音がしっかり繋がってる。'
            : '……迷った仮名は見えた。次は似た形の区別から固めよう。'
        }
        airiSummaryEn={
          missedCount === 0
            ? `Clean ${script} session. Your character discrimination and sentence flow stayed steady, and progress is saved independently from kanji Auras.`
            : `Completed ${reportItems.length} ${script} rounds (${cleanCount} clean). Focus on the visual-twin pairs you missed next session.`
        }
        items={reportItems}
        onPlayAgain={() => setPhase('setup')}
        onReturnHub={onExitToHub}
      />
    );
  }

  if (phase === 'setup') {
    return (
      <div data-testid={`mode1-kana-setup-${script}`} className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em]"
              style={{ color: accentHex }}
            >
              <Flame className="w-3.5 h-3.5" />
              Mode 1 · {scriptTitle} ({scriptJp})
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
              {script === 'katakana'
                ? 'Master Katakana, Loanwords & Visual Twins'
                : 'Master Hiragana, Sounds & Beginner Sentences'}
            </h2>
            <p className="text-xs sm:text-sm text-[#9aa5ba] mt-1 max-w-2xl">
              Structured gojuon progression with visual-twin contrast boards (
              {script === 'katakana' ? 'シ/ツ/ン/ソ, ク/ケ/タ' : 'ぬ/め, わ/れ/ね, は/ほ/ま'}),
              adaptive typing recall, and optional sentence-making practice. Progress saves independently from kanji Auras.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-xs">
            <div className="px-3 py-1.5 rounded-[10px] border border-white/[0.10] bg-white/[0.03] text-[#dce3f0]">
              Seen: <span className="text-white font-bold">{mastery.seen}</span> / {mastery.total}
            </div>
            <div className="px-3 py-1.5 rounded-[10px] border border-emerald-400/30 bg-emerald-500/10 text-emerald-200">
              Solid: <span className="font-bold">{mastery.solid}</span>
            </div>
          </div>
        </div>

        {/* Script Stage / Group Selector */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
            1. Curriculum Stage
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {KANA_TIER_LABELS.filter((t) => !t.kataOnly || script === 'katakana').map((tier) => {
              const active = effectiveConfig.tierFilter === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  data-testid={`mode1-kana-tier-${tier.id}`}
                  onClick={() => {
                    playSound('uiClick');
                    setConfig((prev) => ({ ...prev, tierFilter: tier.id }));
                  }}
                  className={`rounded-[11px] p-3 text-left border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#38bdf8]/16 border-[#38bdf8]/65 text-white'
                      : 'bg-white/[0.025] hover:bg-white/[0.06] border-white/[0.08] text-[#9aa5ba]'
                  }`}
                >
                  <div className="text-xs font-bold text-white">{tier.label}</div>
                  <div className="text-[11px] text-[#8f99ad] mt-0.5">{tier.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Round Count + Adaptive Typing + Sentence Practice Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
              2. Session Length
            </div>
            <div className="flex flex-wrap gap-2">
              {[6, 10, 14, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  data-testid={`mode1-kana-rounds-${n}`}
                  onClick={() => {
                    playSound('uiClick');
                    setConfig((prev) => ({ ...prev, roundCount: n }));
                  }}
                  className={`px-3.5 py-2 rounded-[9px] font-mono text-xs border cursor-pointer ${
                    effectiveConfig.roundCount === n
                      ? 'bg-white text-black border-white font-bold'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#cbd5e1] hover:bg-white/[0.08]'
                  }`}
                >
                  {n} Rounds
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
              3. Adaptive Practice Formats
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="mode1-kana-toggle-typing"
                aria-pressed={effectiveConfig.includeTyping}
                onClick={() => setConfig((prev) => ({ ...prev, includeTyping: !prev.includeTyping }))}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-xs font-medium cursor-pointer ${
                  effectiveConfig.includeTyping
                    ? 'bg-[#38bdf8]/16 border-[#38bdf8]/55 text-white'
                    : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba]'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5 text-[#7dd3fc]" />
                <span>Adaptive Typing Recall</span>
              </button>
              <button
                type="button"
                data-testid="mode1-kana-toggle-sentences"
                aria-pressed={effectiveConfig.includeSentences}
                onClick={() =>
                  setConfig((prev) => ({ ...prev, includeSentences: !prev.includeSentences }))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-xs font-medium cursor-pointer ${
                  effectiveConfig.includeSentences
                    ? 'bg-emerald-500/16 border-emerald-400/55 text-emerald-100'
                    : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba]'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-emerald-300" />
                <span>
                  Sentence Capstones ({eligibleSentenceCount} ready)
                </span>
              </button>
              {effectiveConfig.includeSentences && eligibleSentenceCount === 0 && (
                <button
                  type="button"
                  data-testid="mode1-kana-toggle-supported-preview"
                  aria-pressed={Boolean(effectiveConfig.allowSupportedSentencePreview)}
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      allowSupportedSentencePreview: !prev.allowSupportedSentencePreview,
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-xs font-medium cursor-pointer ${
                    effectiveConfig.allowSupportedSentencePreview
                      ? 'bg-amber-500/16 border-amber-400/55 text-amber-100'
                      : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Supported Preview (0 mastery)</span>
                </button>
              )}
            </div>
            {effectiveConfig.includeSentences && eligibleSentenceCount === 0 && (
              <p className="text-[11px] text-[#8f99ad]">
                Master required kana first to unlock scored sentence capstones, or opt into Supported Preview for beginner exposure without mastery credit.
              </p>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-mono text-[#9aa5ba]">
            Session Lumen: {previewLumenBank.startingBalance} starting (cap {previewLumenBank.maxCap}) · calibrated to stage &amp; familiarity
          </div>
          <button
            type="button"
            data-testid="mode1-kana-launch-btn"
            onClick={launchSession}
            style={{
              background:
                script === 'katakana'
                  ? 'linear-gradient(135deg, #db2777 0%, #f472b6 100%)'
                  : 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
            }}
            className="rounded-[12px] px-6 py-3 text-sm font-bold text-white hover:brightness-110 transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              Launch {scriptTitle} ({effectiveConfig.roundCount} Rounds) →
            </span>
          </button>
        </div>
      </div>
    );
  }

  // PLAYING PHASE
  if (!currentQ) return null;

  const isSentence = currentQ.kind === 'sentence_make';
  const isTyping = currentQ.kind === 'active_typing';
  const kanaHints = UNIVERSAL_LUMEN_SCHEDULES.mode1_kana.hints.filter((h) =>
    isTyping ? h.id !== 'kana_cut2' : true
  );

  return (
    <div data-testid={`mode1-kana-arena-${script}`} className="space-y-5 animate-fade-up">
      {/* Top Progress Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-white/[0.09] bg-[#090b10]/90 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border"
            style={{
              color: accentHex,
              borderColor: `${accentHex}55`,
              backgroundColor: `${accentHex}18`,
            }}
          >
            {scriptJp} · Round {roundIdx + 1} / {queue.length}
          </span>
          <span className="text-xs font-mono text-[#9aa5ba]">
            {isSentence
              ? 'Sentence Builder'
              : isTyping
                ? 'Active Recall Typing'
                : currentQ.isVisualTwinBoard
                  ? 'Visual-Twin Contrast'
                  : 'Script Recognition'}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="text-[#fef08a] font-bold">{score} pts</span>
          {streak > 0 && <span className="text-amber-300">{streak}x streak</span>}
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="px-2.5 py-1 rounded-[8px] border border-white/[0.10] bg-white/[0.04] hover:bg-white/[0.09] text-[#cbd5e1] cursor-pointer"
          >
            Setup
          </button>
        </div>
      </div>

      {/* Main Card + Interaction Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Prompt Showcase Card */}
        <div className="lg:col-span-5 rounded-[18px] border border-white/[0.10] bg-gradient-to-b from-[#0d1018] to-[#06070a] p-6 flex flex-col items-center text-center gap-4">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8f99ad]">
            {currentQ.promptSub}
          </span>

          {isSentence ? (
            <div className="py-4 space-y-2">
              <div className="text-xl sm:text-2xl font-bold text-white leading-snug">
                “{currentQ.sentence!.promptEn}”
              </div>
              <p className="text-xs text-[#9aa5ba]">{currentQ.sentence!.contextEn}</p>
            </div>
          ) : (
            <div className="py-3 flex flex-col items-center gap-3">
              <div
                data-testid="mode1-kana-prompt-glyph"
                className="text-7xl sm:text-8xl font-[var(--font-jp)] font-bold text-white leading-none select-none"
                style={{ textShadow: `0 0 38px ${accentHex}44` }}
                lang={currentQ.kind === 'sound_to_kana' ? 'en' : 'ja'}
              >
                {currentQ.promptPrimary}
              </div>
              {isJapaneseSpeechSupported() && (
                <button
                  type="button"
                  data-testid="mode1-kana-audio-btn"
                  onClick={() =>
                    speakJapanese(currentQ.audioText, { speechKind: 'isolated_vocab' })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#38bdf8]/35 bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 text-xs text-[#bae6fd] cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Listen</span>
                </button>
              )}
            </div>
          )}

          {/* Revealed Lumen Clues */}
          {revealedHints.length > 0 && (
            <div className="w-full space-y-1.5 text-left pt-2 border-t border-white/[0.08]">
              {revealedHints.map((h, i) => (
                <div
                  key={i}
                  data-testid="mode1-kana-revealed-hint"
                  className="rounded-[10px] border border-[#38bdf8]/30 bg-[#38bdf8]/10 px-3 py-2 text-xs"
                >
                  <div className="font-mono text-[10px] uppercase text-[#7dd3fc]">{h.title}</div>
                  <div className="text-[#e2e8f0] mt-0.5">{h.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Board */}
        <div className="lg:col-span-7 space-y-4">
          {isSentence ? (
            <div className="rounded-[16px] border border-white/[0.10] bg-[#090b10]/95 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[#7dd3fc]">
                  Build the Japanese sentence ({script === 'katakana' ? 'Katakana + Hiragana' : 'Pure Hiragana'})
                </span>
                <button
                  type="button"
                  data-testid="mode1-kana-sentence-mode-toggle"
                  onClick={() => setSentenceUseTyping((v) => !v)}
                  className="px-2.5 py-1 rounded-full border border-white/[0.12] bg-white/[0.04] text-[10.5px] font-mono text-[#cbd5e1] hover:text-white cursor-pointer"
                >
                  {sentenceUseTyping ? 'Use Word Tiles' : 'Type Manually'}
                </button>
              </div>

              {sentenceUseTyping ? (
                <form onSubmit={handleSubmitTyping} className="space-y-3">
                  <input
                    type="text"
                    data-testid="mode1-kana-sentence-input"
                    value={typedInput}
                    disabled={Boolean(resolved)}
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder={
                      script === 'katakana'
                        ? 'Type with Katakana loanwords + Hiragana particles (Japanese IME)...'
                        : 'Type the sentence in pure Hiragana (Japanese IME)...'
                    }
                    className="w-full px-4 py-3 rounded-[11px] bg-black/60 border border-white/[0.15] text-base font-[var(--font-jp)] text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]"
                  />
                  {!resolved && (
                    <button
                      type="submit"
                      data-testid="mode1-kana-submit-btn"
                      disabled={!typedInput.trim()}
                      className="px-5 py-2.5 rounded-[10px] font-semibold text-xs bg-[#38bdf8] text-[#041019] disabled:opacity-40 cursor-pointer"
                    >
                      Check Sentence
                    </button>
                  )}
                </form>
              ) : (
                <div className="space-y-3">
                  {/* Assembled Answer Tray */}
                  <div
                    data-testid="mode1-kana-sentence-tray"
                    className="min-h-[54px] rounded-[11px] border border-dashed border-white/[0.18] bg-black/45 p-2.5 flex flex-wrap items-center gap-2"
                  >
                    {selectedTiles.length === 0 ? (
                      <span className="text-xs text-[#64748b]">
                        Tap chunks below in order to build the sentence...
                      </span>
                    ) : (
                      selectedTiles.map((tile, tIdx) => (
                        <button
                          key={`${tile}_${tIdx}`}
                          type="button"
                          disabled={Boolean(resolved)}
                          onClick={() =>
                            setSelectedTiles((prev) => prev.filter((_, i) => i !== tIdx))
                          }
                          className="px-3 py-1.5 rounded-[8px] border border-[#38bdf8]/55 bg-[#38bdf8]/18 text-sm font-[var(--font-jp)] font-semibold text-white cursor-pointer"
                          lang="ja"
                        >
                          {tile}
                        </button>
                      ))
                    )}
                  </div>

                  {/* Available Word Tiles */}
                  <div className="flex flex-wrap gap-2">
                    {currentQ.choices.map((tile, idx) => {
                      const isElim = eliminatedChoices.includes(tile);
                      const alreadyPicked = selectedTiles.includes(tile);
                      return (
                        <button
                          key={`${tile}_${idx}`}
                          type="button"
                          data-testid={`mode1-kana-tile-${idx}`}
                          disabled={Boolean(resolved) || isElim || alreadyPicked}
                          onClick={() => {
                            playSound('uiClick');
                            setSelectedTiles((prev) => [...prev, tile]);
                          }}
                          className="px-3.5 py-2 rounded-[10px] border border-white/[0.12] bg-white/[0.04] hover:border-[#38bdf8]/55 hover:bg-white/[0.08] text-sm font-[var(--font-jp)] text-white disabled:opacity-30 cursor-pointer"
                          lang="ja"
                        >
                          {tile}
                        </button>
                      );
                    })}
                  </div>

                  {!resolved && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="mode1-kana-submit-btn"
                        disabled={selectedTiles.length === 0}
                        onClick={() => handleSubmitTyping()}
                        className="px-5 py-2.5 rounded-[10px] font-semibold text-xs bg-[#38bdf8] text-[#041019] disabled:opacity-40 cursor-pointer"
                      >
                        Check Sentence
                      </button>
                      {selectedTiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTiles([])}
                          className="px-3 py-2 rounded-[10px] text-xs text-[#9aa5ba] hover:text-white border border-white/[0.10] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : isTyping ? (
            <form
              onSubmit={handleSubmitTyping}
              className="rounded-[16px] border border-[#f5d076]/35 bg-[#0e0c08]/95 p-5 space-y-3"
            >
              <div className="text-xs font-mono uppercase tracking-wider text-[#fde68a]">
                {currentQ.typingDirection === 'sound_to_kana'
                  ? `Active Script Production · Type exact ${script === 'katakana' ? 'Katakana' : 'Hiragana'} via IME`
                  : 'Active Reading Recall · Type romaji pronunciation (do not copy kana)'}
              </div>
              <input
                type="text"
                data-testid="mode1-kana-typing-input"
                autoFocus
                disabled={Boolean(resolved)}
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder={
                  currentQ.typingDirection === 'sound_to_kana'
                    ? `Enter ${script === 'katakana' ? 'Katakana' : 'Hiragana'} character...`
                    : 'Type romaji pronunciation (e.g. "ka", "shi", "tsu")...'
                }
                className="w-full px-4 py-3 rounded-[11px] bg-black/60 border border-[#f5d076]/40 text-lg font-mono text-white placeholder-[#64748b] focus:outline-none focus:border-[#f5d076]"
              />
              {!resolved && (
                <button
                  type="submit"
                  data-testid="mode1-kana-submit-btn"
                  disabled={!typedInput.trim()}
                  className="px-5 py-2.5 rounded-[10px] font-bold text-xs bg-[#f5d076] text-[#171205] disabled:opacity-40 cursor-pointer"
                >
                  {currentQ.typingDirection === 'sound_to_kana' ? 'Verify Character' : 'Verify Reading'}
                </button>
              )}
            </form>
          ) : (
            <div className="rounded-[16px] border border-white/[0.10] bg-[#090b10]/95 p-5 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {currentQ.choices.map((choice) => {
                  const isWrong = wrongPicks.includes(choice);
                  const isElim = eliminatedChoices.includes(choice);
                  const isRight = resolved && choice === currentQ.correctAnswer;
                  return (
                    <button
                      key={choice}
                      type="button"
                      data-testid={`mode1-kana-choice-${choice}`}
                      disabled={Boolean(resolved) || isWrong || isElim}
                      onClick={() => handleMcqPick(choice)}
                      className={`py-4 px-3 rounded-[12px] border text-center transition-all cursor-pointer disabled:cursor-default ${
                        isRight
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                          : isWrong
                            ? 'bg-rose-500/15 border-rose-400/50 text-rose-300 opacity-60'
                            : isElim
                              ? 'bg-white/[0.01] border-white/[0.05] text-[#475569] opacity-30'
                              : 'bg-white/[0.035] hover:bg-white/[0.08] border-white/[0.12] hover:border-[#38bdf8]/55 text-white'
                      }`}
                    >
                      <span
                        className={
                          currentQ.kind === 'sound_to_kana'
                            ? 'text-3xl font-[var(--font-jp)] font-bold'
                            : 'text-base font-mono font-bold uppercase tracking-wider'
                        }
                      >
                        {choice}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Post-Round Feedback + Advance */}
          {resolved && (
            <div
              data-testid="mode1-kana-feedback"
              className={`rounded-[14px] border p-4 flex flex-wrap items-center justify-between gap-3 ${
                resolved.correct
                  ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-100'
                  : 'bg-rose-950/55 border-rose-400/45 text-rose-100'
              }`}
            >
              <div className="space-y-1 flex-1 min-w-[200px]">
                <div className="inline-flex items-center gap-1.5 font-bold text-sm">
                  {resolved.correct ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-300" />
                  )}
                  <span>
                    {resolved.correct ? `Correct (+${resolved.pointsEarned} pts)` : 'Review & Lock In'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed opacity-90">{resolved.feedbackEn}</p>
              </div>
              <button
                type="button"
                data-testid="mode1-kana-next-btn"
                onClick={handleAdvance}
                className="px-4 py-2.5 rounded-[10px] font-bold text-xs bg-white text-black hover:bg-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>{roundIdx + 1 >= queue.length ? 'View Summary' : 'Next Round'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Session-Local Lumen Shop Bar (triggers Point 01 Supernova on paid hints!) */}
          {!resolved && (
            <UniversalLumenShopBar
              balance={lumenBank.balance}
              hints={kanaHints}
              usedHintIds={usedHintIds}
              deltaBanner={deltaBanner}
              onPurchaseHint={handlePurchaseKanaHint}
            />
          )}
        </div>
      </div>
    </div>
  );
}
