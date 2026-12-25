import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock3, MapPin, Network, Undo2, Library, MessagesSquare, ChevronRight } from 'lucide-react';
import { HiraganaKeyboard } from './HiraganaKeyboard';
import { applyHiraganaModifier } from '../utils/japanese';
import { instructions, allRoutes as routes, senses, type Route } from '../data/livingPlans';
import { evaluateLine, labels, modelParts, modelText, progressFor, prompt, recommend,
  interval, recordLiving, noteAid, resumeLesson, skill, steps, type Step, type Submission } from '../engine/livingJapanese';
import { arcs, episodes } from '../data/livingWorlds';
import { indexChars, routeKanji, wordBank, wordId, type Word } from '../engine/livingIndex';
import { LivingIndex, FocusRow, WordPractice, useWordPreviews } from './LivingIndex';
import { Audio, Coach, Scene, speakLivingOutcome, type LivingProps as Props } from './LivingCompanion';
import { DisplayTweakerToggle } from './ui/DisplayTweakerToggle';
import GlowingEffect from './ui/GlowingEffect';
import { VoiceCastToggle } from './ui/VoiceCastToggle';
import { SoundToggle } from './ui/SoundToggle';
import { ThemeModeToggle } from './ui/ThemeModeToggle';
import type { PlayerSaveData } from '../types/kanji';
import { playSound } from '../engine/soundEngine';
import { stopJapaneseSpeech } from '../utils/japaneseSpeech';
import './living.css';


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

