import React, { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Keyboard,
  Layers,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  SENTENCE_FORGE_CHALLENGES,
  type SentenceForgeChallenge,
} from '../data/livingConjugationCurriculum';
import { SANDBOX_PUZZLES, type SandboxPuzzle } from '../data/livingGrammarData';
import type { ConjugationBand } from '../engine/japaneseConjugator';
import {
  gradeSentenceForgeAttempt,
  normalizeJpForGrading,
  summarizeConjugationProgress,
} from '../engine/livingConjugationForge';
import {
  classifyConjugationForgeAttempt,
  classifyGrammarPracticeAttempt,
  recordConjugationForgeOutcome,
  recordGrammarPractice,
} from '../engine/livingJapanese';
import {
  adaptPracticeQueue,
  dedupePracticeQueue,
} from '../engine/practiceQueueAdaptive';
import { shuffleArray } from '../engine/scheduler';
import { playSound } from '../engine/soundEngine';
import {
  createSessionLumenBank,
  earnSessionLumen,
  spendSessionLumen,
  UNIVERSAL_LUMEN_SCHEDULES,
  type SessionLumenBank,
  type UniversalLumenHintSpec,
} from '../engine/universalLumenEngine';
import type { PlayerSaveData } from '../types/kanji';
import { katakanaToHiragana, romajiToHiragana } from '../utils/japanese';
import { isJapaneseSpeechSupported, speakJapanese } from '../utils/japaneseSpeech';
import {
  PracticeEndReport,
  PracticeSessionHeader,
  type PracticeEndReportItem,
} from './ui/PracticeSessionShell';
import { UniversalLumenShopBar } from './ui/UniversalLumenShopBar';

export interface SentenceForgeArenaProps {
  save: PlayerSaveData;
  update: Dispatch<SetStateAction<PlayerSaveData>>;
  onBack: () => void;
}

type SentenceRound =
  | {
      kind: 'forge';
      id: string;
      challenge: SentenceForgeChallenge;
      shuffledTokens: string[];
    }
  | {
      kind: 'sandbox';
      id: string;
      puzzle: SandboxPuzzle;
      shuffledTokens: string[];
    };

type FocusOption = 'all' | ConjugationBand | 'sandbox';

/**
 * Extracted Standalone Sentence Forge Game Mode (Point 08).
 * Reuses Living Japanese's 54 contextual SENTENCE_FORGE_CHALLENGES, 16 SANDBOX_PUZZLES,
 * `gradeSentenceForgeAttempt`, `recordConjugationForgeOutcome`, and `recordGrammarPractice`
 * with Mode 1-caliber pacing, Universal Lumen hints + supernova bursts, and default-ON
 * context-faithful English explanations.
 */
