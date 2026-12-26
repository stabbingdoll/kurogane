import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Award, BookOpen, Check, ChevronRight, Circle, Crown, Sparkles, X } from 'lucide-react';
import type { KanjiEntry, PlayerSaveData, StageNumber } from '../../types/kanji';
import { getAiriSpriteUrl } from '../../engine/airiFormula';
import { applySessionCompletion } from '../../engine/storage';
import {
  accountLevel, awardPromotion, careerStatus, FRONTIER_COUNT, JOYO_COUNT,
  LEVEL_XP, recordTrial, passMark, requirements, trialSize, type Career, type Milestone,
} from '../../engine/masteryCareer';
import {
  makeExercise, planTraining, promotionMemory, scoreExercise, type Plan, type Exercise,
} from '../../engine/promotionTraining';
import { computeMasteryTelemetrySnapshot, LEGACY_CRESTS, MASTERY_RANK_PROFILES as ranks } from '../../engine/masteryRanks';
import { playSound } from '../../engine/soundEngine';
import { MasteryRankCrest } from './MasteryRankCrest';
import './promotion.css';

interface Props {
  save: PlayerSaveData;
  telemetry?: ReturnType<typeof computeMasteryTelemetrySnapshot>;
  stage: StageNumber;
  update: (next: PlayerSaveData) => void;
  celebrate: (moment: Milestone) => void;
  kiwami: (k: KanjiEntry) => void;
  openAuras: () => void;
}

function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={dialog} className="promotion sheet" aria-label={title} onCancel={close}>
    <header className="flex items-center justify-between gap-3 mb-5">
      <h2 className="text-xl font-semibold">{title}</h2>
      <button type="button" className="ghost" onClick={close} aria-label="Close"><X size={17} /></button>
    </header>
    {children}
  </dialog>;
}

function Meter({ value }: { value: number }) {
  return <div className="track"><i style={{ width: value + '%' }} /></div>;
}

const prompts = {
  meaning: 'Choose one valid meaning',
  reading: 'Choose a reading or a word containing this kanji',
  context: 'Which kanji completes the sentence?',
  production: 'Type one reading or a word containing this kanji',
};

