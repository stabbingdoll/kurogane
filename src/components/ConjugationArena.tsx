import React, { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Hammer,
  Scissors,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  FORM_FORGE_PRESETS,
  SENTENCE_SURGERY_DRILLS,
  type SentenceSurgeryDrill,
} from '../data/livingConjugationCurriculum';
import {
  buildConjugationVocabularyIndex,
  conjugateLexeme,
  WORD_CLASS_META,
  type ConjugationWordClass,
} from '../engine/japaneseConjugator';
import {
  buildFormDrillQueue,
  gradeFormForgeAttempt,
  gradeSentenceSurgeryAttempt,
  summarizeConjugationProgress,
  type FormDrillItem,
  type ForgeGradeResult,
} from '../engine/livingConjugationForge';
import {
  classifyConjugationForgeAttempt,
  recordConjugationForgeOutcome,
} from '../engine/livingJapanese';
import {
  adaptPracticeQueue,
  dedupePracticeQueue,
} from '../engine/practiceQueueAdaptive';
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
import { romajiToHiragana } from '../utils/japanese';
import { isJapaneseSpeechSupported, speakJapanese } from '../utils/japaneseSpeech';
import {
  PracticeEndReport,
  PracticeSessionHeader,
  type PracticeEndReportItem,
} from './ui/PracticeSessionShell';
import { UniversalLumenShopBar } from './ui/UniversalLumenShopBar';

export interface ConjugationArenaProps {
  save: PlayerSaveData;
  update: Dispatch<SetStateAction<PlayerSaveData>>;
  onBack: () => void;
}

type ConjTrack = 'mixed' | 'form' | 'surgery';

type ConjRound =
  | { kind: 'form'; id: string; item: FormDrillItem }
  | { kind: 'surgery'; id: string; drill: SentenceSurgeryDrill };

/**
 * Extracted Standalone Conjugation Forge Arena (Point 08).
 * Reuses Living Japanese's full 1,200+ word conjugation vocabulary engine,
 * Form Forge presets, 38 Sentence Surgery drills, surgical diff graders,
 * and `recordConjugationForgeOutcome` with Mode 1-caliber pacing, Universal
 * Lumen hints + supernova bursts, and default-ON English explanations.
 */