export function SentenceForgeArena({
  save,
  update,
  onBack,
}: SentenceForgeArenaProps) {
  const [focus, setFocus] = useState<FocusOption>('all');
  const [roundCount, setRoundCount] = useState<number>(8);
  const [preferTyping, setPreferTyping] = useState<boolean>(false);
  const [showEnglish, setShowEnglish] = useState<boolean>(true);

  const [phase, setPhase] = useState<'setup' | 'playing' | 'report'>('setup');
  const [sessionId, setSessionId] = useState<string>(() => `sf_${Date.now()}`);
  const [lumenBank, setLumenBank] = useState<SessionLumenBank>(() =>
    createSessionLumenBank({ modeId: 'sentence_forge', roundCount: 8 })
  );
  const [queue, setQueue] = useState<SentenceRound[]>([]);
  const [candidatePool, setCandidatePool] = useState<SentenceRound[]>([]);
  const [adaptiveNote, setAdaptiveNote] = useState<string | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionEarned, setSessionEarned] = useState(0);
  const [sessionSpent, setSessionSpent] = useState(0);
  const [deltaBanner, setDeltaBanner] = useState<{ delta: number; label: string; key: number } | null>(null);
  const [reportItems, setReportItems] = useState<PracticeEndReportItem[]>([]);
  const [missedRounds, setMissedRounds] = useState<SentenceRound[]>([]);
  const [struggledThemes, setStruggledThemes] = useState<string[]>([]);

  // Per-round live state
  const [useTypingNow, setUseTypingNow] = useState(false);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [typedDraft, setTypedDraft] = useState('');
  const [usedHintIds, setUsedHintIds] = useState<Set<string>>(new Set());
  const [revealedHints, setRevealedHints] = useState<Array<{ title: string; text: string }>>([]);
  const [roundStartTs, setRoundStartTs] = useState(() => Date.now());
  const [resolved, setResolved] = useState<{
    correct: boolean;
    clean: boolean;
    canonicalLabel: string;
    feedbackJp: string;
    feedbackEn: string;
    modelJp: string;
    modelReading: string;
    modelEn: string;
    points: number;
  } | null>(null);

  const conjSummary = useMemo(() => summarizeConjugationProgress(save), [save]);
  const solvedForgeSet = useMemo(
    () => new Set(save.living?.grammar?.conjugation?.sentenceSolvedIds ?? []),
    [save.living?.grammar?.conjugation?.sentenceSolvedIds]
  );
  const solvedSandboxSet = useMemo(
    () => new Set(Object.keys(save.living?.grammar?.puzzles ?? {})),
    [save.living?.grammar?.puzzles]
  );

  const resetRound = (nextTyping = preferTyping) => {
    setUseTypingNow(nextTyping);
    setPickedIndices([]);
    setTypedDraft('');
    setUsedHintIds(new Set());
    setRevealedHints([]);
    setResolved(null);
    setRoundStartTs(Date.now());
  };

  const buildCandidatePool = (): SentenceRound[] => {
    const itemStates = save.living?.grammar?.conjugation?.itemStates ?? {};
    const candidates: SentenceRound[] = [];
    if (focus === 'sandbox') {
      const sorted = [...SANDBOX_PUZZLES].sort(
        (a, b) => Number(solvedSandboxSet.has(a.id)) - Number(solvedSandboxSet.has(b.id))
      );
      for (const p of sorted) {
        candidates.push({
          kind: 'sandbox',
          id: p.id,
          puzzle: p,
          shuffledTokens: shuffleArray(p.tiles.map((t) => t.text)),
        });
      }
      return candidates;
    }

    const matchingForge = SENTENCE_FORGE_CHALLENGES.filter(
      (c) => focus === 'all' || c.band === focus
    );
    const prio = (c: SentenceForgeChallenge): number => {
      const st = itemStates[`sentence:${c.id}`];
      if (st?.lastOutcome === 'failed' || st?.hasFailed) return 100;
      if (!solvedForgeSet.has(c.id)) return 75;
      const ageH = st ? (Date.now() - st.lastSeen) / 3_600_000 : 99;
      return ageH >= 18 ? 60 : 15;
    };
    const ordered = [...matchingForge].sort((a, b) => prio(b) - prio(a));
    for (const c of ordered) {
      candidates.push({
        kind: 'forge',
        id: c.id,
        challenge: c,
        shuffledTokens: shuffleArray([...c.tokens]),
      });
    }
    if (focus === 'all') {
      const sandboxSorted = [...SANDBOX_PUZZLES].sort(
        (a, b) => Number(solvedSandboxSet.has(a.id)) - Number(solvedSandboxSet.has(b.id))
      );
      for (const p of sandboxSorted.slice(0, 4)) {
        candidates.splice(Math.min(candidates.length, 3), 0, {
          kind: 'sandbox',
          id: p.id,
          puzzle: p,
          shuffledTokens: shuffleArray(p.tiles.map((t) => t.text)),
        });
      }
    }
    return candidates;
  };

  const startSession = (customRounds?: SentenceRound[]) => {
    playSound('stageSelect');
    const pool = buildCandidatePool();
    const rawBuilt =
      customRounds && customRounds.length > 0
        ? customRounds
        : pool.slice(0, Math.min(roundCount, pool.length));
    const built = dedupePracticeQueue(rawBuilt, (r) => `${r.kind}:${r.id}`);
    if (built.length === 0) return;

    const itemStates = save.living?.grammar?.conjugation?.itemStates ?? {};
    const unfamiliarCount = built.reduce((acc, r) => {
      if (r.kind === 'sandbox') {
        return acc + (solvedSandboxSet.has(r.id) ? 0 : 1);
      }
      const st = itemStates[`sentence:${r.id}`];
      return acc + (!solvedForgeSet.has(r.id) || st?.hasFailed ? 1 : 0);
    }, 0);
    const unfamiliarRatio = unfamiliarCount / Math.max(1, built.length);
    const arenaDifficulty =
      focus === 'Foundation'
        ? 'foundation'
        : focus === 'Social'
          ? 'social'
          : focus === 'Media/Advanced'
            ? 'media/advanced'
            : focus === 'sandbox'
              ? 'sandbox'
              : 'standard';

    const newSessionId = `sf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setSessionId(newSessionId);
    setLumenBank(
      createSessionLumenBank({
        modeId: 'sentence_forge',
        roundCount: built.length,
        difficulty: arenaDifficulty,
        unfamiliarRatio,
      })
    );
    setCandidatePool(pool);
    setAdaptiveNote(null);
    setQueue(built);
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setSessionEarned(0);
    setSessionSpent(0);
    setDeltaBanner(null);
    setReportItems([]);
    setMissedRounds([]);
    setStruggledThemes([]);
    resetRound(preferTyping);
    setPhase('playing');
  };

  const currentRound = queue[roundIdx] ?? null;

  const currentAssembledText = useMemo(() => {
    if (!currentRound) return '';
    return pickedIndices.map((idx) => currentRound.shuffledTokens[idx] ?? '').join('');
  }, [currentRound, pickedIndices]);

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentRound || resolved) return;
    const rawCandidate = useTypingNow ? typedDraft.trim() : currentAssembledText.trim();
    if (!rawCandidate) return;

    const nowTs = Date.now();
    const elapsedMs = Math.max(500, nowTs - roundStartTs);
    const assisted = usedHintIds.size > 0;
    const attemptId = `${sessionId}:r${roundIdx}:${currentRound.kind}:${currentRound.id}`;

    let isCorrect = false;
    let feedbackJp = '';
    let feedbackEn = '';
    let modelJp = '';
    let modelReading = '';
    let modelEn = '';
    let canonicalKind:
      | 'first_clean'
      | 'delayed_clean'
      | 'recovered'
      | 'assisted'
      | 'practice_repeat'
      | 'failed' = 'failed';
    let isIndependentClean = false;

    if (currentRound.kind === 'forge') {
      const ch = currentRound.challenge;
      const prepared = /^[a-zA-Z\s\-'.?!]+$/.test(rawCandidate)
        ? romajiToHiragana(rawCandidate)
        : rawCandidate;
      const graded = gradeSentenceForgeAttempt(ch, prepared);
      isCorrect = graded.correct;
      feedbackJp = graded.feedbackJp;
      feedbackEn = graded.feedbackEn;
      modelJp = ch.sampleJp;
      modelReading = ch.sampleReading;
      modelEn = ch.sampleEn;

      const cls = classifyConjugationForgeAttempt(save, {
        kind: 'sentence',
        itemId: ch.id,
        moduleId: ch.moduleId,
        correct: isCorrect,
        assisted,
        now: nowTs,
      });
      canonicalKind = cls.kind;
      isIndependentClean = cls.isIndependentClean;

      update((prev) =>
        recordConjugationForgeOutcome(prev, {
          kind: 'sentence',
          itemId: ch.id,
          wordSurface: ch.wordSurface,
          wordClass: ch.wordClass,
          formKey: ch.formKey,
          moduleId: ch.moduleId,
          correct: isCorrect,
          assisted,
          typedInput: useTypingNow,
          jpOnly: !showEnglish,
          elapsedMs,
          attemptId,
          now: nowTs,
        })
      );
    } else {
      const puz = currentRound.puzzle;
      const prepared = /^[a-zA-Z\s\-'.?!]+$/.test(rawCandidate)
        ? romajiToHiragana(rawCandidate)
        : rawCandidate;
      const normUser = normalizeJpForGrading(prepared, true);
      const normExpected = normalizeJpForGrading(puz.fullJp, true);
      const normJoined = normalizeJpForGrading(puz.correctOrder.join(''), true);
      const readingExpected = normalizeJpForGrading(
        puz.correctOrder
          .map((t) => puz.tiles.find((x) => x.text === t)?.reading ?? t)
          .join(''),
        true
      );
      isCorrect =
        normUser === normExpected ||
        normUser === normJoined ||
        katakanaToHiragana(normUser) === katakanaToHiragana(readingExpected);
      modelJp = puz.fullJp;
      modelReading = puz.tiles.map((t) => t.reading).join(' ');
      modelEn = puz.en;
      feedbackJp = isCorrect
        ? `きれいにつながったよ。「${puz.fullJp}」`
        : `語順を見直してみよう。「${puz.fullJp}」`;
      feedbackEn = puz.explanation;

      const cls = classifyGrammarPracticeAttempt(save, {
        kind: 'puzzle',
        id: puz.id,
        correct: isCorrect,
        wrongAttempts: isCorrect ? 0 : 1,
        assisted,
        now: nowTs,
      });
      canonicalKind = cls.kind;
      isIndependentClean = cls.isIndependentClean;

      update((prev) =>
        recordGrammarPractice(prev, {
          kind: 'puzzle',
          id: puz.id,
          trapTag: puz.trapTag,
          correct: isCorrect,
          wrongAttempts: isCorrect ? 0 : 1,
          assisted,
          aidsUsed: Array.from(usedHintIds),
          elapsedMs,
          attemptId,
          now: nowTs,
        }).save
      );
    }

    const isRepeat = canonicalKind === 'practice_repeat';
    const nextStreak = isIndependentClean ? streak + 1 : isCorrect ? streak : 0;
    const pts = !isCorrect
      ? 0
      : isIndependentClean
        ? useTypingNow
          ? 130
          : 105
        : isRepeat
          ? 40
          : 70;
    const canonicalLabel = !isCorrect
      ? 'Compare with Natural Phrasing'
      : canonicalKind === 'delayed_clean'
        ? `Delayed Recall Clear (+${pts} pts)`
        : isIndependentClean
          ? `Natural Sentence (+${pts} pts)`
          : isRepeat
            ? `Practice Repeat (+${pts} pts · already cleared recently)`
            : `Assisted Clear (+${pts} pts)`;

    setScore((s) => s + pts);
    setStreak(nextStreak);
    setResolved({
      correct: isCorrect,
      clean: isIndependentClean,
      canonicalLabel,
      feedbackJp,
      feedbackEn,
      modelJp,
      modelReading,
      modelEn,
      points: pts,
    });

    playSound(isCorrect ? 'correct' : 'wrong');
    if (isJapaneseSpeechSupported()) {
      speakJapanese(modelJp, { speechKind: 'sentence' });
    }

    const sched = UNIVERSAL_LUMEN_SCHEDULES.sentence_forge;
    if (isIndependentClean) {
      const bonus = nextStreak > 0 && nextStreak % sched.streakBonusEvery === 0 ? sched.streakBonusAmount : 0;
      const amt = sched.cleanReward + bonus;
      const res = earnSessionLumen(lumenBank, {
        amount: amt,
        txId: `sf_earn_${attemptId}`,
      });
      setLumenBank(res.bank);
      if (res.delta > 0) {
        setSessionEarned((e) => e + res.delta);
        setDeltaBanner({ delta: res.delta, label: bonus > 0 ? 'Streak' : 'Clean', key: nowTs });
      }
    } else if (isCorrect && !isRepeat && sched.recoveredReward > 0) {
      const res = earnSessionLumen(lumenBank, {
        amount: sched.recoveredReward,
        txId: `sf_rec_${attemptId}`,
      });
      setLumenBank(res.bank);
      if (res.delta > 0) {
        setSessionEarned((e) => e + res.delta);
      }
    }

    // Live in-session adaptive sequencing: steer upcoming slot toward struggled band/form/trap
    if (!isCorrect || assisted) {
      const themeLabel =
        currentRound.kind === 'forge'
          ? `${currentRound.challenge.band} (${currentRound.challenge.formKey})`
          : currentRound.puzzle.trapTag || 'word order';
      setStruggledThemes((prev) => Array.from(new Set([...prev, themeLabel])));
      if (!isCorrect) {
        setMissedRounds((prev) => [...prev, currentRound]);
      }
      const adapted = adaptPracticeQueue({
        queue,
        currentIndex: roundIdx,
        candidatePool,
        getKey: (r) => `${r.kind}:${r.id}`,
        matchesFocus: (cand) => {
          if (currentRound.kind === 'forge' && cand.kind === 'forge') {
            return (
              cand.challenge.formKey === currentRound.challenge.formKey ||
              cand.challenge.band === currentRound.challenge.band
            );
          }
          if (currentRound.kind === 'sandbox' && cand.kind === 'sandbox') {
            return cand.puzzle.trapTag === currentRound.puzzle.trapTag || true;
          }
          return false;
        },
      });
      if (adapted.replaced) {
        setQueue(adapted.queue);
        setAdaptiveNote(`AI.RI adapted next round to practice ${themeLabel}`);
      }
    } else {
      setAdaptiveNote(null);
    }

    const reportOutcome: PracticeEndReportItem['outcome'] = !isCorrect
      ? 'missed'
      : isIndependentClean
        ? 'clean'
        : isRepeat
          ? 'practice'
          : canonicalKind === 'assisted'
            ? 'assisted'
            : 'recovered';
    setReportItems((prev) => [
      ...prev,
      {
        id: `${attemptId}_${prev.length}`,
        promptJp: currentRound.kind === 'forge' ? currentRound.challenge.promptEn : currentRound.puzzle.en,
        answerJp: modelJp,
        english: modelEn,
        note: isRepeat
          ? `${feedbackEn} (Practice repeat within 18h window — no duplicate mastery or Lumen)`
          : feedbackEn,
        outcome: reportOutcome,
      },
    ]);
  };

  const handlePurchaseHint = (hint: UniversalLumenHintSpec): boolean => {
    if (!currentRound || resolved || usedHintIds.has(hint.id)) return false;
    const txId = `${sessionId}:r${roundIdx}:hint:${hint.id}`;
    const spent = spendSessionLumen(lumenBank, { amount: hint.cost, txId });
    if (!spent.ok) return false;
    setLumenBank(spent.bank);
    setSessionSpent((s) => s + hint.cost);
    setDeltaBanner({ delta: -hint.cost, label: hint.shortLabel, key: Date.now() });
    const nextUsed = new Set(usedHintIds);
    nextUsed.add(hint.id);
    setUsedHintIds(nextUsed);

    if (currentRound.kind === 'forge') {
      const ch = currentRound.challenge;
      if (hint.id === 'sent_frame') {
        setRevealedHints((prev) => [
          ...prev,
          { title: 'Pattern & Register', text: `${ch.register.toUpperCase()} register · ${ch.hint}` },
        ]);
      } else if (hint.id === 'sent_opener') {
        setRevealedHints((prev) => [
          ...prev,
          { title: 'Opening Chunk', text: `Start with: 「${ch.tokens[0]}」` },
        ]);
      } else {
        setRevealedHints((prev) => [
          ...prev,
          {
            title: 'Clause Skeleton',
            text: `${ch.tokens.slice(0, Math.max(1, ch.tokens.length - 1)).join(' + ')} + [final predicate]`,
          },
        ]);
      }
    } else {
      const puz = currentRound.puzzle;
      if (hint.id === 'sent_frame') {
        setRevealedHints((prev) => [...prev, { title: 'Slot Blueprint', text: puz.goalHint }]);
      } else if (hint.id === 'sent_opener') {
        setRevealedHints((prev) => [
          ...prev,
          { title: 'Opening Tile', text: `Place 「${puz.correctOrder[0]}」 first.` },
        ]);
      } else {
        setRevealedHints((prev) => [
          ...prev,
          {
            title: 'Clause Order',
            text: `${puz.correctOrder.slice(0, -1).join(' → ')} → [ending]`,
          },
        ]);
      }
    }
    return true;
  };

  const handleNext = () => {
    playSound('uiClick');
    if (roundIdx + 1 >= queue.length) {
      setPhase('report');
      return;
    }
    setRoundIdx((i) => i + 1);
    resetRound(preferTyping);
  };

  const airiSessionSummary = useMemo(() => {
    const cleanCount = reportItems.filter((r) => r.outcome === 'clean').length;
    if (struggledThemes.length === 0 && cleanCount > 0) {
      return {
        jp: '……文の流れがすごく自然。助詞も語尾もぶれてないよ。',
        en: `Clean Sentence Forge run (${cleanCount}/${reportItems.length} independent). Clause order and verb-final endings held steady.`,
      };
    }
    return {
      jp: '……惜しかった文は、助詞と最後の述語の形だけ見直せばすぐ伸びるよ。',
      en: `Completed ${reportItems.length} sentences (${cleanCount} independent). Focus areas from this run: ${struggledThemes.slice(0, 3).join(', ') || 'clause ordering'}.`,
    };
  }, [reportItems, struggledThemes]);

  return (
    <div className="min-h-screen bg-[#050506] text-white pb-16">
      <PracticeSessionHeader
        title="Sentence Forge"
        jpTitle="文構築道場"
        accentHex="#34d399"
        lumenBalance={phase === 'playing' ? lumenBank.balance : undefined}
        onBack={phase === 'playing' ? () => setPhase('setup') : onBack}
        backLabel={phase === 'playing' ? 'Setup' : 'Hub'}
        roundIndex={phase === 'playing' ? roundIdx : undefined}
        roundTotal={phase === 'playing' ? queue.length : undefined}
        score={phase === 'playing' ? score : undefined}
        streak={phase === 'playing' ? streak : undefined}
        showEnglish={showEnglish}
        onToggleEnglish={() => setShowEnglish((v) => !v)}
      />

      {phase === 'report' ? (
        <PracticeEndReport
          title="Sentence Forge Report"
          subtitle="Contextual Japanese sentence production & word-order mastery"
          accentHex="#34d399"
          totalRounds={reportItems.length}
          cleanCount={reportItems.filter((r) => r.outcome === 'clean').length}
          recoveredCount={reportItems.filter((r) => r.outcome === 'assisted' || r.outcome === 'recovered').length}
          practiceCount={reportItems.filter((r) => r.outcome === 'practice').length}
          missedCount={reportItems.filter((r) => r.outcome === 'missed').length}
          totalScore={score}
          lumenEarned={sessionEarned}
          lumenSpent={sessionSpent}
          airiSummaryJp={airiSessionSummary.jp}
          airiSummaryEn={airiSessionSummary.en}
          items={reportItems}
          onPlayAgain={() => setPhase('setup')}
          onPracticeMissed={missedRounds.length > 0 ? () => startSession(missedRounds) : undefined}
          onReturnHub={onBack}
        />
      ) : phase === 'setup' ? (
        <div
          data-testid="sentence-forge-setup"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up"
        >
          <div className="rounded-[20px] border border-white/[0.10] bg-[#090b10]/95 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-emerald-300">
                  <Layers className="w-3.5 h-3.5" />
                  Standalone Practice Game · 70 Authored Challenges
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                  Build Natural Japanese Sentences
                </h2>
                <p className="text-sm text-[#9aa5ba] mt-1 max-w-2xl">
                  Turn real everyday situations into natural Japanese using word tiles or free typing.
                  Valid alternate phrasing, kana variants, and natural clause orders are accepted and explained.
                </p>
              </div>
              <div className="rounded-[12px] border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 font-mono text-xs text-emerald-200">
                Solved: <span className="font-bold text-white">{conjSummary.sentencesSolved}</span> /{' '}
                {SENTENCE_FORGE_CHALLENGES.length}
              </div>
            </div>

            {/* Focus Band */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                1. Sentence Focus &amp; Difficulty Band
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {(
                  [
                    { id: 'all', label: 'Adaptive Mix' },
                    { id: 'Foundation', label: 'Foundation' },
                    { id: 'Everyday', label: 'Everyday' },
                    { id: 'Social', label: 'Social' },
                    { id: 'Media/Advanced', label: 'Media / Adv' },
                    { id: 'sandbox', label: 'Word Order (16)' },
                  ] as Array<{ id: FocusOption; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`sf-focus-${opt.id}`}
                    onClick={() => {
                      playSound('uiClick');
                      setFocus(opt.id);
                    }}
                    className={`px-3 py-2.5 rounded-[10px] border text-xs font-semibold cursor-pointer transition-all ${
                      focus === opt.id
                        ? 'bg-emerald-500/18 border-emerald-400/65 text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  2. Session Length
                </div>
                <div className="flex flex-wrap gap-2">
                  {[5, 8, 12, 16].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRoundCount(n)}
                      className={`px-3.5 py-2 rounded-[9px] font-mono text-xs border cursor-pointer ${
                        roundCount === n
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-white/[0.03] border-white/[0.09] text-[#cbd5e1]'
                      }`}
                    >
                      {n} Rounds
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  3. Default Input Mode
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPreferTyping(false)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-xs font-semibold cursor-pointer ${
                      !preferTyping
                        ? 'bg-emerald-500/18 border-emerald-400/60 text-white'
                        : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Word Tiles (Switchable)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreferTyping(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-xs font-semibold cursor-pointer ${
                      preferTyping
                        ? 'bg-[#38bdf8]/18 border-[#38bdf8]/60 text-white'
                        : 'bg-white/[0.03] border-white/[0.09] text-[#9aa5ba]'
                    }`}
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    Free Japanese Typing (+Bonus)
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-[#9aa5ba]">
                Session Lumen: starts fresh each session · +2 per clean sentence · Connected to Living Progress &amp; Ledger
              </div>
              <button
                type="button"
                data-testid="sentence-forge-start-btn"
                onClick={() => startSession()}
                style={{
                  background: 'linear-gradient(135deg, #059669 0%, #34d399 100%)',
                }}
                className="px-6 py-3 rounded-[12px] font-bold text-sm text-[#031a12] hover:brightness-110 inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Launch Sentence Forge ({roundCount} Rounds) →</span>
              </button>
            </div>
          </div>
        </div>
      ) : currentRound ? (
        <div
          data-testid="sentence-forge-arena"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5 animate-fade-up"
        >
          {adaptiveNote && (
            <div
              data-testid="sf-adaptive-note"
              className="rounded-[11px] border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2 text-xs text-emerald-200 flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{adaptiveNote}</span>
            </div>
          )}

          {/* Prompt Situation Card */}
          <div className="rounded-[18px] border border-white/[0.10] bg-gradient-to-b from-[#0c1218] to-[#07080c] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border border-emerald-400/40 bg-emerald-500/15 text-emerald-200">
                {currentRound.kind === 'forge'
                  ? `${currentRound.challenge.band} · ${currentRound.challenge.register}`
                  : 'Word-Order Sandbox'}
              </span>
              <button
                type="button"
                data-testid="sf-toggle-input-mode"
                onClick={() => setUseTypingNow((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[11px] font-mono text-[#cbd5e1] cursor-pointer"
              >
                {useTypingNow ? <Layers className="w-3 h-3" /> : <Keyboard className="w-3 h-3" />}
                <span>{useTypingNow ? 'Switch to Word Tiles' : 'Switch to Typing'}</span>
              </button>
            </div>

            {currentRound.kind === 'forge' ? (
              <div className="space-y-1.5">
                <div className="text-xs font-[var(--font-jp)] text-[#7dd3fc]" lang="ja">
                  {currentRound.challenge.situationJp}
                </div>
                {showEnglish && (
                  <div className="text-xs text-[#9aa5ba]">{currentRound.challenge.situationEn}</div>
                )}
                <h2 className="text-lg sm:text-xl font-bold text-white pt-1">
                  {showEnglish
                    ? currentRound.challenge.promptEn
                    : currentRound.challenge.promptJp}
                </h2>
                {showEnglish && (
                  <div className="text-xs font-[var(--font-jp)] text-[#cbd5e1]" lang="ja">
                    {currentRound.challenge.promptJp}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1.5" data-testid="sf-sandbox-prompt">
                {showEnglish ? (
                  <>
                    <div className="text-xs font-mono text-[#7dd3fc]">
                      Arrange the Japanese sentence in natural predicate-final order
                    </div>
                    <h2 className="text-xl font-bold text-white">“{currentRound.puzzle.en}”</h2>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-[var(--font-jp)] text-[#7dd3fc]" lang="ja">
                      日本語のみチャレンジ・語順を組み立てよう
                    </div>
                    <h2 className="text-xl font-bold font-[var(--font-jp)] text-white" lang="ja">
                      下のパーツを自然な日本語の語順に並べて文を完成させてください。
                    </h2>
                  </>
                )}
              </div>
            )}

            {revealedHints.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                {revealedHints.map((h, i) => (
                  <div
                    key={i}
                    data-testid="sf-revealed-hint"
                    className="rounded-[10px] border border-[#38bdf8]/30 bg-[#38bdf8]/10 px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-[10px] uppercase text-[#7dd3fc] mr-2">
                      {h.title}:
                    </span>
                    <span className="text-[#e2e8f0]">{h.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Assembly or Typing Area */}
          <div className="rounded-[16px] border border-white/[0.10] bg-[#090b10]/95 p-5 space-y-4">
            {useTypingNow ? (
              <form onSubmit={handleCheck} className="space-y-3">
                <input
                  type="text"
                  data-testid="sf-typing-input"
                  autoFocus
                  disabled={Boolean(resolved)}
                  value={typedDraft}
                  onChange={(e) => setTypedDraft(e.target.value)}
                  placeholder="Type your Japanese sentence (IME kanji/kana or romaji)..."
                  className="w-full px-4 py-3.5 rounded-[11px] bg-black/60 border border-white/[0.15] text-base font-[var(--font-jp)] text-white placeholder-[#64748b] focus:outline-none focus:border-emerald-400"
                />
                {!resolved && (
                  <button
                    type="submit"
                    data-testid="sf-submit-btn"
                    disabled={!typedDraft.trim()}
                    className="px-5 py-2.5 rounded-[10px] font-bold text-xs bg-emerald-400 text-[#041a12] disabled:opacity-40 cursor-pointer"
                  >
                    Check Sentence
                  </button>
                )}
              </form>
            ) : (
              <div className="space-y-4">
                <div
                  data-testid="sf-tile-tray"
                  className="min-h-[58px] rounded-[12px] border border-dashed border-white/[0.18] bg-black/50 p-3 flex flex-wrap items-center gap-2"
                >
                  {pickedIndices.length === 0 ? (
                    <span className="text-xs text-[#64748b]">
                      Tap the Japanese chunks below in order...
                    </span>
                  ) : (
                    pickedIndices.map((tokIdx, pos) => (
                      <button
                        key={`${tokIdx}_${pos}`}
                        type="button"
                        disabled={Boolean(resolved)}
                        onClick={() =>
                          setPickedIndices((prev) => prev.filter((_, i) => i !== pos))
                        }
                        className="px-3.5 py-1.5 rounded-[9px] border border-emerald-400/55 bg-emerald-500/18 text-sm font-[var(--font-jp)] font-semibold text-white cursor-pointer"
                        lang="ja"
                      >
                        {currentRound.shuffledTokens[tokIdx]}
                      </button>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {currentRound.shuffledTokens.map((tok, idx) => {
                    const used = pickedIndices.includes(idx);
                    return (
                      <button
                        key={`${tok}_${idx}`}
                        type="button"
                        data-testid={`sf-tile-${idx}`}
                        disabled={Boolean(resolved) || used}
                        onClick={() => {
                          playSound('uiClick');
                          setPickedIndices((prev) => [...prev, idx]);
                        }}
                        className="px-3.5 py-2 rounded-[10px] border border-white/[0.12] bg-white/[0.04] hover:border-emerald-400/55 hover:bg-white/[0.08] text-sm font-[var(--font-jp)] text-white disabled:opacity-30 cursor-pointer"
                        lang="ja"
                      >
                        {tok}
                      </button>
                    );
                  })}
                </div>

                {!resolved && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="sf-submit-btn"
                      disabled={pickedIndices.length === 0}
                      onClick={() => handleCheck()}
                      className="px-5 py-2.5 rounded-[10px] font-bold text-xs bg-emerald-400 text-[#041a12] disabled:opacity-40 cursor-pointer"
                    >
                      Verify Sentence
                    </button>
                    {pickedIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPickedIndices([])}
                        className="px-3 py-2 rounded-[10px] border border-white/[0.10] text-xs text-[#9aa5ba] hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Post-Round Feedback with Faithful English Translation */}
          {resolved && (
            <div
              data-testid="sf-feedback-card"
              className={`rounded-[16px] border p-5 space-y-3 ${
                resolved.correct
                  ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-50'
                  : 'bg-rose-950/55 border-rose-400/45 text-rose-50'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 flex-1 min-w-[220px]">
                  <div className="inline-flex items-center gap-1.5 font-bold text-sm">
                    {resolved.correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-300" />
                    )}
                    <span>{resolved.canonicalLabel}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="font-[var(--font-jp)] text-base font-bold text-white" lang="ja">
                      {resolved.modelJp}
                    </span>
                    {isJapaneseSpeechSupported() && (
                      <button
                        type="button"
                        onClick={() => speakJapanese(resolved.modelJp, { speechKind: 'sentence' })}
                        className="p-1.5 rounded-full bg-white/[0.10] hover:bg-white/[0.18] text-[#7dd3fc] cursor-pointer"
                        title="Listen to model sentence"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {showEnglish && (
                    <div className="text-xs text-[#bae6fd] font-medium">
                      English: “{resolved.modelEn}”
                    </div>
                  )}
                  <p className="text-xs leading-relaxed text-[#e2e8f0]">
                    {showEnglish ? resolved.feedbackEn : resolved.feedbackJp}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="sf-next-btn"
                  onClick={handleNext}
                  className="px-4 py-2.5 rounded-[10px] font-bold text-xs bg-white text-black hover:bg-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span>{roundIdx + 1 >= queue.length ? 'Finish Report' : 'Next Sentence'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {!resolved && (
            <UniversalLumenShopBar
              balance={lumenBank.balance}
              hints={UNIVERSAL_LUMEN_SCHEDULES.sentence_forge.hints}
              usedHintIds={usedHintIds}
              deltaBanner={deltaBanner}
              onPurchaseHint={handlePurchaseHint}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
