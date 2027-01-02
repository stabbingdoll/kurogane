import React, { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { ArrowRight, CheckCircle2, Compass, Sparkles, Volume2, XCircle } from 'lucide-react';
import {
  PARTICLE_LESSONS,
  PARTICLE_VERB_CONTRASTS,
  type ContrastSentencePair,
} from '../data/livingGrammarData';
import {
  classifyGrammarPracticeAttempt,
  getTopGrammarWeaknesses,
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
import { isJapaneseSpeechSupported, speakJapanese } from '../utils/japaneseSpeech';
import {
  PracticeEndReport,
  PracticeSessionHeader,
  type PracticeEndReportItem,
} from './ui/PracticeSessionShell';
import { UniversalLumenShopBar } from './ui/UniversalLumenShopBar';

export interface ParticleGrammarArenaProps {
  save: PlayerSaveData;
  update: Dispatch<SetStateAction<PlayerSaveData>>;
  onBack: () => void;
}

interface ParticleRoundItem {
  id: string;
  quizId: string;
  kind: 'lesson' | 'contrast';
  trapTag: string;
  title: string;
  /** Instructional prompt or scenario cue */
  promptEn: string;
  /** Actual natural English translation of the full Japanese sentence */
  translationEn: string;
  beforeJp: string;
  afterJp: string;
  fullJp: string;
  options: string[];
  answer: string;
  roleHintEn: string;
  trapContrastEn: string;
  explanationEn: string;
}

type ParticleFocus = 'adaptive' | 'lessons' | 'contrasts';

function buildAllParticleItems(): ParticleRoundItem[] {
  const list: ParticleRoundItem[] = [];
  for (let i = 0; i < PARTICLE_LESSONS.length; i++) {
    const lesson = PARTICLE_LESSONS[i];
    if (!lesson.quiz) continue;
    list.push({
      id: `pl_${i}_${lesson.particle}`,
      quizId: `pl:${lesson.particle}`,
      kind: 'lesson',
      trapTag: lesson.trapTag ?? 'particle_wa_ga',
      title: `${lesson.particle} · ${lesson.spoken}`,
      promptEn: lesson.quiz.promptEn,
      translationEn: lesson.quiz.translationEn ?? '',
      beforeJp: lesson.quiz.before,
      afterJp: lesson.quiz.after,
      fullJp: `${lesson.quiz.before}${lesson.quiz.answer}${lesson.quiz.after}`,
      options: lesson.quiz.options,
      answer: lesson.quiz.answer,
      roleHintEn: lesson.coreSense,
      trapContrastEn: lesson.visualAnalogy,
      explanationEn: lesson.quiz.explain,
    });
  }

  for (const grp of PARTICLE_VERB_CONTRASTS) {
    const poolParticles = Array.from(
      new Set([...grp.pairs.map((p) => p.particle), 'は', 'が', 'を', 'に', 'で'])
    );
    for (const pair of grp.pairs as ContrastSentencePair[]) {
      const distractors = poolParticles.filter((p) => p !== pair.particle).slice(0, 3);
      list.push({
        id: `pvc_${pair.id}`,
        quizId: `pvc:${pair.id}`,
        kind: 'contrast',
        trapTag: grp.trapTag ?? 'particle_verb_contrast',
        title: grp.title,
        promptEn: pair.fullEn,
        translationEn: pair.fullEn,
        beforeJp: pair.anchor,
        afterJp: pair.verb,
        fullJp: pair.fullJp,
        options: shuffleArray([pair.particle, ...distractors]),
        answer: pair.particle,
        roleHintEn: `Verb 「${pair.verb}」 (${pair.verbEn}) expects "${pair.particleEn}".`,
        trapContrastEn: grp.summary,
        explanationEn: pair.whyShort,
      });
    }
  }
  return list;
}

/**
 * Extracted Standalone Particle & Grammar Arena (Point 08).
 * Reuses Living Japanese's PARTICLE_LESSONS (18) and PARTICLE_VERB_CONTRASTS (15+),
 * adaptive weak-trap prioritization, `recordGrammarPractice`, default-ON contextual
 * English explanations, and Universal Lumen hints + supernova bursts.
 */
export function ParticleGrammarArena({
  save,
  update,
  onBack,
}: ParticleGrammarArenaProps) {
  const [focus, setFocus] = useState<ParticleFocus>('adaptive');
  const [roundCount, setRoundCount] = useState<number>(10);
  const [showEnglish, setShowEnglish] = useState<boolean>(true);

  const [phase, setPhase] = useState<'setup' | 'playing' | 'report'>('setup');
  const [sessionId, setSessionId] = useState<string>(() => `pa_${Date.now()}`);
  const [lumenBank, setLumenBank] = useState<SessionLumenBank>(() =>
    createSessionLumenBank({ modeId: 'particle_arena', roundCount: 10 })
  );
  const [queue, setQueue] = useState<ParticleRoundItem[]>([]);
  const [candidatePool, setCandidatePool] = useState<ParticleRoundItem[]>([]);
  const [adaptiveNote, setAdaptiveNote] = useState<string | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionEarned, setSessionEarned] = useState(0);
  const [sessionSpent, setSessionSpent] = useState(0);
  const [deltaBanner, setDeltaBanner] = useState<{ delta: number; label: string; key: number } | null>(null);
  const [reportItems, setReportItems] = useState<PracticeEndReportItem[]>([]);
  const [missedItems, setMissedItems] = useState<ParticleRoundItem[]>([]);
  const [struggledTraps, setStruggledTraps] = useState<string[]>([]);

  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [eliminated, setEliminated] = useState<string[]>([]);
  const [usedHintIds, setUsedHintIds] = useState<Set<string>>(new Set());
  const [revealedHints, setRevealedHints] = useState<Array<{ title: string; text: string }>>([]);
  const [roundStartTs, setRoundStartTs] = useState(() => Date.now());
  const [resolved, setResolved] = useState<{
    correct: boolean;
    clean: boolean;
    points: number;
    canonicalLabel: string;
  } | null>(null);

  const allItems = useMemo(() => buildAllParticleItems(), []);
  const topWeakTraps = useMemo(() => getTopGrammarWeaknesses(save, 5), [save]);
  const clearedCount = Object.keys(save.living?.grammar?.quizzes ?? {}).length;

  const resetRound = () => {
    setWrongPicks([]);
    setEliminated([]);
    setUsedHintIds(new Set());
    setRevealedHints([]);
    setResolved(null);
    setRoundStartTs(Date.now());
  };

  const launch = (custom?: ParticleRoundItem[]) => {
    playSound('stageSelect');
    const weakTagSet = new Set(topWeakTraps.map((w) => w.tag));
    const clearedSet = new Set(Object.keys(save.living?.grammar?.quizzes ?? {}));
    const filtered = allItems.filter((item) =>
      focus === 'lessons'
        ? item.kind === 'lesson'
        : focus === 'contrasts'
          ? item.kind === 'contrast'
          : true
    );
    const scored = filtered.map((item) => {
      let prio = 50;
      if (weakTagSet.has(item.trapTag)) prio += 45;
      if (!clearedSet.has(item.quizId)) prio += 30;
      return { item, prio: prio + Math.random() * 14 };
    });
    scored.sort((a, b) => b.prio - a.prio);
    const pool = scored.map((s) => ({
      ...s.item,
      options: shuffleArray([...s.item.options]),
    }));

    const rawBuilt =
      custom && custom.length > 0
        ? custom.map((c) => ({ ...c, options: shuffleArray([...c.options]) }))
        : pool.slice(0, Math.min(roundCount, pool.length));
    const built = dedupePracticeQueue(rawBuilt, (q) => q.quizId);
    if (built.length === 0) return;

    const unfamiliarCount = built.reduce(
      (acc, q) => acc + (!clearedSet.has(q.quizId) || weakTagSet.has(q.trapTag) ? 1 : 0),
      0
    );
    const unfamiliarRatio = unfamiliarCount / Math.max(1, built.length);
    const newSessionId = `pa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setSessionId(newSessionId);
    setLumenBank(
      createSessionLumenBank({
        modeId: 'particle_arena',
        roundCount: built.length,
        difficulty: focus,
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
    setMissedItems([]);
    setStruggledTraps([]);
    resetRound();
    setPhase('playing');
  };

  const currentItem = queue[roundIdx] ?? null;

  const adaptUpcomingTrap = (item: ParticleRoundItem) => {
    setStruggledTraps((prev) => Array.from(new Set([...prev, item.title])));
    const adapted = adaptPracticeQueue({
      queue,
      currentIndex: roundIdx,
      candidatePool,
      getKey: (q) => q.quizId,
      matchesFocus: (cand) => cand.trapTag === item.trapTag,
      transformReplacement: (cand) => ({ ...cand, options: shuffleArray([...cand.options]) }),
    });
    if (adapted.replaced) {
      setQueue(adapted.queue);
      setAdaptiveNote(`AI.RI adapted next round to reinforce ${item.title}`);
    }
  };

  const handlePick = (opt: string) => {
    if (!currentItem || resolved || wrongPicks.includes(opt) || eliminated.includes(opt)) return;
    const nowTs = Date.now();
    const elapsedMs = Math.max(500, nowTs - roundStartTs);
    const attemptId = `${sessionId}:r${roundIdx}:${currentItem.quizId}`;

    if (opt === currentItem.answer) {
      const assisted = usedHintIds.size > 0;
      const cls = classifyGrammarPracticeAttempt(save, {
        kind: 'quiz',
        id: currentItem.quizId,
        correct: true,
        wrongAttempts: wrongPicks.length,
        assisted,
        now: nowTs,
      });
      const isIndependentClean = cls.isIndependentClean;
      const isRepeat = cls.kind === 'practice_repeat';
      const nextStreak = isIndependentClean ? streak + 1 : streak;
      const pts = isIndependentClean ? 105 : isRepeat ? 35 : 65;
      const canonicalLabel =
        cls.kind === 'delayed_clean'
          ? 'Delayed Recall Clear'
          : isIndependentClean
            ? 'Clean Mastery'
            : isRepeat
              ? 'Practice Repeat (already cleared recently)'
              : cls.kind === 'recovered'
                ? 'Recovered after Miss'
                : 'Assisted Clear';

      setScore((s) => s + pts);
      setStreak(nextStreak);
      setResolved({ correct: true, clean: isIndependentClean, points: pts, canonicalLabel });
      playSound('correct');
      if (isJapaneseSpeechSupported()) {
        speakJapanese(currentItem.fullJp, { speechKind: 'sentence' });
      }

      update((prev) =>
        recordGrammarPractice(prev, {
          kind: 'quiz',
          id: currentItem.quizId,
          trapTag: currentItem.trapTag,
          correct: true,
          wrongAttempts: wrongPicks.length,
          assisted,
          aidsUsed: Array.from(usedHintIds),
          elapsedMs,
          attemptId,
          now: nowTs,
        }).save
      );

      const sched = UNIVERSAL_LUMEN_SCHEDULES.particle_arena;
      if (isIndependentClean) {
        const bonus = nextStreak > 0 && nextStreak % sched.streakBonusEvery === 0 ? sched.streakBonusAmount : 0;
        const amt = sched.cleanReward + bonus;
        const res = earnSessionLumen(lumenBank, {
          amount: amt,
          txId: `pa_earn_${attemptId}`,
        });
        setLumenBank(res.bank);
        if (res.delta > 0) {
          setSessionEarned((e) => e + res.delta);
          setDeltaBanner({ delta: res.delta, label: bonus > 0 ? 'Streak' : 'Clean', key: nowTs });
        }
        setAdaptiveNote(null);
      } else if (!isRepeat) {
        adaptUpcomingTrap(currentItem);
      }

      setReportItems((prev) => [
        ...prev,
        {
          id: `${attemptId}_${prev.length}`,
          promptJp: `${currentItem.beforeJp} [ _ ] ${currentItem.afterJp}`,
          answerJp: currentItem.fullJp,
          english: currentItem.translationEn || currentItem.promptEn,
          note: isRepeat
            ? `${currentItem.explanationEn} (Practice repeat within 18h window — no duplicate mastery or Lumen)`
            : currentItem.explanationEn,
          outcome: isIndependentClean
            ? 'clean'
            : isRepeat
              ? 'practice'
              : assisted
                ? 'assisted'
                : 'recovered',
        },
      ]);
      return;
    }

    const nextWrong = [...wrongPicks, opt];
    setWrongPicks(nextWrong);
    playSound('wrong');
    if (nextWrong.length >= 2) {
      setStreak(0);
      setResolved({ correct: false, clean: false, points: 0, canonicalLabel: 'Missed Trap' });
      setMissedItems((prev) => [...prev, currentItem]);
      // Record failed attempt honestly into grammarWeaknesses and ledger
      update((prev) =>
        recordGrammarPractice(prev, {
          kind: 'quiz',
          id: currentItem.quizId,
          trapTag: currentItem.trapTag,
          correct: false,
          wrongAttempts: nextWrong.length,
          assisted: usedHintIds.size > 0,
          aidsUsed: Array.from(usedHintIds),
          elapsedMs,
          attemptId,
          now: nowTs,
        }).save
      );
      adaptUpcomingTrap(currentItem);
      setReportItems((prev) => [
        ...prev,
        {
          id: `${attemptId}_${prev.length}`,
          promptJp: `${currentItem.beforeJp} [ _ ] ${currentItem.afterJp}`,
          answerJp: currentItem.fullJp,
          english: currentItem.translationEn || currentItem.promptEn,
          note: currentItem.explanationEn,
          outcome: 'missed',
        },
      ]);
    }
  };

  const handlePurchaseHint = (hint: UniversalLumenHintSpec): boolean => {
    if (!currentItem || resolved || usedHintIds.has(hint.id)) return false;
    const txId = `${sessionId}:r${roundIdx}:hint:${hint.id}`;
    const spent = spendSessionLumen(lumenBank, { amount: hint.cost, txId });
    if (!spent.ok) return false;
    setLumenBank(spent.bank);
    setSessionSpent((s) => s + hint.cost);
    setDeltaBanner({ delta: -hint.cost, label: hint.shortLabel, key: Date.now() });
    const nextUsed = new Set(usedHintIds);
    nextUsed.add(hint.id);
    setUsedHintIds(nextUsed);

    if (hint.id === 'part_role') {
      setRevealedHints((prev) => [...prev, { title: 'Particle Role', text: currentItem.roleHintEn }]);
    } else if (hint.id === 'part_contrast') {
      setRevealedHints((prev) => [
        ...prev,
        { title: 'Contrast Guard', text: currentItem.trapContrastEn },
      ]);
    } else {
      const decoys = currentItem.options
        .filter((o) => o !== currentItem.answer && !wrongPicks.includes(o))
        .slice(0, 2);
      setEliminated((prev) => Array.from(new Set([...prev, ...decoys])));
      setRevealedHints((prev) => [
        ...prev,
        { title: 'Decoys Removed', text: `Cleared ${decoys.length} incorrect particle option(s).` },
      ]);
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
    resetRound();
  };

  const airiSessionSummary = useMemo(() => {
    const cleanCount = reportItems.filter((r) => r.outcome === 'clean').length;
    if (struggledTraps.length === 0 && cleanCount > 0) {
      return {
        jp: '……助詞の選び方に迷いがなかったね。文の骨組みが見えてる。',
        en: `Sharp particle precision (${cleanCount}/${reportItems.length} clean). Every tested particle paired accurately with its predicate.`,
      };
    }
    return {
      jp: '……つまずいた助詞は動詞とセットで覚えると崩れないよ。',
      en: `Completed ${reportItems.length} particle rounds (${cleanCount} clean). Main contrasts to reinforce: ${struggledTraps.slice(0, 3).join(', ') || 'verb-particle pairings'}.`,
    };
  }, [reportItems, struggledTraps]);

  return (
    <div className="min-h-screen bg-[#050506] text-white pb-16">
      <PracticeSessionHeader
        title="Particle & Grammar Arena"
        jpTitle="助詞・文法道場"
        accentHex="#f59e0b"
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
          title="Particle & Grammar Report"
          subtitle="High-precision Japanese particle discrimination and verb pairing"
          accentHex="#f59e0b"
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
          onPracticeMissed={missedItems.length > 0 ? () => launch(missedItems) : undefined}
          onReturnHub={onBack}
        />
      ) : phase === 'setup' ? (
        <div
          data-testid="particle-arena-setup"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up"
        >
          <div className="rounded-[20px] border border-white/[0.10] bg-[#090b10]/95 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-amber-300">
                  <Compass className="w-3.5 h-3.5" />
                  Standalone Practice Game · {allItems.length} Curated Traps
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                  Master Particles &amp; Verb Pairings
                </h2>
                <p className="text-sm text-[#9aa5ba] mt-1 max-w-2xl">
                  Train the real decision points that make Japanese sound natural: は vs が, に vs で,
                  しか vs だけ, and verb-specific particle frames.
                </p>
              </div>
              <div className="rounded-[12px] border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 font-mono text-xs text-amber-200">
                Verified Checks: <span className="font-bold text-white">{clearedCount}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: 'adaptive' as const,
                    title: 'Adaptive Weak Traps',
                    desc: 'Prioritizes your active grammar weaknesses and unsolved contrasts.',
                  },
                  {
                    id: 'lessons' as const,
                    title: 'Particle Compass (18)',
                    desc: 'Core particle pairs: は/が, に/で, しか/だけ, へ/に, より/ほど.',
                  },
                  {
                    id: 'contrasts' as const,
                    title: 'Verb × Particle Pairs',
                    desc: 'Same noun, different verb -> see how particle shifts meaning.',
                  },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`pa-focus-${opt.id}`}
                  onClick={() => setFocus(opt.id)}
                  className={`rounded-[12px] p-3.5 text-left border cursor-pointer transition-all ${
                    focus === opt.id
                      ? 'bg-amber-500/16 border-amber-400/65 text-white'
                      : 'bg-white/[0.025] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                  }`}
                >
                  <div className="text-xs font-bold text-white">{opt.title}</div>
                  <p className="text-[11px] text-[#8f99ad] mt-1">{opt.desc}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
              <div className="flex items-center gap-2">
                {[6, 10, 14].map((n) => (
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
              <button
                type="button"
                data-testid="particle-arena-start-btn"
                onClick={() => launch()}
                style={{
                  background: 'linear-gradient(135deg, #d97706 0%, #fbbf24 100%)',
                }}
                className="px-6 py-3 rounded-[12px] font-bold text-sm text-[#1a0f02] hover:brightness-110 inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Start Particle Arena ({roundCount} Rounds) →</span>
              </button>
            </div>
          </div>
        </div>
      ) : currentItem ? (
        <div
          data-testid="particle-arena-live"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5 animate-fade-up"
        >
          {adaptiveNote && (
            <div
              data-testid="pa-adaptive-note"
              className="rounded-[11px] border border-amber-400/35 bg-amber-500/12 px-3.5 py-2 text-xs text-amber-200 flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{adaptiveNote}</span>
            </div>
          )}

          <div className="rounded-[18px] border border-white/[0.10] bg-gradient-to-b from-[#13100a] to-[#07080c] p-6 sm:p-7 space-y-4">
            <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-amber-300">
              {currentItem.title}
            </div>

            {showEnglish && (
              <p className="text-sm sm:text-base text-[#cbd5e1] font-medium">
                {currentItem.promptEn}
              </p>
            )}

            <div
              className="py-4 px-5 rounded-[14px] bg-black/50 border border-white/[0.08] text-2xl sm:text-3xl font-[var(--font-jp)] font-bold text-white flex flex-wrap items-center justify-center gap-2"
              lang="ja"
            >
              <span>{currentItem.beforeJp}</span>
              <span
                className={`inline-flex items-center justify-center min-w-[3.2rem] px-3 py-1 rounded-[10px] border-2 ${
                  resolved
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                }`}
              >
                {resolved ? currentItem.answer : '？'}
              </span>
              <span>{currentItem.afterJp}</span>
            </div>

            {revealedHints.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {revealedHints.map((h, i) => (
                  <div
                    key={i}
                    data-testid="pa-revealed-hint"
                    className="rounded-[10px] border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-[10px] uppercase text-amber-200 mr-2">
                      {h.title}:
                    </span>
                    <span className="text-[#f1f5f9]">{h.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {currentItem.options.map((opt) => {
              const isWrong = wrongPicks.includes(opt);
              const isElim = eliminated.includes(opt);
              const isRight = resolved && opt === currentItem.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  data-testid={`pa-opt-${opt}`}
                  disabled={Boolean(resolved) || isWrong || isElim}
                  onClick={() => handlePick(opt)}
                  className={`py-4 px-3 rounded-[13px] border text-xl font-[var(--font-jp)] font-bold transition-all cursor-pointer disabled:cursor-default ${
                    isRight
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : isWrong
                        ? 'bg-rose-500/15 border-rose-400/50 text-rose-300 opacity-55'
                        : isElim
                          ? 'bg-white/[0.01] border-white/[0.05] text-[#475569] opacity-25'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.12] hover:border-amber-400/60 text-white'
                  }`}
                  lang="ja"
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {resolved && (
            <div
              data-testid="pa-feedback-card"
              className={`rounded-[15px] border p-4 flex flex-wrap items-center justify-between gap-3 ${
                resolved.correct
                  ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-50'
                  : 'bg-rose-950/55 border-rose-400/45 text-rose-50'
              }`}
            >
              <div className="space-y-1 flex-1 min-w-[220px]">
                <div className="flex items-center gap-2 font-bold text-sm">
                  {resolved.correct ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-300" />
                  )}
                  <span lang="ja">{currentItem.fullJp}</span>
                  {isJapaneseSpeechSupported() && (
                    <button
                      type="button"
                      onClick={() => speakJapanese(currentItem.fullJp, { speechKind: 'sentence' })}
                      className="p-1 rounded-full bg-white/[0.10] text-[#7dd3fc] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-[11px] font-mono text-amber-200">
                  {resolved.canonicalLabel} {resolved.points > 0 ? `(+${resolved.points} pts)` : ''}
                </div>
                {showEnglish && currentItem.translationEn && (
                  <div className="text-xs text-[#bae6fd]" data-testid="pa-translation-line">
                    Translation: “{currentItem.translationEn}”
                  </div>
                )}
                {showEnglish &&
                  currentItem.kind === 'lesson' &&
                  currentItem.promptEn &&
                  currentItem.promptEn !== currentItem.translationEn && (
                    <div className="text-[11px] text-[#9aa5ba]">
                      Task: {currentItem.promptEn}
                    </div>
                  )}
                <p className="text-xs leading-relaxed text-[#e2e8f0]">{currentItem.explanationEn}</p>
              </div>
              <button
                type="button"
                data-testid="pa-next-btn"
                onClick={handleNext}
                className="px-4 py-2.5 rounded-[10px] font-bold text-xs bg-white text-black hover:bg-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>{roundIdx + 1 >= queue.length ? 'Finish Report' : 'Next Trap'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!resolved && (
            <UniversalLumenShopBar
              balance={lumenBank.balance}
              hints={UNIVERSAL_LUMEN_SCHEDULES.particle_arena.hints}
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