export function ConjugationArena({
  save,
  update,
  onBack,
}: ConjugationArenaProps) {
  const [track, setTrack] = useState<ConjTrack>('mixed');
  const [wordClass, setWordClass] = useState<ConjugationWordClass | 'all'>('all');
  const [presetId, setPresetId] = useState<string>('mixed');
  const [roundCount, setRoundCount] = useState<number>(8);
  const [showEnglish, setShowEnglish] = useState<boolean>(true);

  const [phase, setPhase] = useState<'setup' | 'playing' | 'report'>('setup');
  const [sessionId, setSessionId] = useState<string>(() => `cf_${Date.now()}`);
  const [lumenBank, setLumenBank] = useState<SessionLumenBank>(() =>
    createSessionLumenBank({ modeId: 'conjugation_forge', roundCount: 8 })
  );
  const [queue, setQueue] = useState<ConjRound[]>([]);
  const [candidatePool, setCandidatePool] = useState<ConjRound[]>([]);
  const [adaptiveNote, setAdaptiveNote] = useState<string | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionEarned, setSessionEarned] = useState(0);
  const [sessionSpent, setSessionSpent] = useState(0);
  const [deltaBanner, setDeltaBanner] = useState<{ delta: number; label: string; key: number } | null>(null);
  const [reportItems, setReportItems] = useState<PracticeEndReportItem[]>([]);
  const [missedRounds, setMissedRounds] = useState<ConjRound[]>([]);
  const [struggledFocuses, setStruggledFocuses] = useState<string[]>([]);
  const [excelledFocuses, setExcelledFocuses] = useState<string[]>([]);

  // Per-round live state
  const [typedInput, setTypedInput] = useState('');
  const [usedHintIds, setUsedHintIds] = useState<Set<string>>(new Set());
  const [revealedHints, setRevealedHints] = useState<Array<{ title: string; text: string }>>([]);
  const [roundStartTs, setRoundStartTs] = useState(() => Date.now());
  const [resolved, setResolved] = useState<{
    grade: ForgeGradeResult;
    points: number;
    englishMeaning: string;
    canonicalLabel: string;
  } | null>(null);

  const vocabIndex = useMemo(() => buildConjugationVocabularyIndex(save), [save]);
  const summary = useMemo(() => summarizeConjugationProgress(save), [save]);

  const resetRound = () => {
    setTypedInput('');
    setUsedHintIds(new Set());
    setRevealedHints([]);
    setResolved(null);
    setRoundStartTs(Date.now());
  };

  const launch = (custom?: ConjRound[]) => {
    playSound('stageSelect');
    const itemStates = save.living?.grammar?.conjugation?.itemStates ?? {};
    const priorityFor = (kind: 'form' | 'surgery', id: string): number => {
      const st = itemStates[`${kind}:${id}`];
      if (!st) return 60; // Unseen item
      if (st.lastOutcome === 'failed' || st.hasFailed) return 100; // Previously struggled
      if ((st.cleanPasses ?? 0) === 0) return 85; // Seen/assisted only
      const ageHours = (Date.now() - st.lastSeen) / 3_600_000;
      return ageHours >= 18 ? 75 : 20; // Delayed review vs very recent repeat
    };

    const formsAll: ConjRound[] = buildFormDrillQueue(vocabIndex, {
      presetId,
      wordClass,
    })
      .map((item) => ({ kind: 'form' as const, id: item.id, item }))
      .sort((a, b) => priorityFor('form', b.id) - priorityFor('form', a.id));

    const surgPool = SENTENCE_SURGERY_DRILLS.filter(
      (d) => wordClass === 'all' || d.wordClass === wordClass
    );
    const surgeriesAll: ConjRound[] = [...surgPool]
      .sort((a, b) => priorityFor('surgery', b.id) - priorityFor('surgery', a.id))
      .map((drill) => ({ kind: 'surgery' as const, id: drill.id, drill }));

    const fullPool: ConjRound[] =
      track === 'form'
        ? formsAll
        : track === 'surgery'
          ? surgeriesAll
          : [...formsAll, ...surgeriesAll];

    let built: ConjRound[];
    if (custom && custom.length > 0) {
      built = custom;
    } else if (track === 'form') {
      built = formsAll.slice(0, roundCount);
    } else if (track === 'surgery') {
      built = surgeriesAll.slice(0, roundCount);
    } else {
      const half = Math.ceil(roundCount * 0.6);
      const fSlice = formsAll.slice(0, half);
      const sSlice = surgeriesAll.slice(0, Math.max(1, roundCount - fSlice.length));
      built = [...fSlice, ...sSlice].slice(0, roundCount);
    }
    if (built.length === 0) return;
    built = dedupePracticeQueue(built, (r) => `${r.kind}:${r.id}`);
    const unfamiliarCount = built.reduce((acc, r) => {
      const st = itemStates[`${r.kind}:${r.id}`];
      return acc + (!st || (st.cleanPasses ?? 0) === 0 || st.hasFailed ? 1 : 0);
    }, 0);
    const unfamiliarRatio = unfamiliarCount / Math.max(1, built.length);
    const arenaDifficulty =
      track === 'surgery'
        ? 'surgery'
        : presetId === 'basic_polite'
          ? 'beginner'
          : presetId === 'polite_plain_shift' || presetId === 'voice_passive_causative'
            ? 'advanced'
            : 'standard';

    const newSessionId = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setSessionId(newSessionId);
    setLumenBank(
      createSessionLumenBank({
        modeId: 'conjugation_forge',
        roundCount: built.length,
        difficulty: arenaDifficulty,
        unfamiliarRatio,
      })
    );
    setCandidatePool(fullPool);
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
    setStruggledFocuses([]);
    setExcelledFocuses([]);
    resetRound();
    setPhase('playing');
  };

  const currentRound = queue[roundIdx] ?? null;

  const activeFormResult = useMemo(() => {
    if (!currentRound || currentRound.kind !== 'form') return null;
    return conjugateLexeme(currentRound.item.lexeme)[currentRound.item.formKey];
  }, [currentRound]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentRound || resolved || !typedInput.trim()) return;
    const raw = typedInput.trim();
    const prepared = /^[a-zA-Z\s\-'.?!]+$/.test(raw) ? romajiToHiragana(raw) : raw;
    const assisted = usedHintIds.size > 0;
    const nowTs = Date.now();
    const elapsedMs = Math.max(500, nowTs - roundStartTs);
    const attemptId = `${sessionId}:r${roundIdx}:${currentRound.kind}:${currentRound.id}`;

    let grade: ForgeGradeResult;
    let englishMeaning = '';
    let promptSummary = '';
    let roundClass = '';
    let roundFormKey = '';
    let moduleId: string | undefined;

    if (currentRound.kind === 'form') {
      const { lexeme, formKey, clueEn } = currentRound.item;
      grade = gradeFormForgeAttempt(lexeme, formKey, prepared);
      englishMeaning = `${lexeme.meaning} -> ${activeFormResult?.label ?? formKey} (${clueEn})`;
      promptSummary = `${lexeme.surface} -> ${activeFormResult?.jpLabel ?? formKey}`;
      roundClass = lexeme.wordClass;
      roundFormKey = formKey;
    } else {
      const drill = currentRound.drill;
      grade = gradeSentenceSurgeryAttempt(drill, prepared);
      englishMeaning = `${drill.targetEn} (from "${drill.sourceEn}")`;
      promptSummary = `${drill.sourceJp} (${drill.goalLabel})`;
      roundClass = drill.wordClass;
      roundFormKey = drill.formKey;
      moduleId = drill.moduleId;
    }

    // Source of truth: canonical lifecycle classification matches reducer exactly
    const cls = classifyConjugationForgeAttempt(save, {
      kind: currentRound.kind,
      itemId: currentRound.id,
      moduleId,
      correct: grade.correct,
      assisted,
      now: nowTs,
    });

    if (currentRound.kind === 'form') {
      const { lexeme, formKey } = currentRound.item;
      update((prev) =>
        recordConjugationForgeOutcome(prev, {
          kind: 'form',
          itemId: currentRound.id,
          wordSurface: lexeme.surface,
          wordClass: lexeme.wordClass,
          formKey,
          correct: grade.correct,
          assisted,
          typedInput: true,
          jpOnly: !showEnglish,
          elapsedMs,
          attemptId,
          now: nowTs,
        })
      );
    } else {
      const drill = currentRound.drill;
      update((prev) =>
        recordConjugationForgeOutcome(prev, {
          kind: 'surgery',
          itemId: drill.id,
          wordSurface: drill.wordSurface,
          wordClass: drill.wordClass,
          formKey: drill.formKey,
          moduleId: drill.moduleId,
          correct: grade.correct,
          assisted,
          typedInput: true,
          jpOnly: !showEnglish,
          elapsedMs,
          attemptId,
          now: nowTs,
        })
      );
    }

    const isIndependentClean = cls.isIndependentClean;
    const isRepeat = cls.kind === 'practice_repeat';
    const nextStreak = isIndependentClean ? streak + 1 : grade.correct ? streak : 0;
    const pts = !grade.correct
      ? 0
      : isIndependentClean
        ? 115
        : isRepeat
          ? 40
          : 70;
    const canonicalLabel = !grade.correct
      ? 'Missed'
      : cls.kind === 'delayed_clean'
        ? 'Delayed Recall Clear'
        : isIndependentClean
          ? 'Clean Mastery'
          : isRepeat
            ? 'Practice Repeat (already cleared recently)'
            : cls.kind === 'recovered'
              ? 'Recovered Practice'
              : 'Assisted Clear';

    setScore((s) => s + pts);
    setStreak(nextStreak);
    setResolved({ grade, points: pts, englishMeaning, canonicalLabel });
    playSound(grade.correct ? 'correct' : 'wrong');

    if (isJapaneseSpeechSupported() && grade.expectedSurface) {
      speakJapanese(grade.expectedSurface, {
        speechKind: currentRound.kind === 'surgery' ? 'sentence' : 'isolated_vocab',
      });
    }

    const sched = UNIVERSAL_LUMEN_SCHEDULES.conjugation_forge;
    if (isIndependentClean) {
      const bonus = nextStreak > 0 && nextStreak % sched.streakBonusEvery === 0 ? sched.streakBonusAmount : 0;
      const amt = sched.cleanReward + bonus;
      const res = earnSessionLumen(lumenBank, {
        amount: amt,
        txId: `cf_earn_${attemptId}`,
      });
      setLumenBank(res.bank);
      if (res.delta > 0) {
        setSessionEarned((e) => e + res.delta);
        setDeltaBanner({ delta: res.delta, label: bonus > 0 ? 'Streak' : 'Clean', key: nowTs });
      }
      setExcelledFocuses((prev) => Array.from(new Set([...prev, `${roundClass}:${roundFormKey}`])));
    } else if (grade.correct && !isRepeat && sched.recoveredReward > 0) {
      const res = earnSessionLumen(lumenBank, {
        amount: sched.recoveredReward,
        txId: `cf_rec_${attemptId}`,
      });
      setLumenBank(res.bank);
      if (res.delta > 0) {
        setSessionEarned((e) => e + res.delta);
      }
    }

    // Genuine live in-session adaptivity: on miss or assisted struggle, pivot upcoming queue
    if (!grade.correct || assisted) {
      const label = `${WORD_CLASS_META[roundClass as ConjugationWordClass]?.label ?? roundClass} · ${roundFormKey}`;
      setStruggledFocuses((prev) => Array.from(new Set([...prev, label])));
      if (!grade.correct) setMissedRounds((prev) => [...prev, currentRound]);

      const adapted = adaptPracticeQueue({
        queue,
        currentIndex: roundIdx,
        candidatePool,
        getKey: (r) => `${r.kind}:${r.id}`,
        matchesFocus: (cand) => {
          const cClass = cand.kind === 'form' ? cand.item.lexeme.wordClass : cand.drill.wordClass;
          const cForm = cand.kind === 'form' ? cand.item.formKey : cand.drill.formKey;
          return cForm === roundFormKey || cClass === roundClass;
        },
      });
      if (adapted.replaced) {
        setQueue(adapted.queue);
        setAdaptiveNote(`AI.RI adapted next round to reinforce ${label}`);
      }
    } else {
      setAdaptiveNote(null);
    }

    const reportOutcome: PracticeEndReportItem['outcome'] = !grade.correct
      ? 'missed'
      : isIndependentClean
        ? 'clean'
        : isRepeat
          ? 'practice'
          : cls.kind === 'assisted'
            ? 'assisted'
            : 'recovered';
    setReportItems((prev) => [
      ...prev,
      {
        id: `${attemptId}_${prev.length}`,
        promptJp: promptSummary,
        answerJp: grade.expectedSurface,
        english: englishMeaning,
        note: isRepeat
          ? `${grade.feedbackEn} (Practice repeat within 18h window — no duplicate mastery or Lumen)`
          : grade.feedbackEn,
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

    if (currentRound.kind === 'form') {
      const lex = currentRound.item.lexeme;
      const meta = WORD_CLASS_META[lex.wordClass];
      if (hint.id === 'conj_class') {
        setRevealedHints((prev) => [
          ...prev,
          {
            title: 'Word Class',
            text: `${meta.label} (${meta.jp})${lex.godanEnding ? ` · ending in 「${lex.godanEnding}」` : ''}. ${meta.summary}`,
          },
        ]);
      } else if (hint.id === 'conj_rule') {
        setRevealedHints((prev) => [
          ...prev,
          {
            title: 'Transformation Rule',
            text: activeFormResult?.notes || `Target form: ${activeFormResult?.label ?? currentRound.item.formKey}`,
          },
        ]);
      } else {
        setRevealedHints((prev) => [
          ...prev,
          {
            title: 'Stem Prefix',
            text: `Stem starts with 「${activeFormResult?.stem || lex.surface.slice(0, -1)}」 + changed kana 「${activeFormResult?.changedKana || '...'}」`,
          },
        ]);
      }
    } else {
      const d = currentRound.drill;
      const meta = WORD_CLASS_META[d.wordClass];
      if (hint.id === 'conj_class') {
        setRevealedHints((prev) => [
          ...prev,
          { title: 'Target Word Class', text: `Transform 「${d.wordSurface}」 (${meta.label}).` },
        ]);
      } else if (hint.id === 'conj_rule') {
        setRevealedHints((prev) => [
          ...prev,
          { title: 'Surgical Focus', text: `Focus specifically on: ${d.changedFocus}. ${d.explanationEn}` },
        ]);
      } else {
        const halfLen = Math.max(2, Math.floor(d.targetJp.length * 0.55));
        setRevealedHints((prev) => [
          ...prev,
          { title: 'Target Opening', text: `Begins with: 「${d.targetJp.slice(0, halfLen)}...」` },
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
    if (struggledFocuses.length === 0 && cleanCount > 0) {
      const top = excelledFocuses.slice(0, 2).join(', ');
      return {
        jp: '……活用の切り替えがすごく安定してるね。五段も一段も迷いがないよ。',
        en: `Clean session (${cleanCount}/${reportItems.length} independent). Strong control on ${top || 'all tested inflections'}.`,
      };
    }
    const focusList = struggledFocuses.slice(0, 3).join(', ');
    return {
      jp: '……つまずいた語尾の形だけ集中して見直そう。次は自然に口から出るよ。',
      en: `Finished ${reportItems.length} rounds (${cleanCount} clean). Main friction points: ${focusList || 'assisted or missed endings'}. Use Drill Missed below to reinforce those exact transformations.`,
    };
  }, [reportItems, struggledFocuses, excelledFocuses]);

  return (
    <div className="min-h-screen bg-[#050506] text-white pb-16">
      <PracticeSessionHeader
        title="Conjugation Forge"
        jpTitle="活用鍛錬"
        accentHex="#a78bfa"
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
          title="Conjugation Forge Report"
          subtitle="Japanese verb, adjective & sentence transformation mastery"
          accentHex="#a78bfa"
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
          onPracticeMissed={missedRounds.length > 0 ? () => launch(missedRounds) : undefined}
          onReturnHub={onBack}
        />
      ) : phase === 'setup' ? (
        <div
          data-testid="conjugation-arena-setup"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up"
        >
          <div className="rounded-[20px] border border-white/[0.10] bg-[#090b10]/95 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-violet-300">
                  <Hammer className="w-3.5 h-3.5" />
                  Standalone Practice Game · Full Morphology Engine
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                  Master Japanese Conjugation &amp; Sentence Surgery
                </h2>
                <p className="text-sm text-[#9aa5ba] mt-1 max-w-2xl">
                  Train Godan, Ichidan, Irregulars, い/な-adjectives, and live sentence transformations
                  with targeted error diagnostics, hiragana/romaji support, and natural alternate grading.
                </p>
              </div>
              <div className="flex gap-2 font-mono text-xs">
                <div className="rounded-[12px] border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-violet-200">
                  Clean: <span className="font-bold text-white">{summary.cleanPasses}</span>
                </div>
                <div className="rounded-[12px] border border-white/[0.10] bg-white/[0.03] px-3 py-2 text-[#cbd5e1]">
                  Surgery: <span className="font-bold text-white">{summary.surgerySolved}</span> /{' '}
                  {SENTENCE_SURGERY_DRILLS.length}
                </div>
              </div>
            </div>

            {/* Track Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: 'mixed' as const,
                    title: 'Forge + Surgery Mix',
                    icon: Sparkles,
                    desc: 'Blends crisp word inflections with full-sentence transformations.',
                  },
                  {
                    id: 'form' as const,
                    title: 'Form Forge Only',
                    icon: Hammer,
                    desc: 'Rapid active conjugation across verb & adjective classes.',
                  },
                  {
                    id: 'surgery' as const,
                    title: 'Sentence Surgery (38)',
                    icon: Scissors,
                    desc: 'Rewrite full sentences across tense, polarity, politeness & voice.',
                  },
                ]
              ).map(({ id, title, icon: Icon, desc }) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`cf-track-${id}`}
                  onClick={() => setTrack(id)}
                  className={`rounded-[12px] p-3.5 text-left border cursor-pointer transition-all ${
                    track === id
                      ? 'bg-violet-500/18 border-violet-400/65 text-white'
                      : 'bg-white/[0.025] border-white/[0.08] text-[#9aa5ba] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Icon className="w-3.5 h-3.5 text-violet-300" />
                    <span>{title}</span>
                  </div>
                  <p className="text-[11px] text-[#8f99ad] mt-1">{desc}</p>
                </button>
              ))}
            </div>

            {/* Word Class + Preset Filter */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                  Word Class Filter
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Classes' },
                      { id: 'godan', label: 'Godan 五段' },
                      { id: 'ichidan', label: 'Ichidan 一段' },
                      { id: 'i_adj', label: 'い-Adj' },
                      { id: 'na_adj', label: 'な-Adj' },
                      { id: 'suru', label: 'する / Irregular' },
                    ] as Array<{ id: ConjugationWordClass | 'all'; label: string }>
                  ).map((wc) => (
                    <button
                      key={wc.id}
                      type="button"
                      onClick={() => setWordClass(wc.id)}
                      className={`px-2.5 py-1.5 rounded-[8px] text-[11px] font-mono border cursor-pointer ${
                        wordClass === wc.id
                          ? 'bg-violet-500/20 border-violet-400/60 text-white font-semibold'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba]'
                      }`}
                    >
                      {wc.label}
                    </button>
                  ))}
                </div>
              </div>

              {track !== 'surgery' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8994a9]">
                    Curated Preset
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPresetId('mixed')}
                      className={`px-2.5 py-1.5 rounded-[8px] text-[11px] font-mono border cursor-pointer ${
                        presetId === 'mixed'
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba]'
                      }`}
                    >
                      Adaptive Mix
                    </button>
                    {FORM_FORGE_PRESETS.slice(0, 4).map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => setPresetId(pr.id)}
                        className={`px-2.5 py-1.5 rounded-[8px] text-[11px] font-mono border cursor-pointer ${
                          presetId === pr.id
                            ? 'bg-violet-500/20 border-violet-400/60 text-white font-semibold'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#9aa5ba]'
                        }`}
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
              <div className="flex items-center gap-2">
                {[6, 8, 12, 16].map((n) => (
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
                data-testid="conjugation-arena-start-btn"
                onClick={() => launch()}
                style={{
                  background: 'linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)',
                }}
                className="px-6 py-3 rounded-[12px] font-bold text-sm text-white hover:brightness-110 inline-flex items-center gap-2 cursor-pointer"
              >
                <Hammer className="w-4 h-4" />
                <span>Start Conjugation Forge ({roundCount} Rounds) →</span>
              </button>
            </div>
          </div>
        </div>
      ) : currentRound ? (
        <div
          data-testid="conjugation-arena-live"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5 animate-fade-up"
        >
          {adaptiveNote && (
            <div
              data-testid="cf-adaptive-note"
              className="rounded-[11px] border border-violet-400/35 bg-violet-500/12 px-3.5 py-2 text-xs text-violet-200 flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{adaptiveNote}</span>
            </div>
          )}

          {/* Prompt Card */}
          <div className="rounded-[18px] border border-white/[0.10] bg-gradient-to-b from-[#120e1e] to-[#07080c] p-6 space-y-4">
            {currentRound.kind === 'form' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border border-violet-400/40 bg-violet-500/15 text-violet-200">
                    Form Forge · {activeFormResult?.label ?? currentRound.item.formKey}
                  </span>
                  <span className="font-[var(--font-jp)] text-xs text-[#9aa5ba]" lang="ja">
                    {activeFormResult?.jpLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-[var(--font-jp)] text-4xl font-bold text-white" lang="ja">
                    {currentRound.item.lexeme.surface}
                  </span>
                  <span className="font-[var(--font-jp)] text-base text-[#a78bfa]" lang="ja">
                    ({currentRound.item.lexeme.reading})
                  </span>
                  {showEnglish && (
                    <span className="text-sm text-[#cbd5e1]">
                      “{currentRound.item.lexeme.meaning}”
                    </span>
                  )}
                </div>
                <div className="text-sm text-[#dce3f0]">
                  Conjugate into{' '}
                  <strong className="text-violet-200">
                    {activeFormResult?.label ?? currentRound.item.formKey}
                  </strong>
                  {showEnglish && currentRound.item.clueEn ? ` · ${currentRound.item.clueEn}` : ''}
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold border border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200">
                    Sentence Surgery · {currentRound.drill.goalLabel}
                  </span>
                  <span className="font-mono text-[11px] text-[#9aa5ba]">
                    {currentRound.drill.band}
                  </span>
                </div>
                <div className="rounded-[12px] border border-white/[0.08] bg-black/45 px-4 py-3 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-[#8f99ad]">Source Sentence</div>
                  <div className="font-[var(--font-jp)] text-xl font-bold text-white" lang="ja">
                    {currentRound.drill.sourceJp}
                  </div>
                  {showEnglish && (
                    <div className="text-xs text-[#9aa5ba]">“{currentRound.drill.sourceEn}”</div>
                  )}
                </div>
                <div className="text-sm font-semibold text-white">
                  {showEnglish
                    ? currentRound.drill.instructionEn
                    : currentRound.drill.instructionJp}
                </div>
              </>
            )}

            {revealedHints.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                {revealedHints.map((h, i) => (
                  <div
                    key={i}
                    data-testid="cf-revealed-hint"
                    className="rounded-[10px] border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-[10px] uppercase text-violet-200 mr-2">
                      {h.title}:
                    </span>
                    <span className="text-[#f1f5f9]">{h.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Input Form + Quick Morpheme Chips (for Form Forge) */}
          <form
            onSubmit={handleSubmit}
            className="rounded-[16px] border border-white/[0.10] bg-[#090b10]/95 p-5 space-y-4"
          >
            <input
              type="text"
              data-testid="cf-answer-input"
              autoFocus
              disabled={Boolean(resolved)}
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder="Type Japanese (IME kanji/kana or romaji)..."
              className="w-full px-4 py-3.5 rounded-[11px] bg-black/60 border border-white/[0.15] text-lg font-[var(--font-jp)] text-white placeholder-[#64748b] focus:outline-none focus:border-violet-400"
            />

            {currentRound.kind === 'form' && !resolved && currentRound.item.kanaChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase text-[#7c869b] mr-1">
                  Quick Morphemes:
                </span>
                {currentRound.item.kanaChips.map((chip, cIdx) => (
                  <button
                    key={`${chip}_${cIdx}`}
                    type="button"
                    onClick={() => setTypedInput((prev) => `${prev}${chip}`)}
                    className="px-2.5 py-1 rounded-[8px] border border-white/[0.12] bg-white/[0.04] hover:border-violet-400/55 text-xs font-[var(--font-jp)] text-white cursor-pointer"
                    lang="ja"
                  >
                    {chip}
                  </button>
                ))}
                {typedInput && (
                  <button
                    type="button"
                    onClick={() => setTypedInput('')}
                    className="px-2 py-1 rounded-[8px] text-[10.5px] font-mono text-[#9aa5ba] hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            {!resolved && (
              <button
                type="submit"
                data-testid="cf-submit-btn"
                disabled={!typedInput.trim()}
                className="px-5 py-2.5 rounded-[10px] font-bold text-xs bg-violet-400 text-[#120724] disabled:opacity-40 cursor-pointer"
              >
                Verify Transformation
              </button>
            )}
          </form>

          {resolved && (
            <div
              data-testid="cf-feedback-card"
              className={`rounded-[15px] border p-4 space-y-2 ${
                resolved.grade.correct
                  ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-50'
                  : 'bg-rose-950/55 border-rose-400/45 text-rose-50'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {resolved.grade.correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-300" />
                    )}
                    <span lang="ja">
                      {resolved.grade.expectedSurface}{' '}
                      {resolved.grade.expectedReading &&
                      resolved.grade.expectedReading !== resolved.grade.expectedSurface
                        ? `(${resolved.grade.expectedReading})`
                        : ''}
                    </span>
                    {isJapaneseSpeechSupported() && (
                      <button
                        type="button"
                        onClick={() =>
                          speakJapanese(resolved.grade.expectedSurface, {
                            speechKind: currentRound.kind === 'surgery' ? 'sentence' : 'isolated_vocab',
                          })
                        }
                        className="p-1 rounded-full bg-white/[0.10] text-[#7dd3fc] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#a78bfa]">
                    {resolved.canonicalLabel} {resolved.points > 0 ? `(+${resolved.points} pts)` : ''}
                  </div>
                  {showEnglish && (
                    <div className="text-xs text-[#bae6fd]">English: {resolved.englishMeaning}</div>
                  )}
                  <p className="text-xs leading-relaxed text-[#e2e8f0]">
                    {resolved.grade.feedbackEn}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="cf-next-btn"
                  onClick={handleNext}
                  className="px-4 py-2.5 rounded-[10px] font-bold text-xs bg-white text-black hover:bg-[#e2e8f0] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span>{roundIdx + 1 >= queue.length ? 'Finish Report' : 'Next Round'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {!resolved && (
            <UniversalLumenShopBar
              balance={lumenBank.balance}
              hints={UNIVERSAL_LUMEN_SCHEDULES.conjugation_forge.hints}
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
