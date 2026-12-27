import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Check, ChevronLeft, ChevronRight, HelpCircle, PenTool, Search } from 'lucide-react';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { type Route } from '../data/livingPlans';
import { focusKanji, interval, recordWord, noteWordViews } from '../engine/livingJapanese';
import { ambiguous, catalog, kanjiRoutes, kanjiWords, makeDeck, searchKanji, searchWords, wordBank, wordMatches,
  type Filter, type Word } from '../engine/livingIndex';
import { playSound } from '../engine/soundEngine';
import { applyHiraganaModifier } from '../utils/japanese';
import { HiraganaKeyboard } from './HiraganaKeyboard';
import { Audio, Coach, formatPartnerRole, speakLivingOutcome, type LivingProps } from './LivingCompanion';
import GlowingEffect from './ui/GlowingEffect';

// Only rows that reach the viewport are aids. A long index or journal
// should not pre-expose every entry below the fold.
export function useWordPreviews(update:LivingProps['update'],pageKey:string) {
  const list=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const node=list.current;
    if(!node) return;
    const rows=node.querySelectorAll<HTMLElement>('[data-lj-word]');
    const mark=(ids:string[])=>{
      const now=Date.now();
      if(ids.length) update(s=>noteWordViews(s,ids,now));
    };
    if(typeof IntersectionObserver==='undefined'){
      mark([...rows].map(row=>row.dataset.ljWord!));
      return;
    }
    const observer=new IntersectionObserver(changes=>{
      const ids:string[]=[];
      for(const entry of changes) if(entry.isIntersecting){
        ids.push((entry.target as HTMLElement).dataset.ljWord!);
        observer.unobserve(entry.target);
      }
      mark(ids);
    });
    rows.forEach(row=>observer.observe(row));
    return ()=>observer.disconnect();
  },[update,pageKey]);
  return list;
}

export function FocusRow({save,update,chars}:{chars:string[]} & LivingProps){
  const focus=save.living?.focus??[];
  return <div className="lj-inline lj-chars">
    {chars.map(ch=><button key={ch} lang="ja" title={KANJI_BY_CHAR[ch].meaning}
      aria-label={'Select '+ch} aria-pressed={focus.includes(ch)}
      onClick={()=>update(s=>focusKanji(s,focus.includes(ch)?focus.filter(c=>c!==ch):[...focus,ch]))}>{ch}</button>)}
  </div>;
}