function Practice({ save, plan, update, close, finish }: Pick<Props, 'save' | 'update'> & {
  plan: Plan; close: () => void; finish: (saved: PlayerSaveData) => void;
}) {
  const [cards] = useState(() => plan.tasks.map((t, i) => makeExercise(t, save, i)));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<ReturnType<typeof scoreExercise> | null>(null);
  const [startXp] = useState(save.totalXp);
  const [summary, setSummary] = useState(false);
  const start = useRef(Date.now());
  const card: Exercise = cards[index];
  const passed = answers.filter(Boolean).length;
  const cut = plan.trial ? passMark(plan.trial) : 0;
  const xp = save.totalXp - startXp;
  const isLast = index + 1 === cards.length;
  function answer(value: string) {
    if (feedback) return;
    const result = scoreExercise(save, card, value, Date.now() - start.current);
    const marks = [...answers, result.correct];
    setAnswers(marks);
    setFeedback(result);
    playSound(result.correct ? 'learned' : 'wrong');
    if (isLast) {
      const wins = marks.filter(Boolean).length;
      const averageScore = Math.round(100 * wins / cards.length);
      const next = applySessionCompletion(result.updated, {
        mode: 'mode1', stage: cards[0].k.stage, rounds: cards.length, averageScore,
        totalPoints: wins * 100, perfectCount: wins, lostCount: cards.length - wins,
        xpEarned: result.updated.totalXp - startXp,
        kanjiHighlights: cards.map(({ k }, i) => ({
          char: k.char, meaning: k.meaning, score: marks[i] ? 100 : 0, wrongAttempts: marks[i] ? 0 : 1,
          hintsUsed: 0, lost: !marks[i],
        })),
      });
      update(plan.trial ? recordTrial(next, plan.trial, cards.map((item, i) => ({
        char: item.k.char, correct: marks[i],
      }))) : next);
    } else update(result.updated);
  }
  const mood = feedback?.correct ? 'quiet_approve' : feedback ? 'explain_holo' : 'thinking_scan';
  const sprite = getAiriSpriteUrl(save.airiMemory?.preferredOutfit ?? 'tactical_operator', mood);
  const failed = cards.filter((_, i) => answers[i] === false);
  const status = careerStatus(save);
  const earned = status.ready && !status.trial;
  return <Sheet title={plan.trial ? 'Promotion trial · ' + ranks[plan.trial - 1].title : 'Promotion training'} close={close}>
    <div className="flex gap-1.5 mb-3" aria-label="Card progress">
      {cards.map((item, i) => <i className="h-1 flex-1 rounded-full" key={item.k.char}
        style={{ background: answers[i] === true ? '#64ebca' : answers[i] === false ? '#fb9286' : i === index ? '#b6a1ff' : '#282936' }} />)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span>{index + 1} / {cards.length} · {passed} correct {cut > 0 && ' · Need ' + cut}</span>
      <span className="text-amber-200">+{xp} XP · LV {status.level}</span>
    </div>
    {summary ? <div className="my-5 space-y-4">
      <div className="eyebrow">{accountLevel(startXp) < status.level ? 'Level up · ' + status.level : 'Session recorded'}</div>
      <h3 className="text-2xl font-semibold">{earned ? 'Your crest is ready' : plan.trial ? 'Trial complete' : 'Training complete'}</h3>
      <div className="flex items-center gap-3">
        <img alt="" src={sprite} className="w-20 h-20 object-contain" />
        <div><b className="eyebrow">AI.RI</b><p>{failed.length
          ? 'I marked ' + failed.map(f => '「' + f.k.char + '」').join(' ') + ' for review. Your earlier achievements are safe.'
          : 'You retrieved all ' + passed + '. I kept this session in your history.'}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">{cards.map(({ k }, i) => <span key={k.char} className="tile"
        style={{ color: answers[i] ? '#8cf3df' : '#ff9e93' }}>{k.char}</span>)}</div>
      <button className="primary w-full" onClick={() => earned ? finish(save) : close()}>
        {earned ? 'Accept ' + ranks[status.next - 1].title : plan.trial ? 'Return to trial prep' : 'View progress'} <ArrowRight size={16} />
      </button>
    </div> : <>
      <div className="text-center my-6">
        <p className="eyebrow">{prompts[card.kind]}</p>
        {card.sentence ? <div className="mt-4"><p lang="ja" className="text-2xl leading-relaxed">
          {card.sentence.tokens.map((t, i) => t.isBlank ? <b className="text-amber-200" key={i}>［？］</b> : t.text)}
        </p><p className="text-sm mt-2 text-slate-300">{card.sentence.english}</p></div>
        : <div lang="ja" className="glyph">{card.k.char}</div>}
      </div>
      {card.kind === 'production'
        ? <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (input.trim()) answer(input); }}>
          <input autoFocus aria-label="Reading or word" className="tile flex-1 min-w-0" autoComplete="off" spellCheck={false}
            placeholder="Kana, kanji or romaji" value={input} disabled={!!feedback} onChange={e => setInput(e.target.value)} />
          <button className="primary" disabled={!!feedback || !input.trim()}>Submit</button>
        </form>
        : <div key={index} className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {card.choices.map(v => <button className="tile min-h-14" key={v} disabled={!!feedback}
            aria-pressed={!!feedback && v === card.solution} onClick={() => answer(v)}>{v}</button>)}
        </div>}
      {feedback ? <div aria-live="polite">
        <div className="flex gap-3 mt-5 items-center"><img className="size-16 object-contain" alt="AI.RI" src={sprite} />
          <div><b className="eyebrow">AI.RI · {feedback.learned} · +{feedback.xp} XP</b>
            <div className="mt-1">{feedback.correct ? '「' + card.k.char + '」 · ' : 'One answer is '}{feedback.reveal}</div>
            {card.sentence && <div className="text-xs text-slate-300">{card.sentence.fullHiragana}</div>}
            <p className="mt-2 text-[13px] text-slate-300">{feedback.reflection}</p>
            {feedback.upgrades.length > 0 && <p className="text-amber-200 text-sm">Aura ↑ {feedback.upgrades.join(' · ')}</p>}
          </div>
        </div>
        <button className="primary w-full mt-4" onClick={() => {
          if (isLast) setSummary(true);
          else { setIndex(index + 1); setFeedback(null); setInput(''); start.current = Date.now(); }
        }}>{isLast ? 'View results' : 'Next card'} <ChevronRight size={16} /></button>
      </div> : <button className="ghost mt-4" onClick={() => answer('')}>I don’t know</button>}
    </>}
  </Sheet>;
}

