import React, { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Sparkles, Volume2, XCircle } from 'lucide-react';
import { LIVING_SENSE_LEXICON, type LivingSenseEntry } from '../data/livingSenseLexicon';
import {
  classifySenseCheckAttempt,
  recordSenseCheck,
} from '../engine/livingJapanese';
import {
  buildSenseCheckQuestion,
  MULTI_SENSE_LEMMAS,
  type SenseCheckMode,
  type SenseCheckQuestion,
} from '../engine/livingSenseEngine';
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

export interface SenseNuanceArenaProps {
  save: PlayerSaveData;
  update: Dispatch<SetStateAction<PlayerSaveData>>;
  onBack: () => void;
}

type SenseFocusMode = 'adaptive' | 'multi_sense' | SenseCheckMode;

interface SenseRoundBundle {
  sense: LivingSenseEntry;
  question: SenseCheckQuestion;
}

/**
 * Extracted Standalone Sense & Nuance Drill Arena (Point 08).
 * Reuses Living Japanese's 127 authored LIVING_SENSE_LEXICON entries,
 * `buildSenseCheckQuestion`, and `recordSenseCheck` with Mode 1-caliber pacing,
 * Universal Lumen hints + supernova bursts, and rich contextual English glosses.
 */
export function SenseNuanceArena({
  save,
  update,
  onBack,
}: SenseNuanceArenaProps) {
  const [focus, setFocus] = useState<SenseFocusMode>('adaptive');
  const [roundCount, setRoundCount] = useState<number>(8);
  const [showEnglish, setShowEnglish] = useState<boolean>(true);

  const [phase, setPhase] = useState<'setup' | 'playing' | 'report'>('setup');
  const [sessionId, setSessionId] = useState<string>(() => `sn_${Date.now()}`);
  const [lumenBank, setLumenBank] = useState<SessionLumenBank>(() =>
    createSessionLumenBank({ modeId: 'sense_arena', roundCount: 8 })
  );
  const [queue, setQueue] = useState<SenseRoundBundle[]>([]);
  const [candidatePool, setCandidatePool] = useState<SenseRoundBundle[]>([]);
  const [adaptiveNote, setAdaptiveNote] = useState<string | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionEarned, setSessionEarned] = useState(0);
  const [sessionSpent, setSessionSpent] = useState(0);
  const [deltaBanner, setDeltaBanner] = useState<{ delta: number; label: string; key: number } | null>(null);
  const [reportItems, setReportItems] = useState<PracticeEndReportItem[]>([]);
  const [missedBundles, setMissedBundles] = useState<SenseRoundBundle[]>([]);
  const [struggledSenses, setStruggledSenses] = useState<string[]>([]);

  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [usedHintIds, setUsedHintIds] = useState<Set<string>>(new Set());
  const [revealedHints, setRevealedHints] = useState<Array<{ title: string; text: string }>>([]);
  const [roundStartTs, setRoundStartTs] = useState(() => Date.now());
  const [resolved, setResolved] = useState<{
    correct: boolean;
    clean: boolean;
    points: number;
    canonicalLabel: string;
  } | null>(null);

  const learnedSenses = save.living?.learnedSenses ?? {};
  const verifiedCount = useMemo(
    () => Object.values(learnedSenses).filter((v) => v.cleanPasses > 0).length,
    [learnedSenses]
  );

  const resetRound = () => {
    setPickedOptionId(null);
    setEliminatedIds([]);
    setUsedHintIds(new Set());
    setRevealedHints([]);
    setResolved(null);
    setRoundStartTs(Date.now());
  };

  const launch = (custom?: SenseRoundBundle[]) => {
    playSound('stageSelect');
    const poolBase =
      focus === 'multi_sense'
        ? LIVING_SENSE_LEXICON.filter((s) => MULTI_SENSE_LEMMAS.has(s.lemma))
        : LIVING_SENSE_LEXICON;
    const prio = (s: LivingSenseEntry): number => {
      const st = learnedSenses[s.senseId];
      if (st?.lastOutcome === 'failed' || st?.hasFailed) return 100;
      if (!st || st.cleanPasses === 0) return 75;
      const ageH = (Date.now() - st.lastSeen) / 3_600_000;
      return ageH >= 18 ? 60 : 15;
    };
    const ranked = shuffleArray([...poolBase]).sort((a, b) => prio(b) - prio(a));
    const modes: SenseCheckMode[] = ['context_register', 'collocation_particle', 'contrast_trap'];
    const allBundles: SenseRoundBundle[] = ranked.map((sense, i) => {
      const mode: SenseCheckMode =
        focus === 'context_register' ||
        focus === 'collocation_particle' ||
        focus === 'contrast_trap'
          ? focus
          : modes[i % modes.length];
      return {
        sense,
        question: buildSenseCheckQuestion(sense, mode, i + 1 + (Date.now() % 97)),
      };
    });

    const rawBuilt =
      custom && custom.length > 0
        ? custom
        : allBundles.slice(0, Math.min(roundCount, allBundles.length));
    const built = dedupePracticeQueue(rawBuilt, (b) => b.sense.senseId);
    if (built.length === 0) return;

    const unfamiliarCount = built.reduce((acc, b) => {
      const st = learnedSenses[b.sense.senseId];
      return acc + (!st || st.cleanPasses === 0 || st.hasFailed ? 1 : 0);
    }, 0);
    const unfamiliarRatio = unfamiliarCount / Math.max(1, built.length);
    const arenaDifficulty =
      focus === 'context_register'
        ? 'beginner'
        : focus === 'collocation_particle'
          ? 'intermediate'
          : focus === 'multi_sense' || focus === 'contrast_trap'
            ? 'advanced'
            : 'standard';

    const newSessionId = `sn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setSessionId(newSessionId);
    setLumenBank(
      createSessionLumenBank({
        modeId: 'sense_arena',
        roundCount: built.length,
        difficulty: arenaDifficulty,
        unfamiliarRatio,
      })
    );
    setCandidatePool(allBundles);
    setAdaptiveNote(null);
    setQueue(built);
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setSessionEarned(0);
    setSessionSpent(0);
    setDeltaBanner(null);
    setReportItems([]);
    setMissedBundles([]);
    setStruggledSenses([]);
    resetRound();
    setPhase('playing');
  };

  const current = queue[roundIdx] ?? null;

  const handleChooseOption = (optId: string) => {
    if (!current || resolved || eliminatedIds.includes(optId)) return;
    const chosen = current.question.options.find((o) => o.id === optId);
    if (!chosen) return;

    const nowTs = Date.now();
    const assisted = usedHintIds.size > 0;
    const isCorrect = chosen.isCorrect;
    const attemptId = `${sessionId}:r${roundIdx}:${current.sense.senseId}`;
    const cls = classifySenseCheckAttempt(save, {
      senseId: current.sense.senseId,
      now: nowTs,
      correct: isCorrect,
      assisted,
    });
    const isIndependentClean = cls.isIndependentClean;
    const isRepeat = cls.kind === 'practice_repeat';
    const nextStreak = isIndependentClean ? streak + 1 : isCorrect ? streak : 0;
    const pts = !isCorrect ? 0 : isIndependentClean ? 110 : isRepeat ? 40 : 70;
    const canonicalLabel = !isCorrect
      ? 'Missed Nuance'
      : cls.kind === 'delayed_clean'
        ? 'Delayed Recall Clear'
        : isIndependentClean
          ? 'Clean Mastery'
          : isRepeat
            ? 'Practice Repeat (already cleared recently)'
            : 'Assisted Clear';

    setPickedOptionId(optId);
    setScore((s) => s + pts);
    setStreak(nextStreak);
    setResolved({ correct: isCorrect, clean: isIndependentClean, points: pts, canonicalLabel });
    playSound(isCorrect ? 'correct' : 'wrong');

    if (isJapaneseSpeechSupported()) {
      speakJapanese(current.sense.lemma, { speechKind: 'isolated_vocab' });
    }

    update((prev) =>
      recordSenseCheck(prev, {
        senseId: current.sense.senseId,
        now: nowTs,
        correct: isCorrect,
        assisted,
        attemptId,
        aidsUsed: Array.from(usedHintIds),
        elapsedMs: Math.max(500, nowTs - roundStartTs),
        mode: current.question.mode,
        chosenDistractorSenseId: chosen.distractorSenseId,
      })
    );

    const sched = UNIVERSAL_LUMEN_SCHEDULES.sense_arena;
    if (isIndependentClean) {
      const bonus = nextStreak > 0 && nextStreak % sched.streakBonusEvery === 0 ? sched.streakBonusAmount : 0;
      const amt = sched.cleanReward + bonus;
      const res = earnSessionLumen(lumenBank, {
        amount: amt,
        txId: `sn_earn_${attemptId}`,
      });
      setLumenBank(res.bank);
      if (res.delta > 0) {
        setSessionEarned((e) => e + res.delta);
        setDeltaBanner({ delta: res.delta, label: bonus > 0 ? 'Streak' : 'Clean', key: nowTs });
      }
      setAdaptiveNote(null);
    } else if (!isCorrect || assisted) {
      const tag = `${current.sense.lemma} (${current.question.mode.replace('_', ' ')})`;
      setStruggledSenses((prev) => Array.from(new Set([...prev, tag])));
      if (!isCorrect) setMissedBundles((prev) => [...prev, current]);
      const adapted = adaptPracticeQueue({
        queue,
        currentIndex: roundIdx,
        candidatePool,
        getKey: (b) => b.sense.senseId,
        matchesFocus: (cand) =>
          cand.sense.lemma === current.sense.lemma ||
          cand.sense.grammarTags.some((t) => current.sense.grammarTags.includes(t)) ||
          cand.question.mode === current.question.mode,
      });
      if (adapted.replaced) {
        setQueue(adapted.queue);
        setAdaptiveNote(`AI.RI adapted next round to reinforce ${tag}`);
      }
    }

    setReportItems((prev) => [
      ...prev,
      {
        id: `${attemptId}_${prev.length}`,
        promptJp: `${current.sense.lemma} (${current.sense.reading})`,
        answerJp: current.sense.senseLabel,
        english: isRepeat
          ? `${current.sense.coreMeaning} · Practice repeat (already cleared recently)`
          : `${current.sense.coreMeaning} · ${current.sense.nuanceNote}`,
        outcome: !isCorrect
          ? 'missed'
          : isIndependentClean
            ? 'clean'
            : isRepeat
              ? 'practice'
              : assisted
                ? 'assisted'
                : 'recovered',
      },
    ]);
  };

  const handlePurchaseHint = (hint: UniversalLumenHintSpec): boolean => {
    if (!current || resolved || usedHintIds.has(hint.id)) return false;
    const txId = `${sessionId}:r${roundIdx}:hint:${hint.id}`;
    const spent = spendSessionLumen(lumenBank, { amount: hint.cost, txId });
    if (!spent.ok) return false;
    setLumenBank(spent.bank);
    setSessionSpent((s) => s + hint.cost);
    setDeltaBanner({ delta: -hint.cost, label: hint.shortLabel, key: Date.now() });
    const nextUsed = new Set(usedHintIds);
    nextUsed.add(hint.id);
    setUsedHintIds(nextUsed);

    if (hint.id === 'sense_register') {
      const ctx0 = current.sense.contexts[0];
      const jpRegister =
        ctx0?.register === 'formal'
          ? '丁寧・フォーマルな場面'
          : ctx0?.register === 'casual'
            ? 'くだけた日常会話'
            : '自然な日常表現';
      setRevealedHints((prev) => [
        ...prev,
        {
          title: showEnglish ? 'Register & Domain' : '場面・丁寧さ',
          text: showEnglish
            ? ctx0
              ? `Register: ${ctx0.register} · Medium: ${ctx0.medium}. ${current.question.hint}`
              : current.question.hint
            : `${jpRegister}で使われる「${current.sense.lemma}」`,
        },
      ]);
    } else if (hint.id === 'sense_collocation') {
      const col = current.sense.collocations[0];
      setRevealedHints((prev) => [
        ...prev,
        {
          title: showEnglish ? 'Natural Collocation' : '自然な組み合わせ',
          text: showEnglish
            ? col
              ? `Often pairs as: ${col.jp} (${col.en})`
              : current.sense.nuanceNote
            : col
              ? `例: 「${col.jp}」`
              : `「${current.sense.lemma}（${current.sense.reading}）」`,
        },
      ]);
    } else {
      const decoy = current.question.options.find(
        (o) => !o.isCorrect && !eliminatedIds.includes(o.id)
      );
      if (decoy) {
        setEliminatedIds((prev) => [...prev, decoy.id]);
        setRevealedHints((prev) => [
          ...prev,
          {
            title: showEnglish ? 'Decoy Cleared' : '選択肢を1つ除外',
            text: showEnglish ? 'Eliminated 1 incorrect nuance option.' : '不自然な選択肢を1つ消しました。',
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
    resetRound();
  };

  const airiSessionSummary = useMemo(() => {
    const cleanCount = reportItems.filter((r) => r.outcome === 'clean').length;
    if (struggledSenses.length === 0 && cleanCount > 0) {
      return {
        jp: '……細かいニュアンスまでちゃんと拾えてるね。自然な日本語に近づいてるよ。',
        en: `Clean Sense & Nuance run (${cleanCount}/${reportItems.length} independent). Register and collocation choices landed naturally.`,
      };
    }
    return {
      jp: '……似た言葉の使い分けは場面ごと覚えるのが一番早いよ。',
      en: `Completed ${reportItems.length} sense checks (${cleanCount} clean). Review focus: ${struggledSenses.slice(0, 3).join(', ') || 'context & collocations'}.`,
    };
  }, [reportItems, struggledSenses]);

  return (
    <div className="min-h-screen bg-[#050506] text-white pb-16">
      <PracticeSessionHeader
        title="Sense & Nuance Drill"
        jpTitle="語感・使い分け道場"
        accentHex="#c084fc"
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
          title="Sense & Nuance Report"
          subtitle="Contextual register, collocations, and multi-sense Japanese distinctions"
          accentHex="#c084fc"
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
          onPracticeMissed={missedBundles.length > 0 ? () => launch(missedBundles) : undefined}
          onReturnHub={onBack}
        />
      ) : phase === 'setup' ? (
        <div
          data-testid="sense-arena-setup"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up"
        >
          <div className="rounded-[20px] border border-white/[0.10] bg-[#090b10]/95 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-purple-300">
                  <BookOpen className="w-3.5 h-3.5" />
                  Standalone Practice Game · {LIVING_SENSE_LEXICON.length} Authored Senses
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                  Master Context, Register &amp; Real Nuance
                </h2>
                <p className="text-sm text-[#9aa5ba] mt-1 max-w-2xl">
                  Distinguish multi-sense Japanese words, natural collocations, and polite vs casual registers in real situations.
                </p>
              </div>
              <div className="rounded-[12px] border border-purple-400/30 bg-purple-500/10 px-3.5 py-2.5 font-mono text-xs text-purple-200">
                Verified: <span className="font-bold text-white">{verifiedCount}</span> /{' '}
                {LIVING_SENSE_LEXICON.length}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(
                [
                  { id: 'adaptive' as const, title: 'Adaptive Mix', desc: 'Balances register, collocation & contrast checks.' },
                  { id: 'multi_sense' as const, title: 'Multi-Sense Traps', desc: 'Same spelling, distinct meanings & contexts.' },
                  { id: 'context_register' as const, title: 'Register & Context', desc: 'Pick the natural phrase for each social setting.' },
                  { id: 'collocation_particle' as const, title: 'Collocations', desc: 'Natural partner words and particle frames.' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFocus(opt.id)}
                  className={`rounded-[12px] p-3.5 text-left border cursor-pointer ${
                    focus === opt.id
                      ? 'bg-purple-500/18 border-purple-400/65 text-white'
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
                {[6, 8, 12].map((n) => (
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
                data-testid="sense-arena-start-btn"
                onClick={() => launch()}
                style={{
                  background: 'linear-gradient(135deg, #9333ea 0%, #c084fc 100%)',
                }}
                className="px-6 py-3 rounded-[12px] font-bold text-sm text-white hover:brightness-110 inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Launch Sense Drill ({roundCount} Rounds) →</span>
              </button>
            </div>
          </div>
        </div>
      ) : current ? (
        <div
          data-testid="sense-arena-live"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5 animate-fade-up"
        >
          {adaptiveNote && (
            <div
              data-testid="sn-adaptive-note"
              className="rounded-[11px] border border-purple-400/35 bg-purple-500/12 px-3.5 py-2 text-xs text-purple-200 flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{adaptiveNote}</span>
            </div>
          )}

          <div className="rounded-[18px] border border-white/[0.10] bg-gradient-to-b from-[#120d1a] to-[#07080c] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border border-purple-400/40 bg-purple-500/15 text-purple-200">
                {showEnglish ? current.question.mode.replace('_', ' ') : '語感チェック'}
              </span>
              <span className="font-mono text-xs text-[#9aa5ba]">
                {showEnglish ? 'Focus word: ' : '対象語: '}
                <strong className="font-[var(--font-jp)] text-white">{current.sense.lemma}</strong>{' '}
                ({current.sense.reading})
              </span>
            </div>

            <h2
              data-testid="sn-prompt-heading"
              className={`text-lg sm:text-xl font-bold text-white leading-snug ${showEnglish ? '' : 'font-[var(--font-jp)]'}`}
              lang={showEnglish ? 'en' : 'ja'}
            >
              {showEnglish ? current.question.prompt : current.question.promptJp}
            </h2>

            {revealedHints.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                {revealedHints.map((h, i) => (
                  <div
                    key={i}
                    className="rounded-[10px] border border-purple-400/30 bg-purple-500/10 px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-[10px] uppercase text-purple-200 mr-2">
                      {h.title}:
                    </span>
                    <span className="text-[#f1f5f9]">{h.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {current.question.options.map((opt) => {
              const isElim = eliminatedIds.includes(opt.id);
              const isPicked = pickedOptionId === opt.id;
              const isCorrectReveal = resolved && opt.isCorrect;
              const isWrongPicked = resolved && isPicked && !opt.isCorrect;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`sn-opt-${opt.id}`}
                  disabled={Boolean(resolved) || isElim}
                  onClick={() => handleChooseOption(opt.id)}
                  className={`w-full rounded-[13px] p-4 border text-left transition-all cursor-pointer disabled:cursor-default ${
                    isCorrectReveal
                      ? 'bg-emerald-500/18 border-emerald-400 text-white'
                      : isWrongPicked
                        ? 'bg-rose-500/16 border-rose-400/60 text-rose-100'
                        : isElim
                          ? 'bg-white/[0.01] border-white/[0.05] opacity-25'
                          : 'bg-white/[0.035] hover:bg-white/[0.08] border-white/[0.11] hover:border-purple-400/55 text-white'
                  }`}
                >
                  <div className="font-[var(--font-jp)] text-base font-bold" lang="ja">
                    {showEnglish ? opt.jp : opt.jpOnly}
                  </div>
                  <div className="text-xs text-[#9aa5ba] mt-0.5">
                    {opt.reading}
                    {resolved && showEnglish && opt.sublabel ? ` · ${opt.sublabel}` : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {resolved && (
            <div
              data-testid="sn-feedback-card"
              className={`rounded-[15px] border p-4 space-y-2 ${
                resolved.correct
                  ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-50'
                  : 'bg-rose-950/55 border-rose-400/45 text-rose-50'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {resolved.correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-300" />
                    )}
                    <span>
                      {current.sense.lemma} ({current.sense.reading})
                      {showEnglish ? ` — ${current.sense.coreMeaning}` : ''}
                    </span>
                    {isJapaneseSpeechSupported() && (
                      <button
                        type="button"
                        onClick={() => speakJapanese(current.sense.lemma, { speechKind: 'isolated_vocab' })}
                        className="p-1 rounded-full bg-white/[0.10] text-[#7dd3fc] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-purple-200">
                    {resolved.canonicalLabel} {resolved.points > 0 ? `(+${resolved.points} pts)` : ''}
                  </div>
                  {showEnglish && (
                    <>
                      <p className="text-xs leading-relaxed text-[#e2e8f0]">
                        {current.question.explanation}
                      </p>
                      <p className="text-xs text-[#cbd5e1]">{current.sense.nuanceNote}</p>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="sn-next-btn"
                  onClick={handleNext}
                  className="px-4 py-2.5 rounded-[10px] font-bold text-xs bg-white text-black hover:bg-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span>{roundIdx + 1 >= queue.length ? 'Finish Report' : 'Next Sense'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {!resolved && (
            <UniversalLumenShopBar
              balance={lumenBank.balance}
              hints={UNIVERSAL_LUMEN_SCHEDULES.sense_arena.hints}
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