type IndexProps = LivingProps & {
  openCodex:(ch:string)=>void;
  openFudeDojo?:(ch:string)=>void;
  choose:(route:Route)=>void;
  start:(words:Word[],preview:boolean)=>void;
  initial?:string;
};
const filters:Filter[]=['All','In lessons','Selected','Seen','Needs work','Unseen'];
export function LivingIndex({save,update,openCodex,openFudeDojo,choose,start,initial}:IndexProps){
  const [query,setQuery]=useState('');
  const [stage,setStage]=useState(0);
  const [filter,setFilter]=useState<Filter>('All');
  const [words,setWords]=useState(false);
  const [scoped,setScoped]=useState(false);
  const [curated,setCurated]=useState(false);
  const [size,setSize]=useState(10);
  const focus=save.living?.focus??[];
  const [ch,setCh]=useState(initial??focus.at(-1)??'駅');
  const [page,setPage]=useState(0);
  const rows=useMemo(()=>words?[]:searchKanji(save,query,stage,filter),[save,query,stage,filter,words]);
  const list=useMemo(()=>words?searchWords(query,scoped?focus:undefined,curated):[],[query,focus,scoped,words,curated]);
  const total=words?list.length:rows.length;
  const limit=words?10:36;
  const pages=Math.max(1,Math.ceil(total/limit));
  const current=Math.min(pages-1,page);
  const visible=list.slice(current*limit,(current+1)*limit);
  const wordList=useWordPreviews(update,visible.map(w=>w.id).join(' '));
  const active=!words && rows.length && !rows.some(g=>g.char===ch) ? rows[0].char : ch;
  const k=KANJI_BY_CHAR[active];
  const choices=kanjiRoutes.get(active)??[];
  const scroll=useRef<HTMLDivElement>(null);
  const select=(chars:string[])=>update(prev=>focusKanji(prev,chars));
  function tab(asWords:boolean,onlyFocus=false) {
    setWords(asWords);setScoped(onlyFocus);setQuery('');setPage(0);setCurated(false);
  }
  const batch=()=>start(makeDeck(focus,save,Date.now(),size,interval),false);
  const flip=(n:number)=>{setPage(n);scroll.current?.scrollIntoView({block:'start'})};
  return <>
    <div className="lj-heading"><div>
      <span className="lj-kicker">Vocabulary · 語彙</span><h1>Kanji index</h1>
      <span className="lj-muted">{catalog.length.toLocaleString()} kanji · {wordBank.size.toLocaleString()} indexed word pairs · All seven stages</span>
    </div><div className="lj-inline">
      <button aria-pressed={!words} onClick={()=>tab(false)}>Kanji</button>
      <button aria-pressed={words} onClick={()=>tab(true)}>Words</button>
    </div></div>
    <div className="lj-selection squircle-card">
      <div><strong><Bookmark size={15}/> {focus.length} selected</strong>
        <span className="lj-muted" lang="ja">{focus.slice(-14).join('  ')}{focus.length>14?' …':''}</span>
      </div>
      <div className="lj-inline">
        <button disabled={!focus.length} onClick={()=>{select([]);setScoped(false)}}>Clear</button>
        <button disabled={!focus.length} onClick={()=>tab(true,true)}>Selected words</button>
        <select aria-label="Recall length" value={size} onChange={e=>setSize(Number(e.target.value))}>
          {[5,10,20,40].map(n=><option value={n} key={n}>Up to {n}</option>)}
        </select>
        <button className="lj-primary" disabled={!focus.length} onClick={batch}>Reverse recall <ArrowRight size={15}/></button>
      </div>
    </div>
    <div className="lj-index">
      <div className="lj-card squircle-panel" ref={scroll}>
        <label className="lj-search"><Search size={17}/><input aria-label="Search the index" type="search"
          value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}
          placeholder="Kanji, kana, romaji or English"/></label>
        <div className="lj-inline">
          {words?<>
            <button aria-pressed={scoped} disabled={!focus.length} onClick={()=>{setScoped(!scoped);setPage(0)}}>Selected only</button>
            <button aria-pressed={curated} onClick={()=>{setCurated(!curated);setPage(0)}}>Dialogue phrases</button>
          </>:<>
            <select aria-label="Kanji stage" value={stage} onChange={e=>{setStage(Number(e.target.value));setPage(0)}}>
              {['All stages','Stage I','Stage II','Stage III','Stage IV','Stage V','Stage VI','★ Frontier'].map((title,i)=>
                <option value={i} key={title}>{title}</option>)}
            </select>
            <select aria-label="Kanji progress" value={filter} onChange={e=>{setFilter(e.target.value as Filter);setPage(0)}}>
              {filters.map(f=><option key={f}>{f}</option>)}
            </select>
            <button disabled={!total} onClick={()=>{select([...focus,...rows.map(k=>k.char)]);setCh(rows[0].char)}}>Add all {total}</button>
          </>}
        </div>
        <div className="lj-pages"><span>{total.toLocaleString()} {total === 1 ? 'match' : 'matches'}</span>
          <button aria-label="Previous page" disabled={!current} onClick={()=>flip(current-1)}><ChevronLeft size={15}/></button>
          <span>{current+1} / {pages}</span>
          <button aria-label="Next page" disabled={current+1>=pages} onClick={()=>flip(current+1)}><ChevronRight size={15}/></button>
        </div>
        {!total && <p className="lj-muted">No matches. Try another spelling or clear a filter.</p>}
        {words?<div className="lj-words" ref={wordList}>{visible.map(w=>
          <div key={w.id} data-lj-word={w.id}>
            <div><strong lang="ja">{w.word}</strong> <span lang="ja">{w.reading}</span>
              <small>{w.meaning} · {w.usage?w.usage.part+' · '+w.usage.register:w.domain}</small>
              {w.usage && <span className="lj-frame" lang="ja">{w.usage.frame}</span>}
              {w.kanji.length>0 && <FocusRow {...{save,update}} chars={w.kanji}/>}
            </div>
            <Audio text={w.reading} label={'Hear '+w.word}/>
            <button aria-label={'Practice '+w.word} onClick={()=>start([w],true)}>Practice</button>
          </div>)}</div>:
          <div className="lj-tiles">
            {rows.slice(current*limit,(current+1)*limit).map(glyph=>{
              const selected=focus.includes(glyph.char);
              const prog = save.progress[glyph.char];
              const statusDot = prog?.mastered
                ? 'mastered'
                : (prog?.seenCount || prog?.mode2Attempts)
                  ? 'seen'
                  : undefined;
              return <button key={glyph.char} lang="ja" aria-label={'Select '+glyph.char}
                title={glyph.meaning + (statusDot === 'mastered' ? ' · Mastered' : statusDot === 'seen' ? ' · Seen' : '')}
                aria-pressed={selected} onClick={()=>{
                  setCh(glyph.char);
                  select(selected?focus.filter(c=>c!==glyph.char):[...focus,glyph.char]);
                }}>
                {statusDot && <i className="lj-tile-dot" data-status={statusDot} aria-hidden="true"/>}
                {selected && <Check size={12}/>}<b>{glyph.char}</b><small lang="en">{glyph.meaning}</small>
              </button>;
            })}
          </div>}
      </div>
      <div>
        <div className="lj-card squircle-panel">
          <GlowingEffect targetId="living-index-detail" targetLabel="Living Japanese · Kanji Detail" />
          <div className="lj-kicker">{k.stage===7?'★ Frontier':'Stage '+k.stage} · {k.strokes} strokes · {kanjiWords.get(active)?.length ?? 0} words</div>
          <div className="lj-glyph"><b lang="ja">{active}</b>
            <div><strong>{k.meaning}</strong><p lang="ja">{[...k.kun,...k.on].join(' · ')}</p></div></div>
          <div className="lj-inline">
            <button onClick={()=>openCodex(active)}>Open Codex</button>
            {openFudeDojo && (
              <button
                type="button"
                data-testid="living-index-fude-btn"
                onClick={() => openFudeDojo(active)}
              >
                <PenTool size={14} /> Write in Fude 筆
              </button>
            )}
            <button onClick={()=>{setCh(active);tab(true);setQuery(active)}}>Words with {active}</button>
          </div>
          {choices.length>0 && <><h3>In conversation</h3>
            <div className="lj-rail">{choices.map(r=>{
              const pRole = formatPartnerRole(r);
              const meta = pRole.toLowerCase() === r.register.toLowerCase() || (pRole === 'Friend' && r.register === 'Friends')
                ? r.register
                : `${pRole} · ${r.register}`;
              return <button key={r.id} onClick={()=>choose(r)}>
                <span>{pRole[0]}</span><span>{r.title}<small>{meta}</small></span><ArrowRight size={15}/>
              </button>;
            })}</div></>}
        </div>
        <Coach {...{save,update}} badge="Word practice">{focus.length
          ? 'I’ll draw words from your selection. If a compound belongs to two of these kanji, I’ll only ask for it once in this set.'
          : 'Select the kanji you want to use. I’ll put their words together for a reverse recall session. You can also open a related conversation here.'}</Coach>
      </div>
    </div>
  </>;
}

