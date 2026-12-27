import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Bookmark, BookOpen, Check, Clock3, Compass, Eye, EyeOff, Flame, HelpCircle, Layers, Library, MapPin, MessagesSquare, Network, Newspaper, Plus, RotateCcw, Sparkles, Undo2, ChevronRight, Volume2 } from 'lucide-react';
import { HiraganaKeyboard } from './HiraganaKeyboard';
import { applyHiraganaModifier } from '../utils/japanese';
import { instructions, allRoutes as routes, senses, type Route } from '../data/livingPlans';
import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import { labels, modelParts, modelText, progressFor, prompt, recommend,
  interval, formatRecallInterval, focusKanji, getGrammarCoachingCue, getTopGrammarWeaknesses,
  recordLiving, recordLivingLearnedWords, noteAid, resumeLesson, skill, steps, type Step, type Submission } from '../engine/livingJapanese';
import { getRouteKanjiReadiness } from '../engine/livingBridge';
import { toggleSavedAiriNote } from '../engine/storage';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  buildDrillScopedCoachTip,
  buildDrillWalkthrough,
  buildLessonBriefing,
  getDrillNewWordBriefings,
  getKnownLivingWords,
  getRouteDifficultyTier,
  getStepWordBank,
  tokenizeWithFurigana,
  type ForgeTile,
} from '../engine/livingBuildDrills';
import { renderWithBoostedKanji } from './ui/AiriCompanion';
import { buildAiriScenarioBriefing } from '../engine/livingAiriDirector';
import {
  computeAdaptiveLivingThreshold,
  evaluateLivingTier1,
  evaluateLivingWithSmartGrader,
  type AxisRating,
  type LivingSmartEvalResult,
} from '../engine/livingSmartGrader';
import { arcs, episodes } from '../data/livingWorlds';
import { indexChars, routeKanji, wordBank, wordId, type Word } from '../engine/livingIndex';
import { LivingIndex, FocusRow, WordPractice, useWordPreviews } from './LivingIndex';
import { LivingImmersionFeed } from './LivingImmersionFeed';
import { LivingGrammarStudio, type GrammarStudioTab } from './LivingGrammarStudio';
import { PARTICLE_LESSONS, SANDBOX_PUZZLES, SLOT_ROLE_META } from '../data/livingGrammarData';
import {
  Audio,
  Coach,
  Scene,
  THINKING_VOICE_LINES,
  formatArcDisplay,
  formatPartnerRole,
  sanitizeLivingCopy,
  speakLivingOutcome,
  type LivingProps as Props,
} from './LivingCompanion';
import { DisplayTweakerToggle } from './ui/DisplayTweakerToggle';
import GlowingEffect from './ui/GlowingEffect';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import { VoiceCastToggle } from './ui/VoiceCastToggle';
import { SoundToggle } from './ui/SoundToggle';
import { ThemeModeToggle } from './ui/ThemeModeToggle';
import type { InspectedWordLexicon } from '../engine/lexiconInspector';
import type { PlayerSaveData } from '../types/kanji';
import { playSound } from '../engine/soundEngine';
import { speakAiriVoice, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import './living.css';

function FuriganaText({
  text,
  show,
  save,
  onInspectWord,
}: {
  text: string;
  show: boolean;
  save?: PlayerSaveData;
  onInspectWord?: (info: InspectedWordLexicon) => void;
}) {
  const tokens = useMemo(() => tokenizeWithFurigana(text), [text]);
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.isPunct) {
          return (
            <span key={i} className="lj-jp-punct">
              {tok.text}
            </span>
          );
        }
        const speakable = /[\u3040-\u30ff\u4e00-\u9faf]/.test(tok.text) && tok.text.trim().length > 0;
        if (!speakable) return <span key={i}>{tok.text}</span>;
        return (
          <InteractiveLexiconToken
            key={i}
            surface={tok.text}
            reading={tok.reading}
            showFurigana={show}
            save={save}
            className="lj-ruby-speak"
            onWordClick={onInspectWord}
          />
        );
      })}
    </>
  );
}


const stamp = (at: number) => new Date(at).toLocaleString([], { month:'short',day:'numeric',hour:'numeric',minute:'2-digit' });
const order = (route: Route) => String(routes.indexOf(route) + 1).padStart(2,'0');
const find = (id: string) => routes.find(r => r.id === id) ?? routes[0];

function SenseList({ save, update, ids }: Props & { ids: string[] }) {
  const list=useWordPreviews(update,ids.join(' '));
  return <div className="lj-senses" ref={list}>{ids.map((id,i) => {
    const [word,reading,meaning] = senses[id];
    const seen = [...word].filter(ch => save.progress[ch]?.seenCount > 0);
    const key=wordId(word,reading);
    return <div key={i} data-lj-word={wordBank.has(key)?key:undefined}><span lang="ja"><b>{word}</b> {word !== reading && reading}</span>
      <span>{meaning}{seen.length > 0 && <small> · Seen in Forge {seen.join(' ')}</small>}</span></div>;
  })}</div>;
}

// Tier-based clean progression map covering ALL 60 routes with zero horizontal overlap.
// Tiers with > 11 routes split cleanly into 2 staggered sub-rows so every node keeps >= 44px spacing.
const routeTierIndex = (r: Route) => getRouteDifficultyTier(r).tier - 1;
const nodes: Record<string, [number, number]> = {};
const SKILL_MAP_W = 580;
let skillMapCursorY = 38;
for (let tierIdx = 0; tierIdx < 4; tierIdx++) {
  const tierRoutes = routes.filter((r) => routeTierIndex(r) === tierIdx);
  const subRows = tierRoutes.length > 11 ? 2 : 1;
  const perRow = Math.ceil(tierRoutes.length / subRows);
  for (let sr = 0; sr < subRows; sr++) {
    const slice = tierRoutes.slice(sr * perRow, (sr + 1) * perRow);
    const count = Math.max(1, slice.length);
    const padX = sr === 1 ? 48 : 32;
    slice.forEach((r, idx) => {
      const x =
        count === 1
          ? Math.round(SKILL_MAP_W / 2)
          : Math.round(padX + (idx / (count - 1)) * (SKILL_MAP_W - padX * 2));
      nodes[r.id] = [x, skillMapCursorY];
    });
    skillMapCursorY += sr === 0 && subRows === 2 ? 52 : 76;
  }
}
const SKILL_MAP_H = Math.max(364, skillMapCursorY - 24);
function SkillMap({save,selected,now,select}:{
  save:PlayerSaveData;selected:Route;now:number;select:(r:Route)=>void;
}) {
  return <div className="lj-map" style={{ aspectRatio: `${SKILL_MAP_W} / ${SKILL_MAP_H}` }}>
    <svg viewBox={`0 0 ${SKILL_MAP_W} ${SKILL_MAP_H}`} aria-hidden="true">
      {routes.flatMap(r => r.requires.map(id => {
        const startPos = nodes[id];
        const endPos = nodes[r.id];
        if (!startPos || !endPos) return null;
        const [x,y]=startPos, [end,bottom]=endPos;
        const midY = (y + bottom) / 2;
        const path = 'M'+x+' '+y+' C'+x+' '+midY+' '+end+' '+midY+' '+end+' '+bottom;
        return <path key={id+r.id} d={path} fill="none" strokeWidth={1.6}
          stroke={selected.id===id || selected===r ? 'var(--mint)' : 'var(--edge)'}/>;
      }))}
    </svg>
    {routes.map(r=>{
      const pos = nodes[r.id];
      if (!pos) return null;
      const [x,y] = pos;
      const status=progressFor(save,r,now);
      return <button key={r.id} aria-label={'Inspect '+r.title} title={r.title}
        style={{left:x/SKILL_MAP_W*100+'%',top:y/SKILL_MAP_H*100+'%'}} data-active={status.started}
        aria-pressed={r===selected} onClick={()=>select(r)}>{order(r)}</button>;
    })}
  </div>;
}

function Graph({ save, now, choose }: { save: PlayerSaveData; now: number; choose: (r:Route, replayRecall?:boolean) => void }) {
  const [selected,setSelected] = useState(() => recommend(save,now));
  const status = progressFor(save,selected,now);
  const advice = recommend(save,now);
  return <div className="lj-graph">
    <div>
      <h2>Skill graph</h2>
      <SkillMap {...{save,selected,now}} select={setSelected}/>
      <p className="lj-muted">Follow the tiers from top to bottom (Tier 1 to Tier 4). Select a node or lesson to see what it builds on.</p>
      <div className="lj-rail">{routes.map(r => {
        const state = progressFor(save,r,now);
        return <button key={r.id} aria-pressed={selected === r} onClick={() => setSelected(r)}>
          <span>{order(r)}</span><span>{r.title}<small>{r.band} {r.requires.length ? ' · after ' + r.requires.map(id => order(find(id))).join(' + ') : ' · start here'}</small></span>
          <strong>{state.next === 'return' && state.ready ? 'Due' : state.done + '/6'}</strong>
        </button>;
      })}</div>
    </div>
    <div key={selected.id} className="lj-card squircle-panel">
      <GlowingEffect targetId="living-graph-detail" targetLabel="Living Japanese · Skill Detail" />
      <Scene routeId={selected.id} title={selected.title} register={selected.register} />
      <div className="lj-kicker">{selected === advice ? 'AI.RI’s pick · ' : ''}Can-do {order(selected)}</div>
      <h2>{selected.title}</h2>
      <p className="lj-muted">{formatPartnerRole(selected)} · {selected.register}</p>
      <button className="lj-primary" onClick={() => choose(selected)}>{status.ready && status.next ? 'Continue' : 'Practice again'} <ArrowRight size={16}/></button>
      {!status.next && <div className="lj-inline">
        <button onClick={()=>choose(selected,true)}>Revisit recall</button>
        <small>Same situation. {now < status.lastPractice + interval
          ? 'Unaided practice counts again after ' + stamp(status.lastPractice + interval) + '.'
          : 'An unaided answer can update your practice record.'}</small>
      </div>}
      {!status.ready && <small>Repeating this route resets the {formatRecallInterval(status.scheduledInterval)} recall check. Choose another stop to keep your time.</small>}
      <p className="lj-jp" lang="ja">{modelText(selected)} <Audio text={modelText(selected)}/></p>
      <p>{selected.gloss}</p>
      <p className="lj-muted">{sanitizeLivingCopy(selected.tip)}</p>
      {selected.requires.length > 0 && <div className="lj-inline">Builds on {selected.requires.map(id =>
        <button key={id} onClick={() => setSelected(find(id))}>{status.missing.includes(id) ? '○' : '✓'} {find(id).title}</button>)}</div>}
      <div className="lj-log">{steps.map(step => {
        const item = skill(save,selected,step);
        return <div key={step}><span>{labels[step]}</span><span>{item ? item.outcome + ' · ' + item.attempts + (item.attempts===1?' try':' tries') :
          step === 'return' && status.due ? status.ready ? 'Ready' : stamp(status.due) : 'Unseen'}</span></div>;
      })}</div>
      <p>{status.independent} unaided · {status.done} explored</p>
    </div>
  </div>;
}

function Journal({save,update}: Props) {
  const [query,setQuery] = useState('');
  const vocab=Object.entries(save.living?.items??{}).filter(([key])=>wordBank.has(key));
  const topWeaknesses = getTopGrammarWeaknesses(save, 6);
  const ids = Object.keys(senses).filter(id => senses[id].join(' ').toLowerCase().includes(query.toLowerCase().trim()));

  // 6-Axis Can-do Proficiency Portfolio (honest Practice provenance)
  const immersionItems = IMMERSION_SNIPPETS.map((s) => save.living?.items[`${s.id}/immersion`]);
  const immersionDone = immersionItems.filter((i) => i?.complete).length;
  const immersionSolo = immersionItems.filter((i) => i?.lastIndependent).length;
  const grammarQuizzesDone = Object.keys(save.living?.grammar?.quizzes ?? {}).length;
  const grammarPuzzlesDone = Object.keys(save.living?.grammar?.puzzles ?? {}).length;

  const portfolioAxes: Array<{
    title: string;
    subtitle: string;
    explored: number;
    unaided: number;
    total: number;
    attempts: number;
  }> = [
    ...([
      ['Formation (Build)', 'Word order & slot building', ['build'] as Step[]],
      ['Listening', 'Natural spoken audio comprehension', ['listen'] as Step[]],
      ['Interaction (Adapt & Reply)', 'Live conversational turns', ['change', 'reply'] as Step[]],
      ['Transfer (New Scene)', 'Applying patterns in fresh contexts', ['transfer'] as Step[]],
      ['Delayed Recall', 'FSRS spaced return verification', ['return'] as Step[]],
    ] as const).map(([title, subtitle, group]) => {
      const items = routes.flatMap((r) => group.map((s) => skill(save, r, s)));
      return {
        title,
        subtitle,
        explored: items.filter((s) => s?.complete).length,
        unaided: items.filter((s) => s?.lastIndependent).length,
        total: items.length,
        attempts: items.reduce((n, s) => n + (s?.attempts ?? 0), 0),
      };
    }),
    {
      title: 'Immersion & Grammar Lab',
      subtitle: `${immersionDone}/${IMMERSION_SNIPPETS.length} snippets · ${grammarQuizzesDone} quizzes · ${grammarPuzzlesDone} sandboxes`,
      explored: immersionDone + grammarQuizzesDone + grammarPuzzlesDone,
      unaided: immersionSolo + grammarQuizzesDone + grammarPuzzlesDone,
      total: IMMERSION_SNIPPETS.length + PARTICLE_LESSONS.length + SANDBOX_PUZZLES.length,
      attempts: immersionItems.reduce((n, s) => n + (s?.attempts ?? 0), 0) + grammarQuizzesDone + grammarPuzzlesDone,
    },
  ];

  const tierPortfolio = [1, 2, 3, 4].map((t) => {
    const tierRoutes = routes.filter((r) => getRouteDifficultyTier(r).tier === t);
    const completed = tierRoutes.filter((r) => Boolean(skill(save, r, 'transfer')?.complete)).length;
    const independent = tierRoutes.filter((r) => Boolean(skill(save, r, 'transfer')?.lastIndependent)).length;
    return {
      tier: t,
      label:
        t === 1
          ? 'Tier 1 · Foundation'
          : t === 2
            ? 'Tier 2 · Daily Life'
            : t === 3
              ? 'Tier 3 · Everyday & Media'
              : 'Tier 4 · Register & Nuance',
      completed,
      independent,
      total: tierRoutes.length,
    };
  });

  return <div className="lj-graph">
    <div>
      <div className="lj-kicker-row" style={{ marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>Can-do Proficiency Portfolio</h2>
        <span className="lj-pass-pill" title="Self-paced practice evidence; not an official JLPT/CEFR certificate">
          Practice · Self-Paced ({routes.length} routes)
        </span>
      </div>
      <p className="lj-muted">Explored includes studied examples. Unaided counts first answers without help, including independent retries after each route’s FSRS recall interval.</p>
      {topWeaknesses.length > 0 && (
        <div className="lj-card squircle-panel" style={{ marginBottom: 14, padding: 14 }}>
          <strong style={{ fontSize: 13 }}>Tracked Grammar &amp; Particle Traps</strong>
          <div className="lj-inline" style={{ marginTop: 8, gap: 6 }}>
            {topWeaknesses.map((w) => (
              <span key={w.tag} className="lj-kicker" title={w.tip} style={{ border: '1px solid rgba(245,158,11,0.4)', borderRadius: 999, padding: '3px 9px' }}>
                {w.label} · {w.misses - w.recoveries} active
              </span>
            ))}
          </div>
          <small className="lj-muted" style={{ display: 'block', marginTop: 6 }}>
            {topWeaknesses[0].tip}
          </small>
        </div>
      )}
      <div data-testid="living-cando-portfolio">
        {portfolioAxes.map((ax) => (
          <div className="lj-meter" key={ax.title}>
            <strong>{ax.title}</strong>
            <small>
              {ax.explored}/{ax.total} explored · {ax.unaided} unaided · {ax.attempts} {ax.attempts === 1 ? 'try' : 'tries'} ({ax.subtitle})
            </small>
            <div>
              <i style={{ width: `${Math.min(100, (ax.explored / Math.max(1, ax.total)) * 100)}%` }} />
              <b style={{ width: `${Math.min(100, (ax.unaided / Math.max(1, ax.total)) * 100)}%` }} />
            </div>
          </div>
        ))}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, margin: '14px 0' }}>
          {tierPortfolio.map((tp) => (
            <div key={tp.tier} className="lj-card squircle-panel" style={{ padding: '10px 12px' }}>
              <span className="lj-kicker">{tp.label}</span>
              <strong style={{ display: 'block', fontSize: 17, marginTop: 4 }}>
                {tp.completed}/{tp.total} <small className="lj-muted" style={{ fontSize: 11 }}>cleared</small>
              </strong>
              <small className="lj-muted">{tp.independent} unaided transfer</small>
            </div>
          ))}
        </div>
      </div>
      <h3>Reverse recall</h3>
      <p>{vocab.length} {vocab.length===1?'word':'words'} tried · {vocab.filter(([,s])=>s.lastIndependent).length} unaided · {save.living?.focus?.length??0} kanji selected</p>
      <h3>Recent attempts</h3>
      <div className="lj-log">{save.living?.history.slice(-8).reverse().map(event =>
        <div key={event.id}><span>{event.activity==='vocab'? 'Recall · '+wordBank.get(event.itemId)?.word : event.activity==='immersion' ? 'Immersion · '+(IMMERSION_SNIPPETS.find(s=>event.itemId===s.id+'/immersion')?.title ?? 'Snippet') : find(event.itemId.split('/')[0]).title+' · '+labels[event.activity]}<small>{stamp(event.timestamp)} · Try {event.attemptCount}
            {event.aids.length > 0 && ' · ' + event.aids.join(', ')}</small></span>
          <span>{event.outcome}<small>+{event.xp} XP</small></span></div>)}</div>
      {!save.living?.serial && <p>Your first exercise will appear here.</p>}
    </div>
    <div className="lj-card squircle-panel"><h2>Words in use</h2>
      <input type="search" aria-label="Search expressions" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try 駅, えき or station"/>
      <SenseList ids={ids} {...{save,update}}/>
      {!ids.length && <p>No matches in this route.</p>}
    </div>
  </div>;
}