// Positions reflect the dependency layers in the Making plans curriculum.
const nodes: Record<string, [number,number]> = {
  locate:[24,96], ask:[24,26], wait:[102,65], time:[102,132], invite:[172,84],
  arrive:[242,101], delay:[242,158], notice:[242,26], courtesy:[313,65], negotiate:[388,81],
};
episodes.forEach((r,i)=>{nodes[r.id]=[90+i%4*99,212+Math.floor(i/4)*58]});
function SkillMap({save,selected,now,select}:{
  save:PlayerSaveData;selected:Route;now:number;select:(r:Route)=>void;
}) {
  return <div className="lj-map">
    <svg viewBox="0 0 412 356" aria-hidden="true">
      {routes.flatMap(r => r.requires.map(id => {
        const [x,y]=nodes[id], [end,bottom]=nodes[r.id];
        const mid = (x+end)/2;
        const path = r.world && !find(id).world
          ? 'M'+x+' '+y+' C-12 '+y+' -12 '+bottom+' '+end+' '+bottom
          : id === 'ask' && r.id === 'courtesy'
          ? 'M24 26 Q150 -24 313 65'
          : 'M'+x+' '+y+' C'+mid+' '+y+' '+mid+' '+bottom+' '+end+' '+bottom;
        return <path key={id+r.id} d={path} fill="none" strokeWidth={2}
          stroke={selected.id===id || selected===r ? 'var(--mint)' : 'var(--edge)'}/>;
      }))}
    </svg>
    {routes.map(r=>{
      const [x,y] = nodes[r.id];
      const status=progressFor(save,r,now);
      return <button key={r.id} aria-label={'Inspect '+r.title} title={r.title}
        style={{left:x/412*100+'%',top:y/356*100+'%'}} data-active={status.started}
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
      <p className="lj-muted">Follow the lines from left to right. Select a number or lesson to see what it builds on.</p>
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
      {selected.world && <Scene scene={selected.world.scene} who={selected.who} title={selected.title}/>}
      <div className="lj-kicker">{selected === advice ? 'Ai.ri’s pick · ' : ''}Can-do {order(selected)}</div>
      <h2>{selected.title}</h2>
      <p className="lj-muted">{selected.who} · {selected.register}</p>
      <button className="lj-primary" onClick={() => choose(selected)}>{status.ready && status.next ? 'Continue' : 'Practice again'} <ArrowRight size={16}/></button>
      {!status.next && <div className="lj-inline">
        <button onClick={()=>choose(selected,true)}>Revisit recall</button>
        <small>Same situation. {now < status.lastPractice + interval
          ? 'Unaided practice counts again after ' + stamp(status.lastPractice + interval) + '.'
          : 'An unaided answer can update your practice record.'}</small>
      </div>}
      {!status.ready && <small>Repeating this route moves the 18-hour check. Choose another stop to keep your time.</small>}
      <p className="lj-jp" lang="ja">{modelText(selected)} <Audio text={modelText(selected)}/></p>
      <p>{selected.gloss}</p>
      <p className="lj-muted">{selected.tip}</p>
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
  const ids = Object.keys(senses).filter(id => senses[id].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  const groups: [string, Step[]][] = [['Guided formation',['build']],['Listening',['listen']],['Transformations',['change']],
    ['Written replies',['reply']],['New situations',['transfer']],['Delayed recall',['return']]];
  return <div className="lj-graph">
    <div><h2>Practice record</h2><p className="lj-muted">Explored includes studied examples. Unaided counts first answers without help, including independent retries after 18 hours.</p>
      {groups.map(([title,group]) => {
        const items = routes.flatMap(r => group.map(s => skill(save,r,s)));
        const count = items.filter(s => s?.complete).length;
        const solo = items.filter(s => s?.lastIndependent).length;
        const attempts = items.reduce((n,s)=>n+(s?.attempts ?? 0),0);
        return <div className="lj-meter" key={title}><strong>{title}</strong>
          <small>{count}/{items.length} explored {group[0] !== 'build' && ' · ' + solo + ' unaided'} · {attempts} {attempts===1?'try':'tries'}</small>
          <div><i style={{width: count/items.length*100+'%'}}/><b style={{width:solo/items.length*100+'%'}}/></div>
        </div>;
      })}
      <h3>Reverse recall</h3>
      <p>{vocab.length} {vocab.length===1?'word':'words'} tried · {vocab.filter(([,s])=>s.lastIndependent).length} unaided · {save.living?.focus?.length??0} kanji selected</p>
      <h3>Recent attempts</h3>
      <div className="lj-log">{save.living?.history.slice(-8).reverse().map(event =>
        <div key={event.id}><span>{event.activity==='vocab'? 'Recall · '+wordBank.get(event.itemId)?.word: find(event.itemId.split('/')[0]).title+' · '+labels[event.activity]}<small>{stamp(event.timestamp)} · Try {event.attemptCount}
            {event.aids.length > 0 && ' · ' + event.aids.join(', ')}</small></span>
          <span>{event.outcome}<small>+{event.xp} XP</small></span></div>)}</div>
      {!save.living?.serial && <p>Your first exercise will appear here.</p>}
    </div>
    <div className="lj-card squircle-panel"><h2>Words in use</h2>
      <input aria-label="Search expressions" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try 駅, えき or station"/>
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

type ExerciseProps = Props & { route: Route; step: Step; advance: () => void; previous?: string; remember: (s:string) => void };
function Exercise({save,update,route:r,step,advance,previous,remember}: ExerciseProps) {
  const build = step === 'build';
  const listen = step === 'listen';
  const [incoming,goal] = prompt(r,step,save);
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
  const [placed,setPlaced] = useState<number[]>([]);
  const parts = modelParts(r);
  const [indices] = useState(()=>shuffled(listen ? 3 : parts.length));
  const [feedback,setFeedback] = useState<ReturnType<typeof evaluateLine> & {studied:boolean}>();
  const [isolated,setIsolated] = useState(false);
  const [keyboard,setKeyboard] = useState(false);
  const finalTask = step === 'transfer' || step === 'return';
  const [revisiting] = useState(()=>!!skill(save,r,step));
  const answer = build ? placed.map(i => parts[i][0]).join('') : draft;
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
  useEffect(() => () => stopJapaneseSpeech(),[]);
  function submit(studied = false) {
    if (finished || (!studied && (feedback || !answer.trim()))) return;
    const evaluated = evaluateLine(r,step,answer,save);
    const now = Date.now();
    const sub: Submission = { id: (save.living?.serial ?? 0)+1, route:r, step, answer, now,
      elapsedMs:now-started, aids: studied ? [...aids,'example'] : aids, studied };
    update(prev => recordLiving(prev,sub));
    setFeedback({...evaluated,studied});
    if (studied) {
      playSound('learned');
    } else if (evaluated.verdict === 'match') {
      playSound(aids.length === 0 && !build ? 'perfect' : 'correct');
      speakLivingOutcome('match', sub.id);
    } else if (evaluated.verdict === 'miss') {
      playSound('wrong');
      speakLivingOutcome('miss', sub.id);
    } else {
      playSound('uiClick');
    }
    if (step === 'change' && (studied || evaluated.verdict === 'match')) remember(studied ? evaluated.example : answer);
  }
  const log = save.living?.history.at(-1);
  const transcript = aids.includes('transcript');
  const reveal = !!finished || aids.includes('coach');
  const visibleKanji=indexChars(finished ? feedback.example : build ? modelText(r) : listen ? transcript ? r.listen[0] : '' : incoming);
  return <div className="lj-stage lj-exercise">
    <div className="lj-card squircle-panel">
      <GlowingEffect targetId="living-exercise-card" targetLabel="Living Japanese · Exercise Card" />
      <div className="lj-kicker">{build ? 'Sentence Forge' : listen ? 'Listening' : step === 'return' ? revisiting ? 'Recall practice' : 'Delayed recall' :
        step === 'transfer' ? revisiting ? 'Situation review' : 'New situation' : r.id === 'notice' ? 'Notice board' : 'Messages · ' + r.who} · {r.register}</div>
      {build ? <>
        <h2>{r.gloss}</h2>
        <div className="lj-line" lang="ja">
          {placed.length ? placed.map(i=><button key={i} disabled={!!feedback}
            onClick={()=>setPlaced(placed.filter(n=>n!==i))}>{parts[i][0]}</button>) : <span>Tap phrases in order</span>}
        </div>
        <div className="lj-inline lj-bank" lang="ja">{indices.map(i=>
          <button key={i} disabled={placed.includes(i)||!!feedback} onClick={()=>{playSound('choiceSelect');setPlaced([...placed,i])}}>
            <ruby>{parts[i][0]}<rt>{parts[i][0] !== parts[i][1] ? parts[i][1] : ''}</rt></ruby></button>)}
          <button aria-label="Undo last phrase" disabled={!placed.length||!!feedback} onClick={()=>setPlaced(placed.slice(0,-1))}><Undo2 size={18}/></button>
        </div>
      </> : listen ? <>
        <h2>{r.listen[1]}</h2>
        <div className="lj-inline">
          <Audio text={r.listen[0]} label={heard ? 'Play again' : 'Play message'} onPlay={()=>setHeard(true)}/>
          <Audio text={r.listen[0]} rate={0.78} label="0.8× slower" onPlay={()=>setHeard(true)}/>
          {!transcript && !feedback && <button onClick={()=>assisted('transcript')}>Read transcript</button>}
        </div>
        {(transcript || finished) && <p className="lj-jp" lang="ja">{r.listen[0]}</p>}
        <div className="lj-inline lj-bank" lang="ja">{indices.map(i=>
          <button key={i} aria-pressed={draft===r.listen[2+i]} disabled={!!feedback || (!heard && !transcript)}
            onClick={()=>setDraft(r.listen[2+i])}>{r.listen[2+i]}</button>)}</div>
      </> : <>
        {step === 'reply' && replyTo && <div className="lj-history" lang="ja">{r.turns[0][0]}<br/>↳ {replyTo}</div>}
        <div className="lj-jp" lang="ja">{incoming} <Audio text={incoming}/></div>
        {finalTask ? <>
          <h2 lang="ja">{(r.world?.goals??instructions[r.id])[step==='transfer'?0:1]}</h2>
          {!aids.includes('translation') && !feedback
            ? <button onClick={()=>assisted('translation')}>Show English goal</button>
            : aids.includes('translation') && <p>{goal}</p>}
        </> : <h2>{goal}</h2>}
        <input aria-label="Japanese reply" lang="ja" placeholder="日本語で入力…" autoComplete="off"
          value={draft} maxLength={180} disabled={!!feedback} onChange={e=>setDraft(e.target.value)}
          onKeyDown={e=>{ if(e.key==='Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault(); submit();
          } }}/>
        <small>Kana or kanji · Other natural replies may need review.</small>
        {!feedback && <div className="lj-inline"><button aria-expanded={keyboard}
          onClick={()=>setKeyboard(!keyboard)}>{keyboard ? 'Hide keyboard' : 'Kana keyboard'}</button></div>}
        {!feedback && keyboard && <div className="lj-keys">
          <HiraganaKeyboard onChar={ch=>setDraft(s=>(s+ch).slice(0,180))}
            onModifier={mod=>setDraft(s=>applyHiraganaModifier(s,mod))}
            onBackspace={()=>setDraft(s=>s.slice(0,-1))} onClear={()=>setDraft('')}/>
        </div>}
      </>}
      {!feedback ? <div className="lj-inline lj-actions">
        <button className="lj-primary" disabled={!answer.trim() || build && placed.length!==parts.length}
          onClick={()=>submit()}>Check answer <ArrowRight size={16}/></button>
        {!build && !listen && !reveal && <button onClick={()=>assisted('coach')}>Ask Ai.ri</button>}
        <button onClick={()=>submit(true)}>Study answer</button>
      </div> : <div className="lj-result" tabIndex={-1} ref={result} role="status">
        <strong>{feedback.studied ? 'Study example' : finished ? 'Matched · ' + log?.outcome :
          feedback.verdict==='miss' ? 'Try a correction' : 'Needs review'} {log?.xp ? ' · +' + log.xp + ' XP' : ''}</strong>
        {finished && <div lang="ja" className="lj-jp">{feedback.example} {!listen && <Audio text={feedback.example}/>}</div>}
        {!feedback.studied && <p>{feedback.note}</p>}
        {finished ? <button className="lj-primary" onClick={advance}>Continue <ArrowRight size={16}/></button> :
          <div className="lj-inline">
            <button className="lj-primary" onClick={()=>{setFeedback(undefined);setPlaced([]);if(listen)setDraft('');}}>Try again</button>
            {(step==='change' || step==='reply') && <button onClick={()=>submit(true)}>Study this and try a different situation</button>}
          </div>}
      </div>}
    </div>
    <div>
      <Coach {...{save,update}} badge={r.who+' · '+(r.world&&step==='change'?'Choose':labels[step])} state={feedback?.studied?'study':finished?'match':
        feedback?.verdict==='miss'?'correct':feedback?'review':'guide'}>
        {feedback && !finished ? feedback.note : build || reveal ? r.tip : finalTask ? 'Try the situation in Japanese first. You can reveal the goal in English for assisted practice.' :
         listen ? 'The transcript is there if the voice is unavailable. I record text support separately.' :
         'Read the situation first. I can show you how the original sentence works if you need it.'}
      </Coach>
      {build || reveal ? <><div className="lj-inline">
        <button onClick={()=>setIsolated(!isolated)}><BookOpen size={16}/> {isolated ? 'Hide' : 'Explore'} phrases</button>
        {build && <Audio text={modelText(r)} label="Hear model" onPlay={()=>assisted('example')}/>}
      </div>{isolated && <div className="lj-card squircle-panel"><SenseList {...{save,update}} ids={[...new Set([...r.model.split(' '),...r.world?.focus??[]])]}/></div>}</> : null}
      {r.world && <Scene scene={r.world.scene} who={r.who} title={r.title}/>}
      {visibleKanji.length>0 && <div className="lj-collect"><small>Tap to add kanji to your recall set</small>
        <FocusRow {...{save,update}} chars={visibleKanji}/></div>}
    </div>
  </div>;
}

function Conversations({save,update,selected,select,choose,now,practice,onIndex}:Props & {
  selected:Route;select:(r:Route)=>void;choose:(r:Route)=>void;now:number;
  practice:(words:Word[])=>void;onIndex:()=>void;
}){
  const arc=selected.world?.arc??0;
  const world=arcs[arc];
  const lessons=routes.filter(r=>(r.world?.arc??0)===arc);
  const status=progressFor(save,selected,now);
  const chars=routeKanji.get(selected.id)??[];
  const deck=(selected.world?.focus??[]).flatMap(id=>{
    const [form,kana]=senses[id];
    const word=wordBank.get(wordId(form,kana));
    return word?[word]:[];
  });
  function switchWorld(i:number){
    const options=routes.filter(r=>(r.world?.arc??0)===i);
    select(options.find(r=>{const s=progressFor(save,r,now);return s.next && s.ready})??options[0]);
  }
  return <>
    <div className="lj-worlds">{arcs.map((w,i)=><button className="squircle-card squircle-card-interactive" key={w.name}
      aria-pressed={arc===i} onClick={()=>switchWorld(i)}>
      <span lang="ja">{w.title}</span><strong>{w.name}</strong>
    </button>)}</div>
    <div className="lj-stage">
      <div>
        <div className="lj-card squircle-panel">
          <GlowingEffect targetId="living-hero-card" targetLabel="Living Japanese · Active Conversation" />
          <Scene scene={selected.world?.scene??world.scene} who={selected.who} title={selected.title}/>
          <div className="lj-kicker">{selected.who} · {selected.register} · {status.done}/6</div>
          <h1>{selected.title}</h1>
          <p className="lj-muted">{selected.gloss}</p>
          <div className="lj-inline">
            <button className="lj-primary" onClick={()=>choose(selected)}>
              {!status.ready || !status.next?'Practice again':status.next==='return'?'Start recall':status.started?'Continue':'Start lesson'} <ArrowRight size={16}/>
            </button>
            {deck.length>0 && <button onClick={()=>practice(deck)}>Recall {deck.length} words</button>}
          </div>
          {!status.ready && <small>Next recall · {stamp(status.due)}. Repeating the lesson restarts the 18-hour interval.</small>}
        </div>
        <div className="lj-card squircle-panel">
          <div className="lj-heading"><strong>Lesson kanji</strong><button onClick={onIndex}>Index · {save.living?.focus?.length??0} selected <ChevronRight size={14}/></button></div>
          <small>Tap any character to add it to your recall set.</small>
          <FocusRow {...{save,update,chars}}/>
        </div>
      </div>
      <div>
        <div className="lj-card squircle-panel">
          <div className="lj-heading"><div className="lj-kicker">{world.name} · {lessons.length} lessons</div>
            <span className="lj-muted">{lessons.filter(r=>skill(save,r,'transfer')?.complete).length} explored</span></div>
          <div className="lj-rail">{lessons.map((r,i)=>{
            const progress=progressFor(save,r,now);
            return <button key={r.id} aria-pressed={selected===r} onClick={()=>select(r)}>
              <span>{String(i+1).padStart(2,'0')}</span><span>{r.title}</span>
              <strong>{progress.next==='return'&&progress.ready?'Due':progress.done+'/6'}</strong>
            </button>;
          })}</div>
        </div>
        <Coach {...{save,update}} badge={selected.who+' · '+selected.band} lead="……どれから始める？">
          {status.next==='return' ? status.ready?'You left this lesson for at least 18 hours. I have a different situation ready.'
            :'I saved your progress. Choose another conversation while the recall is waiting.':
            (selected.world?'Your first message changes the next question. Read what '+selected.who+' asks before you answer. ':'Start with the phrase tiles. Then write your own reply without them. ')+
            (status.missing.length?'For a little more support, try “'+find(status.missing[0]).title+'” first.':world.description)}
        </Coach>
      </div>
    </div>
  </>;
}

type View='stories'|'lesson'|'graph'|'journal'|'summary'|'index'|'words';
export function LivingJapanese({save,update,close,openCodex}:Props & {close:()=>void;openCodex:(ch:string)=>void}) {
  const [now,setNow] = useState(Date.now);
  const [route,setRoute] = useState(()=>recommend(save,now));
  const [selected,select]=useState<Route>(()=>routes.find(r=>r.id===save.living?.current)??episodes[0]);
  const [step,setStep] = useState<Step>(()=>progressFor(save,route,now).next ?? 'build');
  const [view,setView] = useState<View>(()=>progressFor(save,route,now).started &&
    progressFor(save,route,now).ready && progressFor(save,route,now).next?'lesson':'stories');
  const [previous,remember]=useState('');
  const [deck,setDeck]=useState<Word[]>([]);
  const [preview,setPreview]=useState(false);
  const summary=progressFor(save,route,now);
  const next=recommend(save,now);
  const localNext=routes.find(r=>r.requires.includes(route.id)&&r.world?.arc===route.world?.arc&&progressFor(save,r,now).next==='build')??next;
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
  return <section aria-label="Living Japanese" className="lj lj-screen max-w-6xl min-h-screen mx-auto px-4 sm:px-6 py-3 sm:py-4 animate-fade-up">
    <header className="lj-top">
      <button className="lj-exit" onClick={close}><ArrowLeft size={16}/> Main Menu</button>
      <strong>Living Japanese <span lang="ja">生きた日本語</span></strong>
      <div className="lj-settings">
        <span className="lj-kicker">{save.totalXp.toLocaleString()} XP</span>
        <VoiceCastToggle popoverDirection="down" popoverAlign="right"/>
        <DisplayTweakerToggle popoverDirection="down" popoverAlign="right"/>
        <SoundToggle/><ThemeModeToggle compact/>
      </div>
    </header>
    <nav aria-label="Living Japanese sections">
      <button aria-pressed={view==='stories'} onClick={()=>setView('stories')}><MessagesSquare size={16}/> Conversations</button>
      <button aria-pressed={view==='lesson'||view==='summary'} onClick={()=>{if(view!=='lesson')choose(next)}}
        disabled={!progressFor(save,next,now).ready}><MapPin size={16}/> Route</button>
      <button aria-pressed={view==='index'||view==='words'} onClick={()=>setView('index')}><Library size={16}/> Kanji index</button>
      <button aria-pressed={view==='graph'} onClick={()=>setView('graph')}><Network size={16}/> Skill graph</button>
      <button aria-pressed={view==='journal'} onClick={()=>setView('journal')}><BookOpen size={16}/> Journal</button>
    </nav>
    <div key={view} className="animate-fade-up">
      {view==='stories' && <Conversations {...{save,update,choose,selected,select,now,practice}} onIndex={()=>setView('index')}/>}
      {view==='graph' && <Graph {...{save,now,choose}}/>}
      {view==='journal' && <Journal {...{save,update}}/>}
      {view==='index' && <LivingIndex {...{save,update,choose,openCodex}} start={practice}/>}
      {view==='words' && <WordPractice {...{save,update,deck,preview}} exit={()=>setView('index')}/>}
      {view==='lesson' && <>
        <div className="lj-lesson-title"><h1>{route.title}</h1>
          <div className="lj-kicker">{arcs[route.world?.arc??0].name} · {route.who} · {route.band}</div>
        </div>
        <div className="lj-progress">{steps.map(s=>
          <div key={s} aria-current={s===step?'step':undefined} data-done={skill(save,route,s)?.complete}>
            {skill(save,route,s)?.complete && <Check size={13}/>}{route.world&&s==='change'?'Choose':labels[s]}</div>)}</div>
        <Exercise {...{save,update,route,step,advance,previous,remember}} key={route.id+step}/>
      </>}
      {view==='summary' && <div className="lj-summary">
        <div className="lj-kicker">{arcs[route.world?.arc??0].name} · Session record</div>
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