export function WordPractice({save,update,deck,preview,exit}:LivingProps & {
  deck:Word[];preview:boolean;exit:()=>void;
}){
  const [i,setI]=useState(0);
  const [matches,setMatches]=useState(0);
  const [startXp]=useState(save.totalXp);
  const word=deck[i];
  useEffect(()=>{window.scrollTo(0,0)},[i]);
  if(!word) return <div className="lj-summary">
    <div className="lj-kicker">Reverse recall · Session record</div>
    <h1>{matches} of {deck.length} matched</h1>
    <p>+{save.totalXp-startXp} XP · See the journal for assistance and retry history.</p>
    <button className="lj-primary" onClick={exit}>Back to the index</button>
  </div>;
  return <>
    <div className="lj-heading"><div><div className="lj-kicker">Vocabulary · {i+1} / {deck.length}</div><h1>Reverse recall</h1></div>
      <button onClick={exit}><ArrowLeft size={15}/> End set</button></div>
    <WordPrompt key={word.id} {...{word,save,update,preview}} next={matched=>{setI(i+1);if(matched)setMatches(matches+1)}}/>
  </>;
}

function WordPrompt({save,update,word:w,next,preview}:LivingProps & {word:Word;next:(matched:boolean)=>void;preview:boolean}){
  const [draft,setDraft]=useState('');
  const [keyboard,setKeyboard]=useState(false);
  const [hintShown,setHintShown]=useState(false);
  const [started]=useState(Date.now);
  const [supported]=useState(()=>preview || started-(save.living?.pending?.[w.id]?.at??0)<interval);
  const [result,setResult]=useState<'match'|'study'|'review'>();
  const log=save.living?.history.at(-1);
  const finish=result==='match'||result==='study';
  const maskedFrame = useMemo(() => {
    if (!w.usage?.frame) return '';
    return w.usage.frame.includes(w.word)
      ? w.usage.frame.replaceAll(w.word, '[ ? ]')
      : '';
  }, [w.usage?.frame, w.word]);
  function submit(studied=false){
    if(finish || !studied && (result || !draft.trim())) return;
    const now=Date.now();
    const id=(save.living?.serial??0)+1;
    const aids: Array<'example' | 'coach'> = [];
    if (supported || studied) aids.push('example');
    if (hintShown) aids.push('coach');
    const matched = !studied && wordMatches(w, draft);
    update(s=>recordWord(s,w.id,{now,id,answer:draft,aids,studied,elapsedMs:now-started}));
    if (studied) {
      playSound('learned');
    } else if (matched) {
      playSound(aids.length === 0 ? 'perfect' : 'correct');
      speakLivingOutcome('match', id);
    } else {
      playSound('wrong');
    }
    setResult(studied?'study':matched?'match':'review');
  }
  const requiresKana=ambiguous.has(w.word);
  const part=w.usage?.part.split(' · ').at(-1)?.replace('い-adjective','i-adjective')
    .replace('な-adjective','na-adjective').replace('する noun','verbal noun')||'word';
  return <div className="lj-stage">
    <div className="lj-card squircle-panel">
      <GlowingEffect targetId="living-word-recall" targetLabel="Living Japanese · Reverse Recall" />
      <div className="lj-kicker">{supported || hintShown?'Assisted practice':w.usage?'Dialogue vocabulary':w.domain+' · Lexicon'}</div>
      <h2>{w.meaning.replace(/ · [^·]*[ぁ-ヿ一-龯].*$/u,'')}</h2>
      <p className="lj-muted">Write in Japanese · {part} · {w.usage ? w.usage.register+' · ' : ''} {requiresKana?'This spelling has multiple readings. Use kana.':'Kana or kanji.'}</p>
      {hintShown && !finish && (
        <div className="lj-clue" role="note" data-testid="living-word-clue">
          <span>{w.reading.length} hiragana · opens with <b lang="ja">「{w.reading[0]}…」</b></span>
          {maskedFrame && <span lang="ja">Context: {maskedFrame}</span>}
        </div>
      )}
      <input aria-label="Japanese word" lang="ja" value={draft} disabled={!!result}
        placeholder="日本語で入力…" maxLength={100} autoComplete="off" onChange={e=>setDraft(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();submit()}}}/>
      {!result && <><div className="lj-inline">
        <button aria-expanded={keyboard} onClick={()=>setKeyboard(!keyboard)}>Kana keyboard</button>
        {!hintShown && <button onClick={()=>{playSound('hint');setHintShown(true)}}><HelpCircle size={15}/> Ask AI.RI</button>}
        <button className="lj-primary" disabled={!draft.trim()} onClick={()=>submit()}>Check word</button></div>
        {keyboard && <div className="lj-keys"><HiraganaKeyboard onChar={c=>setDraft(s=>(s+c).slice(0,100))}
          onModifier={m=>setDraft(s=>applyHiraganaModifier(s,m))} onClear={()=>setDraft('')} onBackspace={()=>setDraft(s=>s.slice(0,-1))}/></div>}</>}
      {result && <div role="status" className="lj-result">
        <strong>{finish?result==='match'?'Matched · '+log?.outcome+' · +'+log?.xp+' XP':'Study example':'Needs review'}</strong>
        {finish?<><p className="lj-jp" lang="ja">{w.word} · {w.reading} <Audio text={w.reading}/></p>
          {w.usage && <p lang="ja">{w.usage.frame} <Audio text={w.usage.frame}/></p>}
          <button className="lj-primary" onClick={()=>next(result==='match')}>Continue <ArrowRight size={16}/></button></>:
          <div className="lj-inline"><button onClick={()=>setResult(undefined)}>Try again</button></div>}
      </div>}
      {!finish && <button onClick={()=>submit(true)}>Study answer</button>}
    </div>
    <Coach {...{save,update}} state={result} badge="Vocabulary" seed={w.word.charCodeAt(0)}>{finish
      ? '「'+w.word+'」 is read 「'+w.reading+'」. '+(w.usage?'In a phrase, 「'+w.usage.frame+'」.':'The indexed sense here is “'+w.meaning+'”.')
      : hintShown ? 'Start from the first sound 「'+w.reading[0]+'…」 ('+w.reading.length+' hiragana).'+(maskedFrame?' Picture it inside 「'+maskedFrame+'」.':'')+' I logged this clue as assisted practice.'
      : result==='review'?'That wording may be possible. I can only check the indexed word here. Try another form or compare the entry.'
      : 'Recall the whole expression from its meaning. I’ll keep this word separate from sentence work and kanji mastery.'}</Coach>
  </div>;
}