function shuffled(length: number) {
  const indices = Array.from({length},(_,i)=>i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [indices[i],indices[j]] = [indices[j],indices[i]];
  }
  if (indices.every((n,i) => n === i)) indices.push(indices.shift()!);
  return indices;
}

type ExerciseProps = Props & {
  route: Route;
  step: Step;
  advance: () => void;
  openGrammar: (tab?: GrammarStudioTab) => void;
  previous?: string;
  remember: (s: string) => void;
};
function Exercise({save,update,route:r,step,advance,openGrammar,previous,remember}: ExerciseProps) {
  const build = step === 'build';
  const listen = step === 'listen';
  const [rawIncoming, rawGoal] = prompt(r, step, save);
  const incoming = sanitizeLivingCopy(rawIncoming);
  const goal = sanitizeLivingCopy(rawGoal);
  const partnerRole = formatPartnerRole(r);
  const savedChoice=skill(save,r,'change')?.choice;
  const branchOffset = savedChoice === 1 ? (r.world?.branchSplit ?? 2) : 0;
  const replyTo=previous || (savedChoice!==undefined?r.turns[0][2+branchOffset]:undefined);
  const [aids, setAids] = useState<Submission['aids']>(() => {
    const pending = save.living?.pending?.[r.id+'/'+step];
    return pending && Date.now()-pending.at < interval ? pending.aids : [];
  });
  const [started] = useState(Date.now);
  const [draft,setDraft] = useState('');
  const [heard,setHeard] = useState(false);

  const activeWeaknessKey = getTopGrammarWeaknesses(save, 3).map((w) => w.tag).join(',');
  // Rich Pre-Build Examples Briefing + AI.RI Guided Scenario Dossier + 5-Round Forge
  const briefing = useMemo(
    () => buildLessonBriefing(r, activeWeaknessKey ? activeWeaknessKey.split(',') : undefined),
    [r, activeWeaknessKey]
  );
  const dossier = useMemo(
    () => buildAiriScenarioBriefing(r, briefing, order(r)),
    [r, briefing]
  );
  const routeReadiness = useMemo(() => getRouteKanjiReadiness(save, r), [save, r]);
  const activeRouteTrap = useMemo(() => getGrammarCoachingCue(save, r), [save, r]);
  const liveWarmupCoachBody = useMemo(() => {
    const lines = [dossier.coachBriefingBody];
    if (routeReadiness.totalKanji > 0 && routeReadiness.knownChars.length > 0) {
      const knownSample = routeReadiness.knownChars.slice(0, 5).join('・');
      const tail =
        routeReadiness.newChars.length > 0
          ? ` New here: 「${routeReadiness.newChars.slice(0, 3).join('」「')}」.`
          : ' Every kanji in this lesson is already familiar from Mode 1.';
      lines.push(
        `Kurogane sync: You know ${routeReadiness.knownChars.length}/${routeReadiness.totalKanji} kanji here (${knownSample}).${tail}`
      );
    }
    if (activeRouteTrap) {
      lines.push(`Trap watch: ${activeRouteTrap.label}. ${activeRouteTrap.tip}`);
    }
    return lines.join('\n');
  }, [dossier.coachBriefingBody, routeReadiness, activeRouteTrap]);
  // Step-specific Word Bank GUARANTEES 100% of active authored answer words (e.g. 南口) are clickable!
  // Shuffled per route+step so chips never sit in answer order.
  const stepWordBank = useMemo(
    () => getStepWordBank(r, step, briefing, save),
    [r, step, briefing, save]
  );
  const shuffledWordBank = useMemo(() => {
    if (stepWordBank.length <= 1) return stepWordBank;
    const orderIdx = shuffled(stepWordBank.length);
    return orderIdx.map((idx) => stepWordBank[idx]).filter(Boolean);
  }, [r.id, step, stepWordBank]);
  const [inspectedWord, setInspectedWord] = useState<InspectedWordLexicon | null>(null);
  useEffect(() => {
    setInspectedWord(null);
  }, [r.id, step]);
  // Default Furigana ON for Tier 1-2 beginners so unstudied kanji walls never overwhelm!
  const [showPromptFurigana, setShowPromptFurigana] = useState<boolean>(
    () => briefing.difficultyTier <= 2
  );
  // Interactive `?` Guide Arrow overlay driven by AI.RI + Literal JP Flow toggle
  const [guideOpen, setGuideOpen] = useState(false);
  const [showLiteralFlow, setShowLiteralFlow] = useState(true);
  const [audioDrillPeek, setAudioDrillPeek] = useState(false);

  const [revisiting] = useState(()=>!!skill(save,r,step));
  const [buildPhase, setBuildPhase] = useState<'examples' | 'forge'>(() =>
    build && !revisiting ? 'examples' : 'forge'
  );
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillRoundSet, setDrillRoundSet] = useState(1);
  const [drillCompletedCount, setDrillCompletedCount] = useState(0);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [drillPassedCurrent, setDrillPassedCurrent] = useState(false);
  const [placedTileIds, setPlacedTileIds] = useState<string[]>([]);
  // Per-drill walkthrough toggle: Drill 1 defaults ON, Drills 2-5 default OFF (1-tap ON anytime!)
  const [walkthroughOverride, setWalkthroughOverride] = useState<Record<number, boolean>>({});
  // Session-local learned words (merged with save.living.learnedWords + completed routes + Mode 1/2)
  const [sessionLearnedWords, setSessionLearnedWords] = useState<string[]>([]);
  const activeDrill = briefing.drills[drillIdx] ?? briefing.drills[0];
  const [showDrillReadings, setShowDrillReadings] = useState(true);
  const [shuffledDrillOrder, setShuffledDrillOrder] = useState<number[]>(() =>
    shuffled((briefing.drills[0]?.bankTiles.length ?? 1))
  );

  // Live learner word familiarity across save + earlier drills completed in this session
  const knownWords = useMemo(
    () => getKnownLivingWords(save, sessionLearnedWords),
    [save, sessionLearnedWords]
  );

  // Detect any brand-new / unstudied words appearing on THIS exact drill
  const activeNewWords = useMemo(
    () => (activeDrill ? getDrillNewWordBriefings(activeDrill, knownWords) : []),
    [activeDrill, knownWords]
  );

  // Generalized interactive video-game walkthrough for ANY drill (default ON for Drill 1; 1-tap ON for Drills 2-5)
  const activeWalkthrough = useMemo(
    () => (activeDrill ? buildDrillWalkthrough(r, activeDrill, knownWords) : null),
    [r, activeDrill, knownWords]
  );
  const inForge = build && buildPhase === 'forge';
  const walkthroughEnabledForDrill =
    drillIdx in walkthroughOverride ? walkthroughOverride[drillIdx] : drillIdx === 0;
  const walkthroughActive = Boolean(
    inForge && activeWalkthrough && !drillPassedCurrent && walkthroughEnabledForDrill
  );
  const walkthroughStepIdx = walkthroughActive ? placedTileIds.length : -1;
  const activeWalkthroughStep =
    walkthroughActive && activeWalkthrough && walkthroughStepIdx < activeWalkthrough.steps.length
      ? activeWalkthrough.steps[walkthroughStepIdx]
      : null;
  const walkthroughReadyToCheck = Boolean(
    walkthroughActive &&
      activeWalkthrough &&
      placedTileIds.length >= activeWalkthrough.steps.length
  );
  // Pick the first unused tile in the shuffled bank matching the current step's text
  // (cleanly handles duplicate identical tiles such as two 「に」 tiles without soft-locking)
  const spotlightTileId = useMemo(() => {
    if (!activeWalkthroughStep || !activeDrill) return null;
    for (const tileIndex of shuffledDrillOrder) {
      const candidate = activeDrill.bankTiles[tileIndex];
      if (!candidate || placedTileIds.includes(candidate.id)) continue;
      if (candidate.text === activeWalkthroughStep.tile.text) {
        return candidate.id;
      }
    }
    return activeWalkthroughStep.tile.id;
  }, [activeWalkthroughStep, activeDrill, shuffledDrillOrder, placedTileIds]);

  const drillScopedCoachBody = useMemo(
    () =>
      activeDrill
        ? buildDrillScopedCoachTip(r, activeDrill, drillIdx, briefing.drills.length, {
            knownWords,
            drillPassed: drillPassedCurrent,
          })
        : '',
    [r, activeDrill, drillIdx, briefing.drills.length, knownWords, drillPassedCurrent]
  );

  // Auto-voice AI.RI's guided scenario intro once when entering a fresh lesson Warmup
  const spokeIntroRouteRef = useRef<string>('');
  useEffect(() => {
    if (!build || buildPhase !== 'examples') return;
    if (spokeIntroRouteRef.current === r.id) return;
    spokeIntroRouteRef.current = r.id;
    speakAiriVoice(dossier.spokenIntroJp, {
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    });
  }, [build, buildPhase, r.id, dossier.spokenIntroJp]);

  // Step-by-step AI.RI voiceover during active walkthrough: speaks over each highlighted word!
  // On Step 0 speaks immediately; on Steps 1..N waits 720ms so the clicked tile's Ui pronunciation finishes cleanly first.
  const lastSpokenStepRef = useRef<string>('');
  useEffect(() => {
    if (!walkthroughActive || !activeWalkthrough) return;
    const stepKey = `${r.id}:${drillRoundSet}:${drillIdx}:${placedTileIds.length}`;
    if (lastSpokenStepRef.current === stepKey) return;
    lastSpokenStepRef.current = stepKey;

    const spokenText = walkthroughReadyToCheck
      ? activeWalkthrough.readyToCheckJp
      : placedTileIds.length === 0
        ? activeWalkthrough.introSpokenJp
        : activeWalkthroughStep?.spokenCueJp ?? '';
    if (!spokenText) return;

    const delayMs = placedTileIds.length === 0 ? 120 : 720;
    const timer = window.setTimeout(() => {
      speakAiriVoice(spokenText, {
        emotion: 'normal',
        voisonaPresetId: 'default_deadpan',
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    walkthroughActive,
    activeWalkthrough,
    activeWalkthroughStep,
    walkthroughReadyToCheck,
    r.id,
    drillRoundSet,
    drillIdx,
    placedTileIds.length,
  ]);

  // When entering Drills 2-5 (non-audioFirst) with NEW unstudied words, AI.RI voices a brief intro over the first new word!
  const spokeNewWordsDrillRef = useRef<string>('');
  useEffect(() => {
    if (!inForge || walkthroughActive || drillPassedCurrent || !activeDrill || activeDrill.audioFirst) return;
    if (drillIdx === 0 || activeNewWords.length === 0) return;
    const key = `${r.id}:${drillRoundSet}:${drillIdx}`;
    if (spokeNewWordsDrillRef.current === key) return;
    spokeNewWordsDrillRef.current = key;
    speakAiriVoice(activeNewWords[0].spokenCueJp, {
      emotion: 'normal',
      voisonaPresetId: 'default_deadpan',
    });
  }, [inForge, walkthroughActive, drillPassedCurrent, activeDrill, drillIdx, activeNewWords, r.id, drillRoundSet]);

  // Sync furigana visibility, audio-first peek, scroll position & reshuffle cleanly whenever moving to a new Build drill
  useEffect(() => {
    if (!build || !activeDrill) return;
    setShowDrillReadings(!activeDrill.hideFuriganaByDefault);
    setShuffledDrillOrder(shuffled(activeDrill.bankTiles.length));
    setPlacedTileIds([]);
    setDrillError(null);
    setDrillPassedCurrent(false);
    setAudioDrillPeek(false);
    if (buildPhase === 'forge') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (activeDrill.audioFirst) {
        speakAiriVoice(activeDrill.targetSentence, {
          emotion: 'normal',
          voisonaPresetId: 'dictionary_crisp',
        });
      }
    }
  }, [build, buildPhase, drillIdx, drillRoundSet, activeDrill]);

  const [wordBankOpen, setWordBankOpen] = useState<boolean>(() => !build && !listen);
  const [indices] = useState(()=>shuffled(listen ? 3 : modelParts(r).length));
  const [feedback,setFeedback] = useState<LivingSmartEvalResult & {studied:boolean}>();
  const [evaluating,setEvaluating] = useState(false);
  const evalAbortRef = useRef<AbortController | null>(null);
  const [isolated,setIsolated] = useState(false);
  const [keyboard,setKeyboard] = useState(false);
  const finalTask = step === 'transfer' || step === 'return';
  const answer = build ? modelText(r) : draft;
  const adaptiveBar = computeAdaptiveLivingThreshold(r, step, save);
  const assisted = (aid: Submission['aids'][number]) => {
    const now = Date.now();
    setAids(old => [...new Set([...old,aid])]);
    update(prev => noteAid(prev,r,step,aid,now));
  };
  const finished = feedback?.verdict === 'match' || feedback?.studied;
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (feedback) result.current?.focus();
  },[feedback]);
  useEffect(() => () => {
    evalAbortRef.current?.abort();
    stopJapaneseSpeech();
  },[]);

  const placedTiles: ForgeTile[] = useMemo(() => {
    if (!activeDrill) return [];
    const byId = new Map(activeDrill.bankTiles.map((t) => [t.id, t]));
    return placedTileIds.map((id) => byId.get(id)).filter((t): t is ForgeTile => Boolean(t));
  }, [activeDrill, placedTileIds]);

  function checkCurrentBuildDrill() {
    if (!activeDrill || drillPassedCurrent) return;
    const expectedText = activeDrill.correctTiles.map((t) => t.text).join('');
    const userText = placedTiles.map((t) => t.text).join('');
    const pickedDecoy = placedTiles.find((t) => t.isDecoy);

    if (userText === expectedText) {
      playSound(drillIdx === briefing.drills.length - 1 ? 'perfect' : 'correct');
      setDrillError(null);
      setDrillPassedCurrent(true);
      const nextDone = drillCompletedCount + 1;
      setDrillCompletedCount(nextDone);
      // Record every tile in this completed drill as learned in session + persistent Living save!
      const learnedNow = activeDrill.correctTiles.map((t) => t.text);
      setSessionLearnedWords((prev) => [...new Set([...prev, ...learnedNow])]);
      update((prev) => recordLivingLearnedWords(prev, learnedNow));
      // Speak the completed natural Japanese sentence in Ui's dictionary_crisp voice!
      speakAiriVoice(activeDrill.targetSentence, {
        emotion: 'normal',
        voisonaPresetId: 'dictionary_crisp',
        force: true,
      });

      // Completing Drill 3 (last drill of set 1) marks the Build step complete in save!
      if (drillIdx >= briefing.drills.length - 1 && !finished) {
        const now = Date.now();
        const evaluated = evaluateLivingTier1(r, 'build', modelText(r), save);
        const sub: Submission = {
          id: (save.living?.serial ?? 0) + 1,
          route: r,
          step: 'build',
          answer: modelText(r),
          now,
          elapsedMs: now - started,
          aids,
          studied: false,
        };
        update((prev) => recordLiving(prev, sub));
        setFeedback({ ...evaluated, studied: false });
      }
      return;
    }

    playSound('wrong');
    if (pickedDecoy) {
      setDrillError(
        `Watch out for the decoy tile 「${pickedDecoy.text}」 (${pickedDecoy.gloss}). Swap it out for the right particle or ending.`
      );
    } else if (placedTiles.length !== activeDrill.correctTiles.length) {
      setDrillError(
        `This sentence needs ${activeDrill.correctTiles.length} phrase tiles (you placed ${placedTiles.length}).`
      );
    } else {
      setDrillError(
        `Almost there, check the phrase order against the pattern 「${briefing.patternSkeleton}」.`
      );
    }
    speakLivingOutcome('miss', drillIdx + placedTiles.length);
  }

  function advanceBuildDrill() {
    playSound('uiClick');
    if (drillIdx + 1 < briefing.drills.length) {
      setDrillIdx((i) => i + 1);
    } else {
      advance();
    }
  }

  function startExtraGrindSet() {
    playSound('choiceSelect');
    setFeedback(undefined);
    setDrillRoundSet((n) => n + 1);
    setDrillIdx(0);
    setDrillPassedCurrent(false);
    setDrillError(null);
  }

  async function submit(studied = false) {
    if (finished || evaluating || (!studied && (feedback || !answer.trim()))) return;

    evalAbortRef.current?.abort();
    const controller = new AbortController();
    evalAbortRef.current = controller;

    let evaluated: LivingSmartEvalResult;
    if (studied || build || listen) {
      evaluated = evaluateLivingTier1(r, step, answer, save);
    } else {
      const tier1 = evaluateLivingTier1(r, step, answer, save);
      if (!tier1.needsGeminiUpgrade) {
        evaluated = tier1;
      } else {
        setEvaluating(true);
        playSound('uiClick');
        // Speak AI.RI's thinking line aloud in Ui's calm default_deadpan voice!
        const thinkLine =
          THINKING_VOICE_LINES[(save.living?.serial ?? 0) % THINKING_VOICE_LINES.length];
        speakAiriVoice(thinkLine.jp, {
          emotion: 'normal',
          voisonaPresetId: 'default_deadpan',
        });
        try {
          evaluated = await evaluateLivingWithSmartGrader({
            route: r,
            step,
            input: answer,
            save,
            previousReply: replyTo,
            signal: controller.signal,
          });
        } finally {
          if (!controller.signal.aborted) {
            setEvaluating(false);
          }
        }
        if (controller.signal.aborted) return;
      }
    }

    const now = Date.now();
    const sub: Submission = {
      id: (save.living?.serial ?? 0) + 1,
      route: r,
      step,
      answer,
      now,
      elapsedMs: now - started,
      aids: studied ? [...aids, 'example'] : aids,
      studied,
      semanticOverride: !studied
        ? {
            verdict: evaluated.verdict,
            choice: evaluated.detectedBranch,
            note: evaluated.note,
          }
        : undefined,
    };
    update((prev) => recordLiving(prev, sub));
    setFeedback({ ...evaluated, studied });

    if (studied) {
      playSound('learned');
      speakAiriVoice('まずは、例文の形を見てみよう。次は自分で書けるよ。', {
        emotion: 'normal',
        voisonaPresetId: 'gentle_care',
      });
    } else if (evaluated.verdict === 'match') {
      playSound(aids.length === 0 && !build && evaluated.score >= 90 ? 'perfect' : 'correct');
      if (evaluated.airiJpLead) {
        speakAiriVoice(evaluated.airiJpLead, {
          emotion: evaluated.airiEmotion,
          voisonaPresetId: evaluated.airiPresetId,
        });
      } else {
        speakLivingOutcome('match', sub.id);
      }
    } else {
      playSound('wrong');
      if (evaluated.airiJpLead) {
        speakAiriVoice(evaluated.airiJpLead, {
          emotion: evaluated.airiEmotion,
          voisonaPresetId: evaluated.airiPresetId,
        });
      } else {
        speakLivingOutcome('miss', sub.id);
      }
    }
    if (step === 'change' && (studied || evaluated.verdict === 'match')) {
      remember(studied ? evaluated.example : answer);
    }
  }

  const axisBadge = (label: string, rating: AxisRating) => (
    <span className={`lj-axis lj-axis-${rating}`} key={label}>
      <i>{rating === 'pass' ? '✓' : rating === 'partial' ? '~' : '×'}</i>
      {label}
    </span>
  );

  const log = save.living?.history.at(-1);
  const transcript = aids.includes('transcript');
  const reveal = !!finished || aids.includes('coach');
  const visibleKanji=indexChars(finished ? (feedback.nativeAlternative || feedback.example) : build ? modelText(r) : listen ? transcript ? r.listen[0] : '' : incoming);

  // Live `?` Guide coaching text & pointing target key driven by AI.RI
  const guidePlan = build
    ? buildPhase === 'examples'
      ? {
          target: 'start_forge',
          jpLead: '……まずは例文から見てみよう。',
          enText: `1) Study the color-coded pattern slots and tap Hear on each example. 2) Tap any word chip to hear Ui. 3) Press Start ${briefing.drills.length}-Round Sentence Forge below.`,
        }
      : drillPassedCurrent
        ? {
            target: 'next_drill',
            jpLead: '……よし、次へ進めるよ。',
            enText: drillIdx + 1 < briefing.drills.length
              ? `Drill ${drillIdx + 1} is locked. Press Next Drill (${drillIdx + 2}/${briefing.drills.length}) to practice the next variation.`
              : `All ${briefing.drills.length} drills are done. Press Continue to Listening, or hit Grind More Drills for extra repetition.`,
          }
        : placedTileIds.length === 0
          ? {
              target: 'tile_bank',
              jpLead: '……下の単語をタップして並べてみて。',
              enText: activeDrill.audioFirst
                ? 'Press Hear target audio first, then tap the Japanese phrase tiles below in order.'
                : 'Tap the Japanese phrase tiles below in order (remember: the verb goes LAST). Ui reads each word aloud as you tap it.',
            }
          : {
              target: 'check_drill',
              jpLead: '……確認の準備ができたよ。',
              enText: `Press Check Drill ${drillIdx + 1}/${briefing.drills.length} to verify your sentence order and hear the full sentence spoken aloud.`,
            }
    : listen
      ? !heard && !transcript
        ? {
            target: 'listen_play',
            jpLead: '……まずは音を聴いてみよう。',
            enText: 'Press Play message to hear Ui speak the Japanese line before picking the answer.',
          }
        : finished
          ? {
              target: 'next_step',
              jpLead: '……聴き取れたね。次へ行こう。',
              enText: 'Press Continue to move on to replying in your own Japanese.',
            }
          : {
              target: 'listen_choices',
              jpLead: '……当てはまる言葉を選んで。',
              enText: 'Tap the option matching what you heard (each button reads itself aloud so you can compare), then press Check answer.',
            }
      : finished
        ? {
            target: 'next_step',
            jpLead: '……記録完了。次へ進もう。',
            enText: 'Read the target phrasing on the left (or click it to hear Ui), then press Continue to move forward.',
          }
        : draft.trim().length === 0
          ? {
              target: 'wordbank',
              jpLead: '……単語バンクの＋を押せば入るよ。',
              enText: 'Need a word? Tap a Word Bank chip to hear Ui read it, or tap its + button to insert it straight into your reply box (and hear it too!).',
            }
          : {
              target: 'check_answer',
              jpLead: '……準備ができたら送ってみて。',
              enText: 'Press Check answer right under me (or hit Enter). AI.RI grades meaning, grammar, naturalness, and politeness; any natural Japanese works.',
            };

  return <div className="lj-stage lj-exercise">
    <div className="lj-card squircle-panel">
      <GlowingEffect targetId="living-exercise-card" targetLabel="Living Japanese · Exercise Card" />
      <div className="lj-kicker-row">
        <div className="lj-kicker">
          {build
            ? buildPhase === 'examples'
              ? `Warmup · Study Examples (${briefing.examples.length})`
              : `Sentence Forge · Drill ${drillIdx + 1}/${briefing.drills.length}${drillRoundSet > 1 ? ` · Grind Set #${drillRoundSet}` : ''}`
            : listen
              ? 'Listening Check'
              : step === 'return'
                ? revisiting
                  ? 'Recall Practice'
                  : 'Delayed Recall'
                : step === 'transfer'
                  ? revisiting
                    ? 'Situation Review'
                    : 'New Situation'
                  : r.id === 'notice'
                    ? 'Notice Board'
                    : 'Messages · ' + partnerRole}{' '}
          · {briefing.difficultyLabel}
        </div>
        <div className="lj-inline" style={{ margin: 0, gap: 6 }}>
          {!build && !listen && (
            <span className="lj-pass-pill" title={adaptiveBar.explanation} data-testid="living-adaptive-threshold">
              Pass ≥ {adaptiveBar.threshold}% · {adaptiveBar.tierLabel}
            </span>
          )}
          <button
            type="button"
            className={`lj-mini-btn lj-guide-btn ${guideOpen ? 'is-active' : ''}`}
            data-testid="living-guide-toggle"
            aria-pressed={guideOpen}
            title="Show interactive pointing arrow guide with AI.RI"
            onClick={() => {
              const nextOpen = !guideOpen;
              setGuideOpen(nextOpen);
              playSound('uiClick');
              if (nextOpen) {
                speakAiriVoice(guidePlan.jpLead, {
                  emotion: 'normal',
                  voisonaPresetId: 'default_deadpan',
                  force: true,
                });
              }
            }}
          >
            <HelpCircle size={13} />
            <span>{guideOpen ? 'Hide ?' : '? Guide'}</span>
          </button>
        </div>
      </div>

      {build && buildPhase === 'examples' ? (
        <div className="lj-warmup" data-testid="living-examples-warmup">
          {/* Compact Scenario Header & 4-Step Roadmap (Roleplay briefing lives inside AI.RI's bubble on the right: zero duplication!) */}
          <div className="lj-airi-dossier" data-testid="living-airi-dossier">
            <div className="lj-kicker-row">
              <span className="lj-goal-tag">
                <Sparkles size={13} />
                {dossier.scenarioCode}
              </span>
              <button
                type="button"
                data-sfx="custom"
                data-testid="living-repeat-intro-btn"
                className="lj-mini-btn lj-repeat-intro-btn"
                onClick={() =>
                  speakAiriVoice(dossier.spokenIntroJp, {
                    emotion: 'normal',
                    voisonaPresetId: 'default_deadpan',
                    force: true,
                  })
                }
              >
                <Volume2 size={13} />
                <span>Repeat Intro</span>
              </button>
            </div>

            <div className="lj-dossier-title-row">
              <button
                type="button"
                data-sfx="custom"
                className="lj-speak-title-btn"
                title="Click to hear Ui pronounce the Japanese scenario title"
                onClick={() =>
                  speakAiriVoice(dossier.jpTitleReading || dossier.jpTitle, {
                    emotion: 'normal',
                    voisonaPresetId: 'dictionary_crisp',
                    force: true,
                  })
                }
              >
                <strong lang="ja">
                  <ruby>
                    {dossier.jpTitle}
                    <rt>{dossier.jpTitleReading !== dossier.jpTitle ? dossier.jpTitleReading : ''}</rt>
                  </ruby>
                </strong>
                <Volume2 size={15} />
              </button>
              <span className="lj-muted">{r.title}</span>
            </div>

            <ol className="lj-dossier-steps lj-dossier-steps-grid">
              {dossier.stepRoadmapLines.map((line, i) => (
                <li key={i}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <p>{line.replace(/^\d+\.\s*/, '')}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="lj-skeleton-banner">
            <div className="lj-kicker-row">
              <span className="lj-native-label" style={{ marginBottom: 0 }}>Visual Sentence Blueprint</span>
              <button
                type="button"
                className="lj-mini-btn"
                onClick={() => setShowLiteralFlow((v) => !v)}
              >
                {showLiteralFlow ? 'Hide literal order' : 'Show literal order'}
              </button>
            </div>
            <div className="lj-blueprint-slots" data-testid="living-slot-blueprint">
              {briefing.patternSlots.map((slot, i) => {
                const meta = SLOT_ROLE_META[slot.role];
                return (
                  <button
                    key={i}
                    type="button"
                    data-sfx="custom"
                    className="lj-blueprint-pill"
                    style={{ '--slot-color': meta.color } as React.CSSProperties}
                    title={`Hear 「${slot.word}」 (${slot.reading}): ${slot.gloss}`}
                    onClick={() =>
                      speakAiriVoice(slot.reading || slot.word, {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        speechKind: 'isolated_vocab',
                        force: true,
                      })
                    }
                  >
                    <small>{meta.label}</small>
                    <strong lang="ja">{slot.word}</strong>
                    {slot.reading !== slot.word && <span lang="ja">{slot.reading}</span>}
                  </button>
                );
              })}
            </div>
            {showLiteralFlow && (
              <div className="lj-literal-flow">
                <b>Japanese order:</b> {briefing.literalGloss}
              </div>
            )}
            <p>{sanitizeLivingCopy(r.tip)}</p>
            <button
              type="button"
              className="lj-mini-btn"
              style={{ justifySelf: 'start', marginTop: 4 }}
              onClick={() => openGrammar(briefing.grammarTopic)}
            >
              <Layers size={12} /> Open matching Grammar Lab card →
            </button>
          </div>

          <div className="lj-examples-list">
            {briefing.examples.map((ex, i) => (
              <div key={i} className="lj-example-row">
                <div className="lj-example-main">
                  <span className="lj-example-tag">{ex.tag}</span>
                  <div className="lj-example-jp" lang="ja">{ex.jp}</div>
                  <div className="lj-example-reading" lang="ja">{ex.reading}</div>
                  <div className="lj-example-en">{sanitizeLivingCopy(ex.en)}</div>
                  {showLiteralFlow && ex.literalFlow && (
                    <div className="lj-example-literal">JP flow: {ex.literalFlow}</div>
                  )}
                </div>
                <Audio text={ex.jp} label="Hear" />
              </div>
            ))}
          </div>

          <div className="lj-wordbank-block">
            <div className="lj-native-label">Key Words &amp; Particles in This Lesson (tap to hear Ui)</div>
            <div className="lj-word-chips">
              {briefing.keyWords.map((w) => (
                <button
                  key={w.word}
                  type="button"
                  data-sfx="custom"
                  className="lj-word-chip"
                  onClick={() =>
                    speakAiriVoice(w.reading || w.word, {
                      emotion: 'normal',
                      voisonaPresetId: 'dictionary_crisp',
                      speechKind: 'isolated_vocab',
                      force: true,
                    })
                  }
                >
                  <strong lang="ja">{w.word}</strong>
                  {w.reading !== w.word && <span lang="ja">{w.reading}</span>}
                  <em>{w.meaning}</em>
                </button>
              ))}
            </div>
          </div>

          <div className={`lj-inline lj-actions ${guideOpen && guidePlan.target === 'start_forge' ? 'lj-guide-focus' : ''}`}>
            {guideOpen && guidePlan.target === 'start_forge' && (
              <span className="lj-guide-pointer" aria-hidden="true">
                <ArrowDown size={13} /> Click here first
              </span>
            )}
            <button
              type="button"
              data-testid="living-start-forge-btn"
              className="lj-primary"
              onClick={() => {
                playSound('choiceSelect');
                speakAiriVoice('よし、五問続けて組み立ててみよう。', {
                  emotion: 'normal',
                  voisonaPresetId: 'default_deadpan',
                });
                setBuildPhase('forge');
              }}
            >
              Start {briefing.drills.length}-Round Sentence Forge <ArrowRight size={16} />
            </button>
          </div>
        </div>
      ) : build ? (
        <div className="lj-forge-grind" data-testid="living-forge-grind">
          <div className="lj-drill-strip">
            {briefing.drills.map((d, i) => (
              <span
                key={d.label}
                className={`lj-drill-pip ${i === drillIdx ? 'is-active' : i < drillIdx || drillPassedCurrent && i === drillIdx ? 'is-done' : ''}`}
              >
                {i < drillIdx || (drillPassedCurrent && i === drillIdx) ? '✓ ' : `${i + 1}. `}
                {d.label.split(' · ')[1]}
              </span>
            ))}
          </div>

          <div className="lj-kicker-row">
            {activeDrill.audioFirst && !audioDrillPeek ? (
              <div className="lj-inline" style={{ margin: 0 }}>
                <Audio text={activeDrill.targetSentence} label="Play Target Sentence" onPlay={() => {}} />
                <button
                  type="button"
                  className="lj-mini-btn"
                  onClick={() => setAudioDrillPeek(true)}
                >
                  <Eye size={12} /> Peek English cue
                </button>
              </div>
            ) : (
              <h2>{sanitizeLivingCopy(activeDrill.promptEn)}</h2>
            )}
            <div className="lj-inline">
              {inForge && !drillPassedCurrent && (
                <button
                  type="button"
                  data-testid="living-walkthrough-toggle"
                  className={`lj-mini-btn ${walkthroughActive ? 'is-walkthrough-on' : ''}`}
                  onClick={() => {
                    playSound('uiClick');
                    if (walkthroughActive) {
                      setWalkthroughOverride((prev) => ({ ...prev, [drillIdx]: false }));
                    } else {
                      setPlacedTileIds([]);
                      setDrillError(null);
                      lastSpokenStepRef.current = '';
                      setWalkthroughOverride((prev) => ({ ...prev, [drillIdx]: true }));
                    }
                  }}
                >
                  <Sparkles size={13} />
                  <span>
                    {walkthroughActive
                      ? 'Skip tutorial'
                      : drillIdx === 0
                        ? 'Replay walkthrough'
                        : 'Guide me'}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="lj-mini-btn"
                onClick={() => setShowDrillReadings((v) => !v)}
              >
                {showDrillReadings ? <EyeOff size={13} /> : <Eye size={13} />}
                <span>{showDrillReadings ? 'Hide readings' : 'Show readings'}</span>
              </button>
              <button
                type="button"
                className="lj-mini-btn"
                onClick={() => {
                  speakAiriVoice('例文、もう一回見てみよう。', {
                    emotion: 'normal',
                    voisonaPresetId: 'default_deadpan',
                  });
                  setBuildPhase('examples');
                }}
              >
                <BookOpen size={13} />
                <span>Review examples</span>
              </button>
            </div>
          </div>
          <div className="lj-inline" style={{ margin: '4px 0 8px', gap: 8 }}>
            <small className="lj-muted" style={{ margin: 0 }}>
              {activeDrill.difficultyTag}
              {drillIdx === 0 && (
                <> · Slots: {activeDrill.correctTiles.map((t) => SLOT_ROLE_META[t.slotRole].label).join(' ＋ ')}</>
              )}
              {drillIdx > 0 && drillIdx < 4 && !activeDrill.audioFirst && (
                <>
                  {' '}· {activeDrill.correctTiles.length} tiles
                  {!/decoy/i.test(activeDrill.difficultyTag) &&
                    activeDrill.bankTiles.some((t) => t.isDecoy) && (
                      <> · {activeDrill.bankTiles.filter((t) => t.isDecoy).length} decoy</>
                    )}
                </>
              )}
            </small>
            {activeDrill.targetedTrapTag && (
              <span className="lj-trap-pill" data-testid="living-forge-trap-badge">
                Trap Focus
              </span>
            )}
          </div>

          {!walkthroughActive && !drillPassedCurrent && activeNewWords.length > 0 && (
            <div className="lj-new-words-card" data-testid="living-new-words-card">
              <div className="lj-new-words-head">
                <span className="lj-new-words-badge">
                  <Sparkles size={12} />
                  {activeNewWords.length === 1
                    ? 'NEW WORD IN THIS DRILL'
                    : `${activeNewWords.length} NEW WORDS IN THIS DRILL`}
                </span>
                <button
                  type="button"
                  data-testid="living-start-drill-walkthrough"
                  className="lj-mini-btn is-walkthrough-on"
                  onClick={() => {
                    playSound('uiClick');
                    setPlacedTileIds([]);
                    setDrillError(null);
                    lastSpokenStepRef.current = '';
                    setWalkthroughOverride((prev) => ({ ...prev, [drillIdx]: true }));
                  }}
                >
                  <Sparkles size={12} /> Guide me step-by-step
                </button>
              </div>
              <div className="lj-new-words-list">
                {activeNewWords.map((nw) => (
                  <div
                    key={nw.tile.text}
                    className="lj-new-word-row"
                    style={{ ['--slot-color' as string]: SLOT_ROLE_META[nw.tile.slotRole].color }}
                  >
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-new-word-chip"
                      onClick={() =>
                        speakAiriVoice(nw.tile.reading || nw.tile.text, {
                          emotion: 'normal',
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'isolated_vocab',
                          force: true,
                        })
                      }
                    >
                      <span lang="ja" className="lj-nw-jp">{nw.tile.text}</span>
                      {nw.tile.reading && nw.tile.reading !== nw.tile.text && (
                        <span lang="ja" className="lj-nw-kana">{nw.tile.reading}</span>
                      )}
                      <Volume2 size={12} />
                    </button>
                    <div className="lj-nw-text">
                      <div className="lj-nw-meta">
                        <span className="lj-nw-role">{nw.wordClass}</span>
                        <span className="lj-nw-gloss">= &ldquo;{nw.meaningLabel}&rdquo;</span>
                      </div>
                      <p className="lj-nw-why">{renderWithBoostedKanji(nw.whyInSentence)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {walkthroughActive && activeWalkthrough && (
            <div
              className={`lj-walkthrough-banner ${walkthroughReadyToCheck ? 'is-ready' : ''}`}
              data-testid="living-drill1-walkthrough-banner"
              style={{
                ['--wt-color' as string]: activeWalkthroughStep
                  ? SLOT_ROLE_META[activeWalkthroughStep.tile.slotRole].color
                  : '#34d399',
              }}
            >
              <div className="lj-walkthrough-top">
                <div className="lj-walkthrough-badges">
                  <span className="lj-wt-step-pill">
                    <Sparkles size={12} />
                    {walkthroughReadyToCheck
                      ? 'AI.RI TUTORIAL · READY TO CHECK'
                      : `AI.RI TUTORIAL · TILE ${activeWalkthroughStep!.index + 1} OF ${activeWalkthroughStep!.total}`}
                  </span>
                  {activeWalkthroughStep && (
                    <span className="lj-wt-class-pill" data-testid="living-wt-word-class">
                      {activeWalkthroughStep.wordClass}
                    </span>
                  )}
                  {activeWalkthroughStep?.isNewWord && (
                    <span className="lj-wt-new-pill">New word</span>
                  )}
                </div>
                <div className="lj-wt-dots" aria-hidden="true">
                  {activeWalkthrough.steps.map((s) => (
                    <span
                      key={s.index}
                      className={`lj-wt-dot ${
                        s.index < placedTileIds.length
                          ? 'is-done'
                          : s.index === placedTileIds.length
                            ? 'is-current'
                            : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              {activeWalkthroughStep ? (
                <div className="lj-wt-body">
                  <div className="lj-wt-target-row">
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-wt-tile-preview"
                      onClick={() =>
                        speakAiriVoice(
                          activeWalkthroughStep.tile.reading || activeWalkthroughStep.tile.text,
                          {
                            emotion: 'normal',
                            voisonaPresetId: 'dictionary_crisp',
                            speechKind: 'isolated_vocab',
                            force: true,
                          }
                        )
                      }
                    >
                      <span className="lj-wt-jp" lang="ja">
                        {activeWalkthroughStep.tile.text}
                      </span>
                      {activeWalkthroughStep.tile.reading &&
                        activeWalkthroughStep.tile.reading !== activeWalkthroughStep.tile.text && (
                          <span className="lj-wt-kana" lang="ja">
                            {activeWalkthroughStep.tile.reading}
                          </span>
                        )}
                      <Volume2 size={13} />
                    </button>
                    <span className="lj-wt-equals">= &ldquo;{activeWalkthroughStep.meaningLabel}&rdquo;</span>
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-mini-btn lj-wt-cue-btn"
                      onClick={() =>
                        speakAiriVoice(activeWalkthroughStep.spokenCueJp, {
                          emotion: 'normal',
                          voisonaPresetId: 'default_deadpan',
                          force: true,
                        })
                      }
                    >
                      <Volume2 size={12} /> Hear AI.RI explain
                    </button>
                  </div>
                  <p className="lj-wt-explain" data-testid="living-wt-explanation">
                    {renderWithBoostedKanji(activeWalkthroughStep.explanationEn)}
                  </p>
                </div>
              ) : (
                <div className="lj-wt-body">
                  <p className="lj-wt-explain" data-testid="living-wt-explanation">
                    {renderWithBoostedKanji(activeWalkthrough.readyToCheckEn)}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="lj-line" lang="ja">
            {placedTiles.length ? (
              placedTiles.map((tile) => (
                <button
                  key={tile.id}
                  data-sfx="custom"
                  disabled={drillPassedCurrent}
                  onClick={() => {
                    playSound('uiClick');
                    setDrillError(null);
                    setPlacedTileIds((ids) => ids.filter((id) => id !== tile.id));
                  }}
                >
                  {tile.text}
                </button>
              ))
            ) : (
              <span>
                {walkthroughActive && activeWalkthroughStep
                  ? `Follow AI.RI's bubble and tap 「${activeWalkthroughStep.tile.text}」 below to place piece 1 of ${activeWalkthroughStep.total}.`
                  : 'Tap phrase tiles in order to build the Japanese sentence (Ui speaks each word!)'}
              </span>
            )}
          </div>

          <div
            className={`lj-inline lj-bank ${walkthroughActive ? 'lj-walkthrough-mode' : ''} ${guideOpen && guidePlan.target === 'tile_bank' ? 'lj-guide-focus' : ''}`}
            data-testid="living-forge-bank"
            lang="ja"
          >
            {guideOpen && guidePlan.target === 'tile_bank' && !walkthroughActive && (
              <span className="lj-guide-pointer" aria-hidden="true">
                <ArrowDown size={13} /> Tap tiles in order
              </span>
            )}
            {shuffledDrillOrder.map((tileIndex) => {
              const tile = activeDrill.bankTiles[tileIndex];
              if (!tile) return null;
              const used = placedTileIds.includes(tile.id);
              const isSpotlight = Boolean(
                walkthroughActive && activeWalkthroughStep && spotlightTileId === tile.id
              );
              const isDimmedByTutorial = Boolean(
                walkthroughActive && !used && !isSpotlight
              );
              const slotColor = SLOT_ROLE_META[tile.slotRole].color;
              return (
                <div
                  key={tile.id}
                  className={`lj-tile-wrap ${isSpotlight ? 'is-spotlight' : ''} ${isDimmedByTutorial ? 'is-dimmed' : ''}`}
                  style={{ ['--wt-color' as string]: slotColor }}
                >
                  {isSpotlight && activeWalkthroughStep && (
                    <div
                      className="lj-tile-bubble"
                      data-testid="living-walkthrough-arrow"
                      aria-hidden="true"
                    >
                      <span className="lj-tile-bubble-head">
                        {activeWalkthroughStep.pointerLabel}
                      </span>
                      <span className="lj-tile-bubble-why">
                        {activeWalkthroughStep.whyBubbleText}
                      </span>
                      <span className="lj-tile-bubble-caret">
                        <ArrowDown size={12} />
                      </span>
                    </div>
                  )}
                  <button
                    data-sfx="custom"
                    data-testid={`forge-tile-${tile.id}`}
                    data-spotlight={isSpotlight ? 'true' : 'false'}
                    data-dimmed={isDimmedByTutorial ? 'true' : 'false'}
                    className={isSpotlight ? 'lj-tile-spotlight-btn' : isDimmedByTutorial ? 'lj-tile-dimmed-btn' : ''}
                    disabled={used || drillPassedCurrent || isDimmedByTutorial}
                    onClick={() => {
                      // Speak each clicked tile aloud in Ui's crisp dictionary voice!
                      speakAiriVoice(tile.reading || tile.text, {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        speechKind: 'isolated_vocab',
                        force: true,
                      });
                      setDrillError(null);
                      setPlacedTileIds((ids) => [...ids, tile.id]);
                    }}
                  >
                    <ruby>
                      {tile.text}
                      <rt>{showDrillReadings && tile.text !== tile.reading ? tile.reading : ''}</rt>
                    </ruby>
                  </button>
                </div>
              );
            })}
            <button
              aria-label="Undo last phrase"
              className={walkthroughActive && !placedTileIds.length ? 'lj-tile-dimmed-btn' : ''}
              disabled={!placedTileIds.length || drillPassedCurrent}
              onClick={() => {
                setDrillError(null);
                setPlacedTileIds((ids) => ids.slice(0, -1));
              }}
            >
              <Undo2 size={18} />
            </button>
            <button
              type="button"
              aria-label="Reset phrase tiles"
              data-testid="living-forge-reset-btn"
              className={walkthroughActive && !placedTileIds.length ? 'lj-tile-dimmed-btn' : ''}
              disabled={!placedTileIds.length || drillPassedCurrent}
              onClick={() => {
                playSound('uiClick');
                setDrillError(null);
                setPlacedTileIds([]);
              }}
            >
              <RotateCcw size={16} />
            </button>
          </div>

          {drillError && (
            <div className="lj-drill-error" role="alert">
              {drillError}
            </div>
          )}

          {!drillPassedCurrent ? (
            <div
              className={`lj-inline lj-actions ${(guideOpen && guidePlan.target === 'check_drill') || walkthroughReadyToCheck ? 'lj-guide-focus lj-wt-check-spotlight' : ''}`}
            >
              {walkthroughReadyToCheck ? (
                <span className="lj-guide-pointer lj-wt-check-arrow" data-testid="living-walkthrough-check-arrow" aria-hidden="true">
                  <ArrowDown size={13} /> Tap to verify &amp; hear Ui!
                </span>
              ) : (
                guideOpen && guidePlan.target === 'check_drill' && (
                  <span className="lj-guide-pointer" aria-hidden="true">
                    <ArrowDown size={13} /> Check your order
                  </span>
                )
              )}
              <button
                type="button"
                data-testid="living-check-drill-btn"
                className="lj-primary"
                disabled={placedTileIds.length === 0}
                onClick={checkCurrentBuildDrill}
              >
                Check Drill {drillIdx + 1}/{briefing.drills.length} <ArrowRight size={16} />
              </button>
              {!activeDrill.audioFirst && (
                <Audio text={activeDrill.targetSentence} label="Hear target" onPlay={() => assisted('example')} />
              )}
            </div>
          ) : (
            <div className="lj-result" data-testid="living-drill-passed" role="status">
              <div className="lj-result-top">
                <strong>
                  Drill {drillIdx + 1}/{briefing.drills.length} Locked ✓
                  {drillIdx >= briefing.drills.length - 1 ? ' · Sentence Forge Complete!' : ''}
                </strong>
                <span className="lj-source-pill lj-source-exact">
                  {drillCompletedCount} {drillCompletedCount === 1 ? 'sentence' : 'sentences'} forged
                </span>
              </div>
              <div lang="ja" className="lj-jp">
                {activeDrill.targetSentence} <Audio text={activeDrill.targetSentence} />
              </div>
              <div className={`lj-inline ${guideOpen && guidePlan.target === 'next_drill' ? 'lj-guide-focus' : ''}`}>
                {drillIdx + 1 < briefing.drills.length ? (
                  <button
                    type="button"
                    data-testid="living-next-drill-btn"
                    className="lj-primary"
                    onClick={advanceBuildDrill}
                  >
                    Next Drill ({drillIdx + 2}/{briefing.drills.length}) <ArrowRight size={16} />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="living-finish-forge-btn"
                      className="lj-primary"
                      onClick={advance}
                    >
                      Continue to Listening <ArrowRight size={16} />
                    </button>
                    <button
                      type="button"
                      data-testid="living-grind-more-btn"
                      onClick={() => {
                        speakAiriVoice('いいね。もう一周、身体に染み込ませよう。', {
                          emotion: 'happy',
                          voisonaPresetId: 'calm_correct',
                        });
                        startExtraGrindSet();
                      }}
                    >
                      <RotateCcw size={14} /> Grind 3 More Drills
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      ) : listen ? <>
        <h2>{sanitizeLivingCopy(r.listen[1])}</h2>
        <div className={`lj-inline ${guideOpen && guidePlan.target === 'listen_play' ? 'lj-guide-focus' : ''}`}>
          {guideOpen && guidePlan.target === 'listen_play' && (
            <span className="lj-guide-pointer" aria-hidden="true">
              <ArrowDown size={13} /> Listen first
            </span>
          )}
          <Audio text={r.listen[0]} label={heard ? 'Play again' : 'Play message'} onPlay={()=>setHeard(true)}/>
          {!transcript && !feedback && <button onClick={()=>{assisted('transcript');speakAiriVoice('字幕を出しておいたよ。ゆっくり確認して。',{emotion:'normal',voisonaPresetId:'default_deadpan'});}}>Read transcript</button>}
        </div>
        {(transcript || finished) && (
          <p className="lj-jp" lang="ja">
            <FuriganaText text={r.listen[0]} show={showPromptFurigana} save={save} onInspectWord={setInspectedWord} />
          </p>
        )}
        {!heard && !transcript && !feedback && (
          <small className="lj-muted" style={{ display: 'block', marginTop: 8 }}>
            Press <strong>Play message</strong> (or <strong>Read transcript</strong>) to unlock the choices below.
          </small>
        )}
        <div className={`lj-inline lj-bank ${guideOpen && guidePlan.target === 'listen_choices' ? 'lj-guide-focus' : ''}`} lang="ja">{indices.map(i=>
          <button key={i} data-sfx="custom" aria-pressed={draft===r.listen[2+i]} disabled={!!feedback || (!heard && !transcript)}
            onClick={()=>{
              const choiceText = r.listen[2+i];
              setDraft(choiceText);
              // Speak the selected choice aloud in Ui's crisp dictionary voice!
              speakAiriVoice(choiceText, {
                emotion: 'normal',
                voisonaPresetId: 'dictionary_crisp',
                speechKind: 'isolated_vocab',
                force: true,
              });
            }}>{r.listen[2+i]}</button>)}</div>
      </> : <>
        <div className="lj-kicker-row" style={{ marginBottom: 4 }}>
          {step === 'reply' && replyTo && <div className="lj-history" lang="ja">{sanitizeLivingCopy(r.turns[0][0])}<br/>↳ {replyTo}</div>}
          <button
            type="button"
            className="lj-mini-btn"
            style={{ marginLeft: 'auto' }}
            data-testid="living-furigana-toggle"
            onClick={() => setShowPromptFurigana((v) => !v)}
          >
            {showPromptFurigana ? <Eye size={12} /> : <EyeOff size={12} />}
            <span>{showPromptFurigana ? 'ふりがな ON' : 'ふりがな OFF'}</span>
          </button>
        </div>
        <div className="lj-jp" lang="ja">
          <FuriganaText text={incoming} show={showPromptFurigana} save={save} onInspectWord={setInspectedWord} />{' '}
          <Audio text={incoming} />
        </div>
        {finalTask ? <>
          <h2 lang="ja">
            <FuriganaText
              text={sanitizeLivingCopy((r.world?.goals ?? instructions[r.id])[step === 'transfer' ? 0 : 1])}
              show={showPromptFurigana}
              save={save}
              onInspectWord={setInspectedWord}
            />
          </h2>
          {!aids.includes('translation') && !feedback
            ? <button className="lj-mini-btn" onClick={()=>assisted('translation')}>Show English goal</button>
            : aids.includes('translation') && <p className="lj-goal-en">{goal}</p>}
        </> : <h2>{goal}</h2>}

        {/* Unified, Shuffled Step-Aware Pattern & Word Bank (hover for Lexicon + Aura; 1 click speaks & inserts!) */}
        <div className={`lj-scaffold-bar ${guideOpen && guidePlan.target === 'wordbank' ? 'lj-guide-focus' : ''}`} data-testid="living-wordbank-scaffold">
          <button
            type="button"
            className="lj-scaffold-toggle"
            onClick={() => setWordBankOpen((v) => !v)}
          >
            <BookOpen size={13} />
            <span className="lj-scaffold-label">
              Pattern &amp; Word Bank ({shuffledWordBank.length} helpers · shuffled)
            </span>
            <small>{wordBankOpen ? 'Hide' : 'Show'}</small>
          </button>
          {wordBankOpen && (
            <div className="lj-word-chips lj-word-chips-compact" data-testid="living-wordbank-chips">
              {shuffledWordBank.map((w) => (
                <InteractiveLexiconToken
                  key={`${w.word}_${w.reading}`}
                  surface={w.word}
                  reading={w.reading}
                  save={save}
                  className="lj-word-chip-unified"
                  onWordClick={(info) => {
                    setInspectedWord(info);
                    if (!feedback && !evaluating) {
                      setDraft((prev) => (prev + w.word).slice(0, 180));
                    }
                  }}
                >
                  <strong lang="ja">{w.word}</strong>
                  {w.reading !== w.word && <span lang="ja">{w.reading}</span>}
                  <em>{w.meaning}</em>
                  {!feedback && !evaluating && (
                    <span className="lj-chip-plus-inline" aria-hidden="true">
                      <Plus size={11} />
                    </span>
                  )}
                </InteractiveLexiconToken>
              ))}
            </div>
          )}
        </div>

        <input aria-label="Japanese reply" lang="ja" placeholder="日本語で入力… (any natural phrasing works)" autoComplete="off"
          value={draft} maxLength={180} disabled={!!feedback || evaluating} onChange={e=>setDraft(e.target.value)}
          onKeyDown={e=>{ if(e.key==='Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault(); void submit();
          } }}/>
        <small>Natural Japanese accepted · Hover any word for Lexicon &amp; Auras, tap any chip to hear Ui &amp; insert · Smart grading with AI.RI.</small>
        {!feedback && !evaluating && <div className="lj-inline"><button aria-expanded={keyboard}
          onClick={()=>setKeyboard(!keyboard)}>{keyboard ? 'Hide keyboard' : 'Kana keyboard'}</button></div>}
        {!feedback && !evaluating && keyboard && <div className="lj-keys">
          <HiraganaKeyboard onChar={ch=>setDraft(s=>(s+ch).slice(0,180))}
            onModifier={mod=>setDraft(s=>applyHiraganaModifier(s,mod))}
            onBackspace={()=>setDraft(s=>s.slice(0,-1))} onClear={()=>setDraft('')}/>
        </div>}
      </>}
      {!build && (evaluating ? (
        <div className="lj-eval-loading" data-testid="living-eval-loading" role="status" aria-live="polite">
          <Sparkles size={15} className="lj-spin-soft" />
          <span>AI.RI is evaluating your Japanese phrasing, grammar &amp; nuance...</span>
        </div>
      ) : !feedback ? <div className="lj-inline lj-actions">
        <button className="lj-primary" disabled={!answer.trim()}
          onClick={()=>void submit()}>Check answer <ArrowRight size={16}/></button>
        {!listen && !reveal && <button onClick={()=>{assisted('coach');speakAiriVoice('ヒントを出すね。よく見てみて。',{emotion:'normal',voisonaPresetId:'default_deadpan'});}}>Ask AI.RI</button>}
        <button onClick={()=>void submit(true)}>Study answer</button>
      </div> : <div className="lj-result" data-testid="living-eval-result" tabIndex={-1} ref={result} role="status">
        <div className="lj-result-top">
          <strong>
            {feedback.studied
              ? 'Study example'
              : finished
                ? `${feedback.band === 'native' ? 'Natural & Accurate' : 'Understood'} · ${feedback.score}%`
                : feedback.band === 'almost'
                  ? `Almost there · ${feedback.score}% (need ${feedback.threshold}%)`
                  : `Off-target · ${feedback.score}% (need ${feedback.threshold}%)`}
            {log?.xp ? ' · +' + log.xp + ' XP' : ''}
          </strong>
          {!feedback.studied && !listen && (
            <span className={`lj-source-pill lj-source-${feedback.source}`}>
              {feedback.source === 'gemini_live'
                ? `✦ ${feedback.modelLabel ?? 'Gemini'} · Smart Grade`
                : feedback.source === 'exact'
                  ? 'Exact Match'
                  : 'Local Linguistic Engine'}
            </span>
          )}
        </div>

        {!feedback.studied && !listen && (
          <div className="lj-axes" data-testid="living-eval-axes">
            {axisBadge('Meaning', feedback.checks.meaning)}
            {axisBadge('Grammar', feedback.checks.grammar)}
            {axisBadge('Naturalness', feedback.checks.naturalness)}
            {axisBadge(r.register + ' Register', feedback.checks.register)}
          </div>
        )}

        {!feedback.studied && feedback.whatYouSaid && (
          <p className="lj-backtrans">
            <b>What your Japanese said:</b> “{feedback.whatYouSaid}”
          </p>
        )}

        {(finished || feedback.nativeAlternative) && (
          <div className="lj-native-row">
            <span className="lj-native-label">
              {listen ? (finished ? 'Detail caught' : 'Answer detail') : finished ? 'Natural phrasing' : 'Target phrasing'}
            </span>
            <div lang="ja" className="lj-jp">
              {feedback.nativeAlternative || feedback.example}{' '}
              {!listen && <Audio text={feedback.nativeAlternative || feedback.example} />}
            </div>
          </div>
        )}

        {!feedback.studied && <p>{feedback.note}</p>}
        {finished ? <button className="lj-primary" onClick={advance}>Continue <ArrowRight size={16}/></button> :
          <div className="lj-inline">
            <button className="lj-primary" onClick={()=>{setFeedback(undefined);if(listen)setDraft('');}}>Try again</button>
            {!listen && (
              <button type="button" onClick={() => openGrammar(briefing.grammarTopic)}>
                <Layers size={14} /> Review Grammar
              </button>
            )}
            {(step==='change' || step==='reply') && <button onClick={()=>void submit(true)}>Study this and try a different situation</button>}
          </div>}
      </div>)}
    </div>

    {/* STICKY RIGHT COLUMN: AI.RI + Quick Action Buffer Dock (zero dead space, zero unnecessary scrolling!) */}
    <div className="lj-sticky-col">
      <Coach {...{save,update}}
        badge={guideOpen ? 'Guide Mode · AI.RI' : partnerRole+' · '+(r.world&&step==='change'?'Choose':labels[step])}
        state={guideOpen?'guide':feedback?.studied?'study':finished||drillPassedCurrent?'match':
          drillError||feedback?.verdict==='miss'?'correct':feedback?'review':'guide'}
        lead={
          guideOpen
            ? guidePlan.jpLead
            : build && buildPhase === 'examples'
              ? `……${dossier.jpTitle}。一緒に確認しよう。`
              : walkthroughActive && walkthroughReadyToCheck
                ? '全部並んだね。確認してみよう。'
                : walkthroughActive && activeWalkthroughStep
                  ? activeWalkthroughStep.jpLead
                  : !evaluating && feedback && !feedback.studied
                    ? feedback.airiJpLead
                    : undefined
        }
        repeatSpeechJp={
          guideOpen
            ? guidePlan.jpLead
            : build && buildPhase === 'examples'
              ? dossier.spokenIntroJp
              : walkthroughActive && walkthroughReadyToCheck && activeWalkthrough
                ? activeWalkthrough.readyToCheckJp
                : walkthroughActive && activeWalkthroughStep
                  ? activeWalkthroughStep.spokenCueJp
                  : !evaluating && feedback && !feedback.studied
                    ? feedback.airiJpLead
                    : build
                      ? activeDrill.targetSentence
                      : incoming
        }
        repeatSpeechPresetId={
          build && buildPhase === 'examples'
            ? 'default_deadpan'
            : !evaluating && feedback && !feedback.studied
              ? feedback.airiPresetId
              : 'default_deadpan'
        }
        thinking={evaluating}>
        {guideOpen
          ? guidePlan.enText
          : evaluating
            ? 'Checking your wording, particles, grammar, and tone...'
            : drillError
              ? drillError
              : build && buildPhase === 'examples'
                ? liveWarmupCoachBody
                : walkthroughActive && walkthroughReadyToCheck && activeWalkthrough
                  ? `1. All ${activeWalkthrough.steps.length} pieces are locked in order for "${activeWalkthrough.goalEn}".\n2. Tap the highlighted Check Drill ${drillIdx + 1} button to verify and hear Ui speak the full sentence.`
                  : walkthroughActive && activeWalkthroughStep && activeWalkthrough
                    ? `1. Goal: "${activeWalkthrough.goalEn}" (Step ${activeWalkthroughStep.index + 1} of ${activeWalkthroughStep.total}).\n2. Why 「${activeWalkthroughStep.tile.text}」 (${activeWalkthroughStep.wordClass}): ${activeWalkthroughStep.whyBubbleText}.\n3. Tap the glowing tile under the color bubble on the left to lock it in.`
                    : build
                      ? drillScopedCoachBody
                      : feedback && !feedback.studied
                        ? feedback.note
                        : reveal
                          ? sanitizeLivingCopy(r.tip)
                          : listen
                            ? !heard && !transcript
                              ? 'Listening: Press Play message to hear Ui speak the Japanese line, then choose the key detail you caught.'
                              : 'Listening: Compare the three choices aloud (each button speaks itself). Open Read transcript anytime for text support.'
                            : inspectedWord && !feedback
                              ? `Lexicon · 「${inspectedWord.surface}」${inspectedWord.reading !== inspectedWord.surface ? ` (${inspectedWord.reading})` : ''}: ${inspectedWord.meaning}.\nAI.RI's note: ${inspectedWord.airiNote}`
                              : finalTask
                                ? `Roleplay: Reply naturally in Japanese.\nAI.RI's note: Hover any word in the sentence for its Lexicon meaning & Mode 1 Auras, or tap any shuffled Word Bank chip to hear Ui and insert it.`
                                : `Roleplay: Read what they say and reply naturally in Japanese.\nAI.RI's note: Hover any word in the prompt for its Lexicon meaning & Mode 1 Auras, or tap any shuffled Word Bank chip to hear Ui and insert it.`}
      </Coach>

      {/* Contextual Action Dock directly underneath AI.RI */}
      <div className="lj-card squircle-panel lj-action-dock" data-testid="living-action-dock">
        <div className="lj-kicker-row">
          <span className="lj-native-label" style={{ marginBottom: 0 }}>Quick Actions</span>
          <span className="lj-muted" style={{ fontSize: 11 }}>{labels[step]}</span>
        </div>

        {/* Active cross-lesson grammar/particle trap coaching cue */}
        {(() => {
          const grammarCue = getGrammarCoachingCue(save, r);
          if (!grammarCue || feedback || build) return null;
          return (
            <div className="lj-prereq-warn" data-testid="living-grammar-cue" style={{ fontSize: 11.5 }}>
              <strong>Watch {grammarCue.label}:</strong> {grammarCue.tip}
            </div>
          );
        })()}

        {/* Bookmark AI.RI's Warmup Signature Note OR Graded Feedback directly into Codex Saved Notes */}
        {build && buildPhase === 'examples' && (() => {
          const primaryChar = (routeKanji.get(r.id) ?? [])[0] ?? '話';
          const kanjiMeta = KANJI_BY_CHAR[primaryChar];
          const noteText = sanitizeLivingCopy(dossier.signatureThought);
          const alreadySaved = (save.savedAiriNotes ?? []).some(
            (n) => n.routeId === r.id && n.text.trim() === noteText.trim()
          );
          return (
            <button
              type="button"
              data-testid="living-warmup-bookmark-btn"
              onClick={() => {
                playSound('uiClick');
                update((prev) =>
                  toggleSavedAiriNote(prev, {
                    char: primaryChar,
                    meaning: kanjiMeta?.meaning ?? r.title,
                    kind: 'living_note',
                    jpLead: `「${dossier.jpTitle}」`,
                    text: noteText,
                    routeId: r.id,
                    sourceLabel: `${r.title} · AI.RI’s Note`,
                  })
                );
              }}
              style={{ width: '100%', justifyContent: 'center', fontSize: 11.5 }}
            >
              <Bookmark size={13} fill={alreadySaved ? 'currentColor' : 'none'} />
              {alreadySaved ? 'AI.RI’s Note Saved to Codex' : `Save AI.RI’s Note to Codex (${primaryChar})`}
            </button>
          );
        })()}

        {/* Bookmark AI.RI's feedback/note/correction directly into Codex Saved Notes */}
        {feedback && !feedback.studied && (() => {
          const primaryChar = (routeKanji.get(r.id) ?? [])[0] ?? '話';
          const kanjiMeta = KANJI_BY_CHAR[primaryChar];
          const noteText = sanitizeLivingCopy(feedback.note);
          const alreadySaved = (save.savedAiriNotes ?? []).some(
            (n) => n.routeId === r.id && n.text.trim() === noteText.trim()
          );
          return (
            <button
              type="button"
              data-testid="living-bookmark-note-btn"
              onClick={() => {
                update((prev) =>
                  toggleSavedAiriNote(prev, {
                    char: primaryChar,
                    meaning: kanjiMeta?.meaning ?? r.title,
                    kind: 'living_note',
                    jpLead: feedback.airiJpLead ?? '「確認済み。」',
                    text: noteText,
                    routeId: r.id,
                    sourceLabel: `${r.title} · ${labels[step]}`,
                  })
                );
              }}
              style={{ width: '100%', justifyContent: 'center', fontSize: 11.5 }}
            >
              <Bookmark size={13} fill={alreadySaved ? 'currentColor' : 'none'} />
              {alreadySaved ? 'Saved to Codex Notes' : `Save AI.RI Note (${primaryChar})`}
            </button>
          );
        })()}

        <div className="lj-dock-buttons">
          {build && buildPhase === 'examples' ? (
            <button
              type="button"
              className="lj-primary"
              onClick={() => {
                playSound('choiceSelect');
                setBuildPhase('forge');
              }}
            >
              Start {briefing.drills.length}-Round Sentence Forge <ArrowRight size={15} />
            </button>
          ) : build && !drillPassedCurrent ? (
            <button
              type="button"
              className="lj-primary"
              disabled={placedTileIds.length === 0}
              onClick={checkCurrentBuildDrill}
            >
              Check Drill {drillIdx + 1}/{briefing.drills.length} <ArrowRight size={15} />
            </button>
          ) : build && drillPassedCurrent ? (
            <>
              <button
                type="button"
                className="lj-primary"
                onClick={advanceBuildDrill}
              >
                {drillIdx + 1 < briefing.drills.length
                  ? `Next Drill (${drillIdx + 2}/${briefing.drills.length})`
                  : 'Continue to Listening'}{' '}
                <ArrowRight size={15} />
              </button>
              {drillIdx >= briefing.drills.length - 1 && (
                <button type="button" onClick={startExtraGrindSet}>
                  <RotateCcw size={14} /> Grind 3 More
                </button>
              )}
            </>
          ) : !feedback ? (
            <>
              <button
                type="button"
                className="lj-primary"
                disabled={!answer.trim() || evaluating}
                onClick={() => void submit()}
              >
                {evaluating ? 'Checking…' : 'Check answer'} <ArrowRight size={15} />
              </button>
              {!listen && !reveal && (
                <button
                  type="button"
                  disabled={evaluating}
                  onClick={() => {
                    assisted('coach');
                    speakAiriVoice('ヒントを出すね。よく見てみて。', {
                      emotion: 'normal',
                      voisonaPresetId: 'default_deadpan',
                    });
                  }}
                >
                  Ask AI.RI
                </button>
              )}
              <button type="button" disabled={evaluating} onClick={() => void submit(true)}>
                Study answer
              </button>
            </>
          ) : finished ? (
            <button
              type="button"
              className="lj-primary"
              data-testid="living-dock-continue-btn"
              onClick={advance}
            >
              {step === 'transfer' || step === 'return' ? 'Finish Lesson' : 'Next Step'} <ArrowRight size={15} />
            </button>
          ) : (
            <>
              <button
                type="button"
                className="lj-primary"
                onClick={() => {
                  setFeedback(undefined);
                  if (listen) setDraft('');
                }}
              >
                Try again
              </button>
              {(step === 'change' || step === 'reply') && (
                <button type="button" onClick={() => void submit(true)}>
                  Study &amp; move on
                </button>
              )}
            </>
          )}
        </div>

        <div className="lj-inline lj-dock-secondary-row" style={{ margin: 0, gap: 6 }}>
          {(build || reveal) && (
            <button type="button" className="lj-mini-btn" onClick={() => setIsolated(!isolated)}>
              <BookOpen size={13} /> {isolated ? 'Hide' : 'Explore'} phrases
            </button>
          )}
          <Audio compact text={build ? modelText(r) : listen ? r.listen[0] : incoming} label={listen ? 'Hear clip' : 'Hear model'} onPlay={() => assisted(listen ? 'transcript' : 'example')} />
          <button type="button" className="lj-mini-btn" onClick={() => openGrammar(briefing.grammarTopic)}>
            <Layers size={13} /> Grammar Lab
          </button>
        </div>

        {isolated && (build || reveal) && (
          <SenseList {...{ save, update }} ids={[...new Set([...r.model.split(' '), ...r.world?.focus ?? []])]} />
        )}
      </div>

      <Scene routeId={r.id} title={r.title} register={r.register} />
      {visibleKanji.length>0 && <div className="lj-collect"><small>Tap to add kanji to your recall set</small>
        <FocusRow {...{save,update}} chars={visibleKanji}/></div>}
    </div>
  </div>;
}

type LessonFilterMode = 'tier' | 'in_progress' | 'ready' | 'due' | 'completed';

function Conversations({save,update,selected,select,choose,now,practice,onIndex,onGrammar,onImmersion}:Props & {
  selected:Route;select:(r:Route)=>void;choose:(r:Route)=>void;now:number;
  practice:(words:Word[])=>void;onIndex:()=>void;onGrammar:(tab?: GrammarStudioTab)=>void;onImmersion:()=>void;
}){
  const [lessonFilter, setLessonFilter] = useState<LessonFilterMode>('tier');
  const arc = routeTierIndex(selected);
  const world = formatArcDisplay(arc);
  const tierLessons = routes.filter((r) => routeTierIndex(r) === arc);
  const status = progressFor(save, selected, now);
  const chars = routeKanji.get(selected.id) ?? [];
  const deck = (selected.world?.focus ?? []).flatMap((id) => {
    const entry = senses[id];
    if (!entry) return [];
    const [form, kana] = entry;
    const word = wordBank.get(wordId(form, kana));
    return word ? [word] : [];
  });
  function switchWorld(i: number) {
    setLessonFilter('tier');
    const options = routes.filter((r) => routeTierIndex(r) === i);
    select(
      options.find((r) => {
        const s = progressFor(save, r, now);
        return s.next && s.ready;
      }) ?? options[0]
    );
  }
  const recommendedRoute = recommend(save, now);
  const recTier = getRouteDifficultyTier(recommendedRoute);
  const recProgress = progressFor(save, recommendedRoute, now);
  const recReadiness = getRouteKanjiReadiness(save, recommendedRoute);
  const selectedTier = getRouteDifficultyTier(selected);
  const selectedReadiness = getRouteKanjiReadiness(save, selected);
  const activeTraps = getTopGrammarWeaknesses(save, 3, now);

  // Separate "Resume where you left off" route from fresh recommended route so users always choose freely!
  const inProgressRoutes = routes.filter((r) => {
    const p = progressFor(save, r, now);
    return p.started && p.done < 6;
  });
  const lastPracticedRoute = (() => {
    const cur = routes.find((r) => r.id === save.living?.current);
    if (cur && progressFor(save, cur, now).started) return cur;
    return inProgressRoutes[0] ?? null;
  })();
  const lastPracticedProgress = lastPracticedRoute ? progressFor(save, lastPracticedRoute, now) : null;
  const lastPracticedTier = lastPracticedRoute ? getRouteDifficultyTier(lastPracticedRoute) : null;

  const dueRoutes = routes.filter((r) => {
    const p = progressFor(save, r, now);
    return p.next === 'return' && p.ready;
  });
  const readyRoutes = routes.filter((r) => {
    const p = progressFor(save, r, now);
    return p.missing.length === 0 && !skill(save, r, 'transfer')?.complete;
  });
  const completedRoutes = routes.filter((r) => Boolean(skill(save, r, 'transfer')?.complete));

  const displayedLessons =
    lessonFilter === 'in_progress'
      ? inProgressRoutes
      : lessonFilter === 'ready'
        ? readyRoutes
        : lessonFilter === 'due'
          ? dueRoutes
          : lessonFilter === 'completed'
            ? completedRoutes
            : tierLessons;

  const focusSet = new Set(save.living?.focus ?? []);
  const unqueuedNewChars = selectedReadiness.newChars.filter((ch) => !focusSet.has(ch));
  const learnedWordsCount = Object.keys(save.living?.learnedWords ?? {}).length;
  const arcAccents = ['#38bdf8', '#f59e0b', '#c084fc', '#fb7185'] as const;
  const nextStepLabel = status.next
    ? selected.world && status.next === 'change'
      ? 'Choose'
      : labels[status.next]
    : 'Review';

  return <>
    {/* Living Studio Main Menu Hub: Clear Choice Between Resume, Recommended, and Full Lesson Browser */}
    <div className="lj-home-hero" data-testid="living-studio-home-hero">
      <div className="lj-next-goal squircle-panel" data-testid="living-next-goal-banner">
        <GlowingEffect targetId="living-next-goal" targetLabel="Living Japanese · Studio Home Spotlight" />
        <div className="lj-next-goal-info">
          <div className="lj-kicker-row">
            <span className="lj-goal-tag">
              <Compass size={13} />
              {lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6
                ? 'Resume Where You Left Off'
                : 'Recommended For Your Level'}
            </span>
            <span
              className={`lj-tier-badge lj-tier-${
                lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6 && lastPracticedTier
                  ? lastPracticedTier.tier
                  : recTier.tier
              }`}
            >
              {lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6 && lastPracticedTier
                ? lastPracticedTier.label
                : recTier.label}
            </span>
          </div>
          {(() => {
            const spotlight =
              lastPracticedRoute && lastPracticedProgress && lastPracticedProgress.done < 6
                ? lastPracticedRoute
                : recommendedRoute;
            const spotProg = progressFor(save, spotlight, now);
            const spotReadiness = getRouteKanjiReadiness(save, spotlight);
            return (
              <>
                <h2>
                  Lesson {order(spotlight)}: {spotlight.title}
                </h2>
                <p className="lj-muted">
                  <span lang="ja" className="lj-goal-jp">{modelText(spotlight)}</span> · {spotlight.gloss}
                </p>
                <div className="lj-home-meta-strip">
                  <span className="lj-home-meta-pill is-progress">
                    {spotProg.started
                      ? `${spotProg.done}/6 steps done · Next: ${spotProg.next ? labels[spotProg.next] : 'Review'}`
                      : 'Fresh start · Step 1: Guided Build'}
                  </span>
                  <span className={`lj-home-meta-pill ${spotReadiness.readyToSpeak ? 'is-ready' : ''}`}>
                    {spotReadiness.summaryLabel}
                  </span>
                </div>
                <div className="lj-next-goal-cta">
                  <button
                    type="button"
                    data-testid="living-recommended-start-btn"
                    className="lj-primary"
                    onClick={() => choose(spotlight)}
                  >
                    {spotProg.started ? 'Continue Lesson' : 'Start Lesson'} <ArrowRight size={16} />
                  </button>
                  <Audio compact text={modelText(spotlight)} label="Preview audio" onPlay={() => {}} />
                  {spotlight.id !== recommendedRoute.id && (
                    <button
                      type="button"
                      className="lj-mini-btn"
                      onClick={() => {
                        select(recommendedRoute);
                        setLessonFilter('tier');
                      }}
                    >
                      <Compass size={13} /> Inspect Next Goal (#{order(recommendedRoute)})
                    </button>
                  )}
                </div>
              </>
            );
          })()}
        </div>

        {/* Right Side of Main Menu Hero: Clear Studio Overview & Quick Jumps */}
        <div className="lj-home-overview" data-testid="living-studio-overview">
          <div className="lj-home-overview-title">Your Living Studio Progress</div>
          <div className="lj-home-stats-grid">
            <div className="lj-home-stat">
              <strong>{completedRoutes.length}/{routes.length}</strong>
              <span>Lessons Done</span>
            </div>
            <div className="lj-home-stat">
              <strong>{inProgressRoutes.length}</strong>
              <span>In Progress</span>
            </div>
            <div className="lj-home-stat">
              <strong>{dueRoutes.length}</strong>
              <span>Recalls Due</span>
            </div>
            <div className="lj-home-stat">
              <strong>{learnedWordsCount}</strong>
              <span>Words Learned</span>
            </div>
          </div>
          <div className="lj-home-quick-links">
            <button type="button" className="lj-mini-btn" onClick={() => onGrammar('order')}>
              <Layers size={13} /> Grammar Lab
            </button>
            <button type="button" className="lj-mini-btn" onClick={onImmersion}>
              <Newspaper size={13} /> i+1 Immersion
            </button>
            <button type="button" className="lj-mini-btn" onClick={onIndex}>
              <Library size={13} /> Kanji Index
            </button>
          </div>
        </div>
      </div>
    </div>

    {/* Adaptive Daily Pulse Strip: surfaces live FSRS due recalls & active grammar traps */}
    {(dueRoutes.length > 0 || activeTraps.length > 0) && (
      <div className="lj-adaptive-pulse" data-testid="living-adaptive-pulse">
        {dueRoutes.length > 0 && (
          <button
            type="button"
            className="lj-pulse-chip lj-pulse-due"
            onClick={() => choose(dueRoutes[0])}
          >
            <Flame size={13} />
            <span>
              <strong>{dueRoutes.length} FSRS Recall{dueRoutes.length > 1 ? 's' : ''} Due</strong> · {dueRoutes[0].title}
            </span>
            <ArrowRight size={13} />
          </button>
        )}
        {activeTraps.map((trap) => (
          <button
            key={trap.tag}
            type="button"
            className="lj-pulse-chip lj-pulse-trap"
            title={trap.tip}
            onClick={() => onGrammar(trap.tag === 'adj_conjugation' ? 'conjugation' : 'particles')}
          >
            <Sparkles size={12} />
            <span>
              Trap Watch: <strong>{trap.label}</strong>
            </span>
          </button>
        ))}
      </div>
    )}

    {/* 4 Clear Difficulty Tiers with Completed + In-Progress Dual Progress Bars */}
    <div className="lj-worlds" data-testid="living-tier-cards">{arcs.map((_,i)=>{
      const wDisplay = formatArcDisplay(i);
      const arcRoutes = routes.filter((r) => routeTierIndex(r) === i);
      const arcDone = arcRoutes.filter((r) => skill(save, r, 'transfer')?.complete).length;
      const arcStarted = arcRoutes.filter((r) => {
        const p = progressFor(save, r, now);
        return p.started && !skill(save, r, 'transfer')?.complete;
      }).length;
      const donePct = Math.round((arcDone / Math.max(1, arcRoutes.length)) * 100);
      const startedPct = Math.round(((arcDone + arcStarted) / Math.max(1, arcRoutes.length)) * 100);
      const tierBadgeCopy =
        i === 0
          ? 'Start Here · Beginner'
          : i === 1
            ? 'Tier 2 · Daily Life'
            : i === 2
              ? 'Tier 3 · Intermediate'
              : 'Tier 4 · Polite & Advanced';
      return <button className="squircle-card squircle-card-interactive lj-world-card" key={wDisplay.name}
        style={{ '--world-accent': arcAccents[i] } as React.CSSProperties}
        aria-pressed={lessonFilter === 'tier' && arc===i} onClick={()=>switchWorld(i)}>
        <div className="lj-world-top">
          <span lang="ja">{wDisplay.title}</span>
          <small>{arcDone}/{arcRoutes.length} done{arcStarted > 0 ? ` · ${arcStarted} active` : ''}</small>
        </div>
        <strong>{wDisplay.name}</strong>
        <small className="lj-world-tier">{tierBadgeCopy}</small>
        <div className="lj-world-bar" aria-hidden="true">
          <b className="lj-world-bar-started" style={{ width: `${startedPct}%` }} />
          <i style={{ width: `${donePct}%` }} />
        </div>
      </button>;
    })}</div>

    {/* Smart Lesson Filter Bar: Let Learners Immediately Find Practiced, Beginner-Safe, or Due Lessons */}
    <div className="lj-filter-bar" data-testid="living-lesson-filters" role="tablist" aria-label="Filter lessons">
      <button
        type="button"
        role="tab"
        aria-selected={lessonFilter === 'tier'}
        className={`lj-filter-pill ${lessonFilter === 'tier' ? 'is-active' : ''}`}
        onClick={() => setLessonFilter('tier')}
      >
        {world.name} ({tierLessons.length})
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={lessonFilter === 'in_progress'}
        className={`lj-filter-pill ${lessonFilter === 'in_progress' ? 'is-active' : ''}`}
        onClick={() => setLessonFilter('in_progress')}
      >
        In Progress ({inProgressRoutes.length})
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={lessonFilter === 'ready'}
        className={`lj-filter-pill ${lessonFilter === 'ready' ? 'is-active' : ''}`}
        onClick={() => setLessonFilter('ready')}
      >
        Ready For Your Level ({readyRoutes.length})
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={lessonFilter === 'due'}
        className={`lj-filter-pill ${lessonFilter === 'due' ? 'is-active' : ''}`}
        onClick={() => setLessonFilter('due')}
      >
        Recall Due ({dueRoutes.length})
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={lessonFilter === 'completed'}
        className={`lj-filter-pill ${lessonFilter === 'completed' ? 'is-active' : ''}`}
        onClick={() => setLessonFilter('completed')}
      >
        Completed ({completedRoutes.length})
      </button>
    </div>

    <div className="lj-stage">
      <div>
        <div className="lj-card squircle-panel" data-testid="living-selected-preview">
          <GlowingEffect targetId="living-hero-card" targetLabel="Living Japanese · Selected Lesson Preview" />
          <Scene routeId={selected.id} title={selected.title} register={selected.register} />
          <div className="lj-kicker-row">
            <div className="lj-kicker">
              {(() => {
                const pRole = formatPartnerRole(selected);
                const label = pRole === 'Friend' && selected.register === 'Friends' ? 'Friends' : `${pRole} · ${selected.register}`;
                return `Lesson ${order(selected)} · ${label}`;
              })()}
            </div>
            <span className={`lj-tier-badge lj-tier-${selectedTier.tier}`}>{selectedTier.label}</span>
          </div>
          <h1>{selected.title}</h1>
          <p className="lj-muted">
            <span lang="ja" className="lj-goal-jp">{modelText(selected)}</span> · {selected.gloss}
          </p>

          {/* 6-Step Visual Progress Tracker so Users See Exactly What They Practiced & What Comes Next */}
          <div className="lj-step-roadmap" data-testid="living-selected-step-roadmap" aria-label="Lesson step progress">
            {steps.map((st) => {
              const done = Boolean(skill(save, selected, st)?.complete);
              const isNext = status.next === st;
              const lbl = selected.world && st === 'change' ? 'Choose' : labels[st];
              return (
                <span
                  key={st}
                  className={`lj-step-chip ${done ? 'is-done' : isNext ? 'is-next' : ''}`}
                >
                  {done ? <Check size={11} /> : null}
                  {lbl}
                </span>
              );
            })}
          </div>

          <div className="lj-readiness-row" data-testid="living-route-readiness">
            <span
              className={`lj-readiness-pill ${
                selectedReadiness.readyToSpeak ? 'is-ready' : ''
              }`}
            >
              <Check size={12} />
              <span>{selectedReadiness.summaryLabel}</span>
            </span>
            {status.started && (
              <span className="lj-readiness-pill is-practiced">
                Practiced before · {status.done}/6 steps
              </span>
            )}
            {selectedReadiness.newChars.length > 0 && (
              unqueuedNewChars.length > 0 ? (
                <button
                  type="button"
                  data-testid="living-queue-new-kanji-btn"
                  className="lj-mini-btn"
                  onClick={() => {
                    playSound('choiceSelect');
                    update((prev) =>
                      focusKanji(prev, [...(prev.living?.focus ?? []), ...unqueuedNewChars])
                    );
                  }}
                >
                  <Plus size={12} />
                  <span>Queue {unqueuedNewChars.length} in Mode 1 Focus</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="living-queue-new-kanji-btn"
                  className="lj-mini-btn"
                  aria-pressed="true"
                  title="Click to remove this lesson's new kanji from Mode 1 Focus"
                  onClick={() => {
                    playSound('uiClick');
                    const removeSet = new Set(selectedReadiness.newChars);
                    update((prev) =>
                      focusKanji(prev, (prev.living?.focus ?? []).filter((c) => !removeSet.has(c)))
                    );
                  }}
                >
                  <Check size={12} />
                  <span>All {selectedReadiness.newChars.length} in Focus</span>
                </button>
              )
            )}
          </div>
          {status.missing.length > 0 && (
            <div className="lj-prereq-warn" data-testid="living-prereq-warning">
              <strong>More advanced for now:</strong> We suggest trying{' '}
              {status.missing.map((id) => `Lesson ${order(find(id))} (${find(id).title})`).join(', ')} first so the sentence pattern feels natural.
            </div>
          )}
          <div className="lj-inline">
            <button className="lj-primary" data-testid="living-selected-start-btn" onClick={()=>choose(selected)}>
              {!status.ready || !status.next
                ? 'Practice again'
                : status.next === 'return'
                  ? 'Start FSRS Recall'
                  : status.started
                    ? `Continue (${nextStepLabel})`
                    : 'Start Lesson'}{' '}
              <ArrowRight size={16}/>
            </button>
            <Audio compact text={modelText(selected)} label="Hear model" onPlay={() => {}} />
            {deck.length>0 && <button className="lj-mini-btn" onClick={()=>practice(deck)}>Recall {deck.length} words</button>}
          </div>
          {!status.ready && <small>Next recall · {stamp(status.due)}. Repeating the lesson resets the {formatRecallInterval(status.scheduledInterval)} recall interval.</small>}
        </div>
        <div className="lj-card squircle-panel">
          <div className="lj-heading"><strong>Lesson kanji</strong><button onClick={onIndex}>Index · {save.living?.focus?.length??0} selected <ChevronRight size={14}/></button></div>
          <small>Tap any character to add it to your recall set.</small>
          <FocusRow {...{save,update,chars}}/>
        </div>
      </div>
      <div>
        <div className="lj-card squircle-panel">
          <div className="lj-heading">
            <div className="lj-kicker">
              {lessonFilter === 'tier'
                ? `${world.name} · ${tierLessons.length} lessons`
                : lessonFilter === 'in_progress'
                  ? `In Progress Across All Tiers (${displayedLessons.length})`
                  : lessonFilter === 'ready'
                    ? `Ready For Your Level (${displayedLessons.length})`
                    : lessonFilter === 'due'
                      ? `FSRS Recalls Due (${displayedLessons.length})`
                      : `Completed Lessons (${displayedLessons.length})`}
            </div>
            <span className="lj-muted">
              {tierLessons.filter(r => progressFor(save, r, now).started).length} started · {tierLessons.filter(r => skill(save, r, 'transfer')?.complete).length} done
            </span>
          </div>
          {displayedLessons.length === 0 ? (
            <div className="lj-empty-filter">
              <p className="lj-muted" style={{ margin: '6px 0' }}>
                {lessonFilter === 'in_progress'
                  ? 'No lessons in progress yet. Pick any Ready lesson below to begin.'
                  : lessonFilter === 'due'
                    ? 'No FSRS recalls are due right now. Try a Ready lesson or browse by tier.'
                    : 'No lessons match this filter yet.'}
              </p>
              <button type="button" className="lj-mini-btn" onClick={() => setLessonFilter('ready')}>
                Show Ready Lessons
              </button>
            </div>
          ) : (
            <div className="lj-rail lj-rail-v2" data-testid="living-lesson-rail">{displayedLessons.map((r)=>{
              const progress=progressFor(save,r,now);
              const readiness=getRouteKanjiReadiness(save,r);
              const rTier = getRouteDifficultyTier(r);
              const isRec = r.id === recommendedRoute.id;
              const isComplete = Boolean(skill(save, r, 'transfer')?.complete);
              const isDue = progress.next === 'return' && progress.ready;
              const isInProg = progress.started && !isComplete;
              const isAdvanced = progress.missing.length > 0 && !progress.started;
              const statusTag = isDue
                ? { label: 'Recall Due', cls: 'is-due' }
                : isComplete
                  ? { label: 'Completed ✓', cls: 'is-done' }
                  : isInProg
                    ? { label: `In Progress · ${progress.done}/6`, cls: 'is-active' }
                    : isRec
                      ? { label: 'Next Goal', cls: 'is-rec' }
                      : isAdvanced
                        ? { label: `Needs #${order(find(progress.missing[0]))}`, cls: 'is-advanced' }
                        : { label: 'Ready', cls: 'is-ready' };
              return <button key={r.id} aria-pressed={selected===r} onClick={()=>select(r)} className="lj-rail-row">
                <span className="lj-rail-num">{order(r)}</span>
                <span className="lj-rail-main">
                  <span className="lj-rail-title-row">
                    <strong>{r.title}</strong>
                    {lessonFilter !== 'tier' && (
                      <small className={`lj-rail-tier lj-tier-${rTier.tier}`}>T{rTier.tier}</small>
                    )}
                  </span>
                  <span className="lj-rail-sub">
                    <span className="lj-rail-mini-bar" aria-hidden="true">
                      {steps.map((st) => (
                        <i key={st} className={skill(save, r, st)?.complete ? 'is-on' : ''} />
                      ))}
                    </span>
                    <small>
                      {readiness.totalKanji > 0
                        ? `${readiness.knownChars.length}/${readiness.totalKanji} kanji known`
                        : 'Kana-friendly'}
                    </small>
                  </span>
                </span>
                <span className={`lj-rail-status ${statusTag.cls}`}>{statusTag.label}</span>
              </button>;
            })}</div>
          )}
        </div>
        <Coach {...{save,update}} badge={`Studio Guide · ${formatPartnerRole(selected)}`} lead="……どれから始める？">
          {status.next==='return' ? status.ready?`You let this lesson rest for its ${formatRecallInterval(status.scheduledInterval)} FSRS recall interval. I have a different situation ready.`
            :'I saved your progress. Choose another conversation while the recall is waiting.':
            (status.started
              ? `You already practiced ${status.done}/6 steps of "${selected.title}". Pick up right at ${nextStepLabel}, or choose any Ready lesson in the menu. `
              : selected.world
                ? 'Start with the guided phrase tiles, then practice listening and real replies at your own pace. '
                : 'Start with the guided phrase tiles, then write your own reply without them. ')+
            (status.missing.length
              ? `Note: this lesson is slightly ahead of your current tier. Try Lesson ${order(find(status.missing[0]))} ("${find(status.missing[0]).title}") first for an easier ramp.`
              : recReadiness.readyToSpeak && selected.id === recommendedRoute.id
                ? 'This lesson matches your current kanji familiarity cleanly.'
                : world.description)}
        </Coach>
      </div>
    </div>
  </>;
}

type View='stories'|'lesson'|'grammar'|'immersion'|'graph'|'journal'|'summary'|'index'|'words';
export function LivingJapanese({
  save,
  update,
  close,
  openCodex,
  openFudeDojo,
  initialRouteId,
  initialSnippetId,
  initialView,
}: Props & {
  close: () => void;
  openCodex: (ch: string) => void;
  openFudeDojo?: (ch: string) => void;
  initialRouteId?: string;
  initialSnippetId?: string;
  initialView?: View;
}) {
  const [now,setNow] = useState(Date.now);
  const [route,setRoute] = useState(()=>{
    const deep = initialRouteId ? routes.find(r=>r.id===initialRouteId) : undefined;
    return deep ?? recommend(save,now);
  });
  const [selected,select]=useState<Route>(()=>{
    const deep = initialRouteId ? routes.find(r=>r.id===initialRouteId) : undefined;
    return deep ?? routes.find(r=>r.id===save.living?.current) ?? recommend(save,now);
  });
  const [step,setStep] = useState<Step>(() => {
    const deep = initialRouteId ? routes.find(r=>r.id===initialRouteId) : undefined;
    const target = deep ?? route;
    const plan = progressFor(save, target, now);
    return plan.ready && plan.next ? plan.next : 'build';
  });
  // ALWAYS land on the Studio Home main menu when clicking "Open studio" so learners choose
  // their own lesson cleanly instead of getting dropped into a session automatically!
  // Only deep-links (e.g. "Practice in Living" from Codex or Reflect Hub) open straight into a view.
  const [view,setView] = useState<View>(() => {
    if (initialSnippetId) return 'immersion';
    if (initialRouteId && routes.some(r => r.id === initialRouteId)) return 'lesson';
    if (initialView) return initialView;
    return 'stories';
  });
  const [grammarTab, setGrammarTab] = useState<GrammarStudioTab>('order');
  const openGrammarTab = (t: GrammarStudioTab = 'order') => {
    setGrammarTab(t);
    setView('grammar');
  };
  const [previous,remember]=useState('');
  const [deck,setDeck]=useState<Word[]>([]);
  const [preview,setPreview]=useState(false);
  const summary=progressFor(save,route,now);
  const next=recommend(save,now);
  const localNext=routes.find(r=>r.requires.includes(route.id)&&r.world?.arc===route.world?.arc&&progressFor(save,r,now).next==='build')??next;
  const exploredRoutesCount = routes.filter(r => skill(save, r, 'transfer')?.complete).length;
  const dueRecallRoute = routes.find(r => {
    const p = progressFor(save, r, now);
    return p.next === 'return' && p.ready;
  });
  const immersionReadCount = IMMERSION_SNIPPETS.filter(
    s => save.living?.items[`${s.id}/immersion`]?.complete
  ).length;
  const focusCount = save.living?.focus?.length ?? 0;
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(Date.now()),15000);
    return ()=>{window.clearInterval(timer);stopJapaneseSpeech()};
  },[]);
  useEffect(()=>{window.scrollTo(0,0);stopJapaneseSpeech()},[view,route,step]);
  function choose(r:Route,replayRecall=false){
    const t=Date.now();
    const plan=progressFor(save,r,t);
    setNow(t);setRoute(r);select(r);
    update(prev=>resumeLesson(prev,r));
    setStep(replayRecall&&!plan.next?'return':plan.ready&&plan.next?plan.next:'build');
    remember('');
    setView('lesson');
  }
  function practice(words:Word[],isPreview=false){
    if(!words.length) return;
    setDeck(words);setPreview(isPreview);setView('words');
  }
  function advance(){
    setNow(Date.now());
    if(step==='transfer'||step==='return') {
      setView('summary');
      playSound('kanjiAcquainted');
      speakLivingOutcome('summary', save.living?.serial ?? 0);
    } else {
      setStep(steps[steps.indexOf(step)+1]);
    }
  }
  const pageBreadcrumb =
    view === 'stories'
      ? 'Studio Home'
      : view === 'lesson'
        ? `Lesson ${order(route)}: ${route.title}`
        : view === 'summary'
          ? `Completed: ${route.title}`
          : view === 'grammar'
            ? 'Grammar Lab'
            : view === 'immersion'
              ? 'i+1 Immersion Feed'
              : view === 'index' || view === 'words'
                ? 'Kanji & Word Index'
                : view === 'graph'
                  ? 'Skill Graph'
                  : 'Journal';
  const activeNavTarget = selected ?? next;
  return <section aria-label="Living Japanese" className="lj lj-screen max-w-[1260px] min-h-screen mx-auto px-4 sm:px-6 py-3 sm:py-4 animate-fade-up">
    <header className="lj-top">
      <button className="lj-exit" onClick={close}><ArrowLeft size={16}/> Main Menu</button>
      <div className="lj-header-brand">
        <strong>Living Japanese <span lang="ja">生きた日本語</span></strong>
        <span className="lj-page-pill" data-testid="living-current-page-pill">{pageBreadcrumb}</span>
      </div>
      <div className="lj-settings">
        <span className="lj-kicker">{save.totalXp.toLocaleString()} XP</span>
        <VoiceCastToggle popoverDirection="down" popoverAlign="right"/>
        <DisplayTweakerToggle popoverDirection="down" popoverAlign="right"/>
        <SoundToggle/><ThemeModeToggle compact/>
      </div>
    </header>
    {/* Compact Flagship Studio Telemetry Ribbon */}
    <div className="lj-telemetry-ribbon" data-testid="living-telemetry-ribbon">
      <div className="lj-tele-stat">
        <span className="lj-tele-label">Can-do Routes</span>
        <strong>{exploredRoutesCount}/{routes.length}</strong>
        <div className="lj-tele-bar" aria-hidden="true">
          <i style={{ width: `${Math.round((exploredRoutesCount / routes.length) * 100)}%` }} />
        </div>
      </div>
      <button type="button" className="lj-tele-pill" onClick={() => setView('immersion')}>
        <Newspaper size={14} />
        <span>i+1 Feed</span>
        <strong>{immersionReadCount}/{IMMERSION_SNIPPETS.length}</strong>
      </button>
      <button type="button" className="lj-tele-pill" onClick={() => setView('index')}>
        <Library size={14} />
        <span>Recall Focus</span>
        <strong>{focusCount} kanji</strong>
      </button>
      {dueRecallRoute && (
        <button
          type="button"
          className="lj-tele-pill lj-tele-due"
          onClick={() => choose(dueRecallRoute)}
        >
          <Flame size={14} />
          <span>Recall Due: {dueRecallRoute.title}</span>
          <ArrowRight size={13} />
        </button>
      )}
    </div>

    <nav aria-label="Living Japanese sections">
      <button aria-pressed={view==='stories'} data-testid="living-tab-home" onClick={()=>setView('stories')}><MessagesSquare size={16}/> Studio Home</button>
      <button aria-pressed={view==='grammar'} data-testid="living-tab-grammar" onClick={()=>setView('grammar')}><Layers size={16}/> Grammar Lab</button>
      <button aria-pressed={view==='lesson'||view==='summary'} data-testid="living-tab-active-lesson" onClick={()=>{if(view!=='lesson')choose(activeNavTarget)}}
        title={!progressFor(save,activeNavTarget,now).ready ? 'Delayed FSRS recall is resting until its due time' : undefined}
        disabled={!progressFor(save,activeNavTarget,now).ready}><MapPin size={16}/> {view==='lesson' ? 'Active Lesson' : `Resume: ${activeNavTarget.title}`}</button>
      <button aria-pressed={view==='immersion'} data-testid="living-tab-immersion" onClick={()=>setView('immersion')}><Newspaper size={16}/> Immersion</button>
      <button aria-pressed={view==='index'||view==='words'} onClick={()=>setView('index')}><Library size={16}/> Kanji index</button>
      <button aria-pressed={view==='graph'} onClick={()=>setView('graph')}><Network size={16}/> Skill graph</button>
      <button aria-pressed={view==='journal'} onClick={()=>setView('journal')}><BookOpen size={16}/> Journal</button>
    </nav>
    <div key={view} className="animate-fade-up">
      {view==='stories' && <Conversations {...{save,update,choose,selected,select,now,practice}} onIndex={()=>setView('index')} onGrammar={openGrammarTab} onImmersion={()=>setView('immersion')}/>}
      {view==='grammar' && <LivingGrammarStudio save={save} update={update} initialTab={grammarTab} recommendedTitle={next.title} onStartFirstLesson={()=>choose(next)}/>}
      {view==='immersion' && <LivingImmersionFeed {...{save,update,openCodex}} initialSnippetId={initialSnippetId}/>}
      {view==='graph' && <Graph {...{save,now,choose}}/>}
      {view==='journal' && <Journal {...{save,update}}/>}
      {view==='index' && <LivingIndex {...{save,update,choose,openCodex,openFudeDojo}} start={practice}/>}
      {view==='words' && <WordPractice {...{save,update,deck,preview}} exit={()=>setView('index')}/>}
      {view==='lesson' && <>
        <div className="lj-lesson-title">
          <div className="lj-inline" style={{ margin: 0, gap: 10 }}>
            <button
              type="button"
              data-testid="living-back-to-studio-home"
              className="lj-mini-btn"
              onClick={() => setView('stories')}
            >
              <ArrowLeft size={13} /> All Lessons
            </button>
            <h1>{route.title}</h1>
            {step !== 'build' && (
              <button
                type="button"
                data-sfx="custom"
                data-testid="living-header-speak-model"
                className="lj-mini-btn lj-header-speak-pill"
                title="Click to hear Ui speak this lesson's core Japanese sentence"
                onClick={() =>
                  speakAiriVoice(modelText(route), {
                    emotion: 'normal',
                    voisonaPresetId: 'dictionary_crisp',
                    force: true,
                  })
                }
              >
                <Volume2 size={13} />
                <span lang="ja">{modelText(route)}</span>
              </button>
            )}
          </div>
          <div className="lj-kicker">{formatArcDisplay(routeTierIndex(route)).name} · {formatPartnerRole(route)} · {route.band}</div>
        </div>
        <div className="lj-progress">{steps.map(s=>
          <div key={s} aria-current={s===step?'step':undefined} data-done={skill(save,route,s)?.complete}>
            {skill(save,route,s)?.complete && <Check size={13}/>}{route.world&&s==='change'?'Choose':labels[s]}</div>)}</div>
        <Exercise {...{save,update,route,step,advance,previous,remember}} openGrammar={openGrammarTab} key={route.id+step}/>
      </>}
      {view==='summary' && <div className="lj-summary">
        <div className="lj-kicker">{formatArcDisplay(routeTierIndex(route)).name} · Session record</div>
        <h1>{route.title}</h1>
        <p className="lj-jp" lang="ja">{modelText(route)} <Audio text={modelText(route)}/></p>
        <Coach {...{save,update}} state="match">
          {'I recorded '+summary.done+' activities, '+summary.independent+' without help. '+(summary.due
            ? 'I have a different situation for you after the review interval. Let this one rest.'
            : 'Check the journal for the replies you needed help with.')}
        </Coach>
        {summary.due > 0 && <p className="lj-inline"><Clock3 size={17}/> Next recall · {stamp(summary.due)}</p>}
        <div className="lj-inline">
          {progressFor(save,localNext,now).ready && <button className="lj-primary" onClick={()=>choose(localNext)}>{localNext.title} <ArrowRight size={16}/></button>}
          <button onClick={()=>setView('graph')}>View skills</button><button onClick={close}>Finish</button>
        </div>
      </div>}
    </div>
    <footer>Practice edition · Original dialogue pending native review. XP reflects practice. No proficiency credentials are awarded.</footer>
  </section>;
}

export function LivingLaunch({save,open}:{save:PlayerSaveData;open:()=>void}){
  const completed = routes.filter(r=>skill(save,r,'transfer')?.complete).length;
  return <button className="lj lj-launch squircle-card squircle-card-interactive" data-testid="living-open" onClick={open}>
    <GlowingEffect targetId="hub-living-launch" targetLabel="Main Menu · Living Japanese Studio" />
    <span className="lj-sign" lang="ja">話</span>
    <span><span className="lj-kicker">Conversations · {completed}/{routes.length}</span>
      <strong>Living Japanese <span lang="ja">生きた日本語</span></strong>
      <span>Build sentences, talk with companions and choose your kanji.</span></span>
    <span className="lj-cta">Open studio <ArrowRight size={17}/></span>
  </button>;
}