export function PromotionStudio({ save, telemetry, stage, update, celebrate, kiwami, openAuras }: Props) {
  const [journal, setJournal] = useState(false);
  const [run, setRun] = useState<Plan>();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const snapshot = useMemo(() => telemetry ?? computeMasteryTelemetrySnapshot(save), [save, telemetry]);
  const { c, counts, goals, next, ready, trial, level } = snapshot.career;
  const plan = useMemo(() => planTraining(save, stage, now, false, snapshot.recallPriority), [save, stage, now, snapshot]);
  const auras = snapshot.activeAuraRows;
  const signature = auras.find(a => a.type === c.signature) ?? auras[0];
  const target = ranks[next - 1];
  const legacy = LEGACY_CRESTS[c.legacy - 1];
  const frame = c.vintage || (!c.frame && c.legacy > 1) ? legacy : ranks[(c.frame ?? c.rank) - 1];
  const tint = signature?.accentHex ?? '#8adad6';
  const equipped = signature?.label.split(' (')[0];
  const earn = (current: PlayerSaveData) => {
    const moment = promotionMemory(current, Date.now(), equipped, snapshot.strongestChar);
    const promoted = awardPromotion(current, moment);
    if (promoted === current) return;
    setRun(undefined);
    setJournal(false);
    update(promoted);
    celebrate(moment);
  };
  function start() {
    if (ready && !trial) return earn(save);
    if (plan.kiwami) return kiwami(plan.kiwami);
    if (plan.tasks.length) setRun(plan);
  }
  const label = ready ? trial ? 'Begin trial' : 'Claim rank' :
    plan.kiwami ? 'Enter Kiwami' : !plan.tasks.length ? 'Review pending' : !target ? 'Continue mastery' : 'Train with AI.RI';
  const customize = (patch: Partial<Career>) => update({ ...save, career: { ...c, ...patch } });
  const badges: [number, number, string][] = [
    [counts.joyo, JOYO_COUNT, 'Jōyō archivist'], [counts.frontier, FRONTIER_COUNT, 'Frontier explorer'],
    [counts.recovered, 25, 'Second wind'], [save.survivalClears ?? 0, 1, 'Crucible survivor'],
    [counts.production, 50, 'Wordsmith'], [counts.month, 30, 'Keeper of time'],
    [counts.seals, 10, 'Kiwami adept'], [auras.find(a => a.type === 'sumi')?.count ?? 0, 10, 'Ink master'],
  ];
  const equippedBadge = badges.find(([n, goal, title]) => n >= goal && title === c.badge)?.[2];
  const gap = goals.find(g => g.current < g.goal);
  const nextReview = plan.waitUntil && new Date(plan.waitUntil).toLocaleString(undefined,
    { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return <section className="promotion studio" data-testid="promotion-studio"
    style={{ '--glow': tint, '--rim': frame.secondaryHex } as CSSProperties}>
    <div className="identity">
      <button aria-label="Customize rank crest" className="shrink-0" onClick={() => setJournal(true)}>
        <MasteryRankCrest profile={frame} size="md" animated />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <b className="eyebrow">Level {level}</b>
          <span className="font-mono text-[10px] text-slate-300">{save.totalXp % LEVEL_XP} / {LEVEL_XP} XP</span>
        </div>
        {equippedBadge && <p className="text-xs text-amber-200 my-1"><Crown className="inline" size={12} /> {equippedBadge}</p>}
        <Meter value={100 * (save.totalXp % LEVEL_XP) / LEVEL_XP} />
        <button className="text-xs flex items-center gap-1 mt-1" style={{ color: tint }} onClick={() => setJournal(true)}>
          <Sparkles size={12} /> {frame === legacy ? legacy.title : equipped ? equipped + ' · ' + signature!.count : 'Choose an Aura'} <ChevronRight size={12} />
        </button>
      </div>
    </div>
    <div className="guide">
      <img alt="AI.RI" src={getAiriSpriteUrl(save.airiMemory?.preferredOutfit ?? 'tactical_operator',
        ready ? 'quiet_approve' : 'thinking_scan')} />
      <div>
        <div className="eyebrow">AI.RI　/　{target ? 'Next · ' + target.title : 'Celestial Apex'}</div>
        <p className="text-[13px] leading-snug mt-1 text-slate-100">{plan.line}</p>
        <div className="mt-1 text-[11px] text-slate-300">
          {gap ? gap.label + ' · ' + Math.min(gap.current, gap.goal) + '/' + gap.goal :
            ready ? trial ? 'Pass ' + passMark(next) + ' of ' + trial + ' cards' : 'All requirements met' :
              counts.joyo + '/' + JOYO_COUNT + ' Jōyō · ' + counts.frontier + '/' + FRONTIER_COUNT + ' Frontier'}
          {nextReview && !ready && ' · Next recall ' + nextReview}
        </div>
      </div>
    </div>
    <div className="actions">
      <button className="primary" data-testid="promotion-action" onClick={start}
        disabled={!ready && !plan.kiwami && !plan.tasks.length}>{label} <ArrowRight size={15} /></button>
      <button className="ghost" onClick={() => setJournal(true)}><BookOpen size={14} /> Rank journal</button>
    </div>
    {run && <Practice save={save} plan={run} update={update} close={() => setRun(undefined)} finish={earn} />}
    {journal && <Sheet title="Rank journal" close={() => setJournal(false)}>
      <div className="flex items-center gap-4 mb-5">
        <MasteryRankCrest profile={ranks[c.rank - 1]} size="lg" animated />
        <div><div className="eyebrow">Level {level} · Rank {c.rank} / 12</div>
          <h3 className="text-2xl font-semibold">{ranks[c.rank - 1].title}</h3>
          <div className="text-sm text-slate-300">{counts.foundations} paired · {counts.verified} verified · {counts.recovered} recovered</div>
        </div>
      </div>
      {c.legacy > 1 && <p className="tile mb-4 text-sm">Legacy · {legacy.title}. Your original crest and perks are permanent. The new record tracks independent recalls from this update onward. <button className="ghost" onClick={() => customize({ vintage: true })}>{frame === legacy ? 'Equipped' : 'Equip legacy crest'}</button></p>}
      {target && <div className="tile mb-4">
        <div className="eyebrow mb-3">Next · {target.title}</div>
        {goals.map(g => <div key={g.key} className="flex items-center gap-2 my-2 text-sm">
          {g.current >= g.goal ? <Check size={16} color="#64ebca" /> : <Circle size={13} />}
          <span className="flex-1">{g.label}</span><b>{g.current} / {g.goal}</b>
        </div>)}
        {!!trial && <p className="text-sm my-2">Promotion trial · {passMark(next)} of {trial} correct</p>}
        {ready && !!trial && <button className="ghost" onClick={() => {
          setJournal(false); setRun(planTraining(save, stage, Date.now(), true));
        }}>Rehearse trial</button>}
        <button className="primary mt-2 w-full" disabled={!ready && !plan.kiwami && !plan.tasks.length}
          onClick={() => { setJournal(false); start(); }}>{label} <ArrowRight size={15} /></button>
      </div>}
      <details open={c.rank < 3}>
        <summary>How verification works</summary>
        <p>Complete a training session with a positive score for Rank II. Find both a meaning and a reading for the same kanji on your first try without help. After at least 18 hours away from that kanji, retrieve either one again. Each kanji counts once.</p>
        <p>Hints are for practice. An assisted attempt restarts the interval. For later goals, return 7 or 30 days after verification with at least 18 hours since your last attempt.</p>
        <p>Produce an exact Forge answer, pass a Type-Bar trial or write flawlessly in a blind exam. For context, solve a Mode 2 or reverse card without aids on the first try. Kiwami seals come from Mode 3. XP increases your level every {LEVEL_XP} points.</p>
      </details>
      <details>
        <summary>All ranks &amp; crest collection</summary>
        <p>Choose any earned crest. Bonuses stay active when you switch. The strongest earned specialty in each mode applies.</p>
        {ranks.map(r => <div key={r.rankNumber} className="flex gap-3 items-center my-4">
          <MasteryRankCrest profile={r} size="sm" />
          <div className="flex-1"><b>{r.rankNumber} · {r.title}</b>
            <p>{requirements(r.rankNumber).map(g => g.goal + ' ' + g.label.toLowerCase()).join(' · ')}
              {!!trialSize(r.rankNumber) && ' · Trial ' + passMark(r.rankNumber) + '/' + trialSize(r.rankNumber)}</p>
            <p style={{ color: r.accentHex }}>{r.perkTitle}</p></div>
          {r.rankNumber <= c.rank && <button className="ghost"
            onClick={() => customize({ frame: r.rankNumber, vintage: false })}>{frame === r ? 'Equipped' : 'Equip'}</button>}
        </div>)}
      </details>
      <details>
        <summary>Aura signatures · {auras.length} / {snapshot.totalAuraTypes}</summary>
        <p>Equip a living Aura to color your profile and sign your next promotion. Counts show how many kanji carry that Aura.</p>
        <div className="flex flex-wrap gap-2 mt-3">{auras.map(a =>
          <button className="tile text-xs" key={a.type} style={{ color: a.accentHex }}
            aria-pressed={a.type === signature?.type} onClick={() => customize({ signature: a.type })}>
            {a.symbol} {a.label} · {a.count}</button>)}</div>
        <button className="ghost mt-3" onClick={() => { setJournal(false); openAuras(); }}>Open Aura showcase <ChevronRight size={14} /></button>
      </details>
      <details>
        <summary>Milestones &amp; AI.RI’s memories</summary>
        <p>Select an earned title to display it beside your crest.</p>
        <div className="flex gap-2 my-4 flex-wrap">{badges.map(([n, goal, title]) => <button
          className="tile text-xs" key={title} aria-pressed={title === equippedBadge} disabled={n < goal}
          onClick={() => customize({ badge: title === equippedBadge ? undefined : title })}>
          {n >= goal ? <Crown className="inline text-amber-200" size={14} /> : <Award className="inline" size={14} />} {title} · {n}/{goal}
        </button>)}</div>
        {!c.history.length && <p>Your first promotion will appear here.</p>}
        {[...c.history].reverse().map(m => <div className="tile mt-2" key={m.rank}>
          <b>{ranks[m.rank - 1].title}</b>
          <p>{new Date(m.at).toLocaleDateString()} · {m.char} {m.aura}</p>
          <p>“{m.line}”</p>
          <button className="ghost mt-2" onClick={() => { setJournal(false); celebrate(m); }}>Replay ceremony</button>
        </div>)}
      </details>
    </Sheet>}
  </section>;
}
