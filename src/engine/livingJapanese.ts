import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { wordBank, wordMatches } from './livingIndex';
import { allRoutes as routes, senses, contentRevision, reviewStatus, type Route } from '../data/livingPlans';
import type { PlayerSaveData } from '../types/kanji';
import { katakanaToHiragana } from '../utils/japanese';
import { computeNextDailyStreak } from './masteryXp';
import { getRankXpMultiplier } from './masteryRanks';

export const steps = ['build','listen','change','reply','transfer','return'] as const;
export type Step = typeof steps[number];
export const labels: Record<Step,string> = {
  build: 'Build', listen: 'Listen', change: 'Adapt', reply: 'Reply', transfer: 'New scene', return: 'Recall',
};
export const interval = 18 * 3_600_000;
const outcomes = ['independent','assisted','recovered','studied','failed','uncertain'] as const;
type Outcome = typeof outcomes[number];
const aidTypes = ['coach','transcript','example','translation'] as const;
type Aid = typeof aidTypes[number];
const validTime = (n:number) => Number.isSafeInteger(n) && n > 0 && n < 8e15;
const validCount = (n:number) => Number.isSafeInteger(n) && n >= 0;
const knownAids = (list:Aid[]) => [...new Set(list.filter(a => aidTypes.includes(a)))];
export interface EvidenceEvent {
  id: number;
  itemId: string;
  activity: Step|'vocab';
  timestamp: number;
  outcome: Outcome;
  aids: Aid[];
  attemptCount: number;
  elapsedMs: number;
  contentRevision: string;
  rubricRevision: 1;
  reviewStatus: 'practice';
  xp: number;
}
interface Skill {
  choice?: 0|1;
  attempts: number;
  lastSeen: number;
  lastIndependent: number;
  outcome: Outcome;
  complete: boolean;
  xp: number;
}
export interface LivingRecord {
  version: 1;
  serial: number;
  items: Record<string, Skill>;
  focus?: string[];
  current?: string;
  history: EvidenceEvent[];
  pending?: Record<string, { at: number; aids: Aid[] }>;
}
const blank = (): LivingRecord => ({ version: 1, serial: 0, items: {}, history: [] });
const itemKey = (route: Route, step: Step) => route.id + '/' + step;
export function skill(save: PlayerSaveData, route: Route, step: Step) {
  return save.living?.items[itemKey(route, step)];
}

export function restoreLiving(raw?: LivingRecord): LivingRecord | undefined {
  if (!raw || raw.version !== 1 || !Number.isSafeInteger(raw.serial) || raw.serial < 0) return;
  const restored = blank();
  restored.serial = raw.serial;
  if (Array.isArray(raw.focus)) restored.focus=cleanFocus(raw.focus);
  if (routes.some(r=>r.id===raw.current)) restored.current=raw.current;
  const keys = routes.flatMap(route=>steps.map(step=>itemKey(route,step)));
  for(const id of new Set([...Object.keys(raw.items??{}),...Object.keys(raw.pending??{})])) {
    if(wordBank.has(id)) keys.push(id);
  }
  for (const key of keys) {
    const aid = raw.pending?.[key];
    if (aid && validTime(aid.at) && Array.isArray(aid.aids)) {
      const aids = knownAids(aid.aids);
      if (aids.length) (restored.pending ??= {})[key] = { at:aid.at, aids };
    }
    const s = raw.items?.[key];
    if (!s || !outcomes.includes(s.outcome) || typeof s.complete !== 'boolean' ||
        !validTime(s.lastSeen) || ![s.lastIndependent,s.attempts,s.xp].every(validCount) ||
        !s.attempts || s.lastIndependent > s.lastSeen) continue;
    const { attempts,lastSeen,lastIndependent,outcome,complete,xp } = s;
    restored.items[key] = { attempts,lastSeen,lastIndependent,outcome,complete,xp };
    if (key.endsWith('/change') && (s.choice===0 || s.choice===1)) restored.items[key].choice=s.choice;
  }
  // Keep the compact per-item record authoritative when the bounded journal rolls over.
  let lastId = 0;
  if (Array.isArray(raw.history)) for (const e of raw.history.slice(-120)) {
    if (!e || (e.activity!=='vocab' && !steps.includes(e.activity)) || typeof e.itemId !== 'string' ||
        !Object.hasOwn(restored.items,e.itemId) || !e.itemId.endsWith('/'+e.activity) ||
        !validCount(e.id) || e.id <= lastId || e.id > raw.serial || !outcomes.includes(e.outcome) ||
        !validTime(e.timestamp) || !validCount(e.elapsedMs) || !validCount(e.xp) ||
        !validCount(e.attemptCount) || !e.attemptCount || !Array.isArray(e.aids) ||
        e.rubricRevision !== 1 || e.reviewStatus !== 'practice' || typeof e.contentRevision !== 'string') continue;
    const { id,itemId,activity,timestamp,outcome,attemptCount,elapsedMs,contentRevision,xp } = e;
    restored.history.push({ id,itemId,activity,timestamp,outcome,aids:knownAids(e.aids),
      attemptCount,elapsedMs,contentRevision,rubricRevision:1,reviewStatus,xp });
    lastId = id;
  }
  return restored;
}

export const modelParts = (r: Route) => r.model.split(' ').map(id => senses[id]);
export function modelText(r:Route) {
  const breaks: Record<string,number> = {locate:1,invite:1,delay:1,arrive:3,courtesy:3,negotiate:4};
  return modelParts(r).map(([word],i) => (breaks[r.id] === i ? '、' : '') + word).join('') +
    (['invite','photos','rain'].includes(r.id) ? '？' : '。');
}
export function prompt(r: Route, step: Step, save?:PlayerSaveData) {
  if(step==='reply' && r.world && save && skill(save,r,'change')?.choice===1) return r.world.otherReply;
  if (step === 'change') return r.turns[0];
  if (step === 'reply') return r.turns[1];
  return r.transfer[step === 'return' ? 1 : 0];
}

// Expand only authored spans. No global deletion of particles or endings.
const normalize = (s: string) => katakanaToHiragana(s.normalize('NFKC')
  .replace(/[\s、。,.!?！？「」〜～…・]/gu, ''));
const lexemes = Object.values(senses).sort((a,b) => b[0].length - a[0].length);
const variants = new Map<string, Set<string>>();
function spellings(sentence: string) {
  const cached = variants.get(sentence);
  if (cached) return cached;
  let out = new Set(['']);
  let rest = sentence;
  while (rest) {
    const [word, reading, , aliases = []] = lexemes.find(([form]) => rest.startsWith(form)) ??
      [rest[0],rest[0]];
    const forms = new Set([word, reading, ...aliases].map(normalize));
    const next = new Set<string>();
    for (const head of out) for (const form of forms) next.add(head + form);
    rest = rest.slice(word.length);
    out = next;
  }
  variants.set(sentence, out);
  return out;
}

export function evaluateLine(r: Route, step: Step, input: string, save?:PlayerSaveData) {
  const value = normalize(input);
  const alternatives = step === 'build' ? [modelText(r)] :
    step === 'listen' ? [r.listen[2]] : prompt(r, step, save).slice(2);
  const split = r.world?.branchSplit ?? 2;
  const choice = r.world && step==='change' && alternatives.slice(split).some(a=>spellings(a).has(value)) ? 1 : 0;
  const example = choice === 1 ? alternatives[split] : alternatives[0];
  const match = step === 'build' || step === 'listen'
    ? value === normalize(example) : alternatives.some(a => spellings(a).has(value));
  if (value && match) {
    return { verdict: 'match' as const, example, note:
      step === 'listen' ? 'The key detail is 「' + example + '」.' :
      step === 'build' ? 'The phrases are in order. Listen to the complete sentence, then change the situation.' : value === normalize(example) ? 'The wording fits this situation.' :
        'That works here. Another way to put it is 「' + example + '」.' };
  }
  const miss = (note: string) => ({ verdict: 'miss' as const, note, example });
  if (step === 'listen') return miss('Listen again for the detail that changes the answer. You can also open the transcript.');
  // Run targeted contrasts on kana even when a learner mixes writing systems.
  let kana = value;
  for (const [word,reading] of lexemes) kana = kana.replaceAll(normalize(word), normalize(reading));
  kana = kana.replaceAll('時','じ').replaceAll('会わない','あわない').replaceAll('会おう','あおう');
  if (r.id === 'invite' && step === 'reply' && /あわない$/.test(kana))
    return miss('That works as a question. To make a direct proposal, use the volitional 会おう.');
  if (r.world && step==='reply' && save) {
    const savedBranch = skill(save,r,'change')?.choice===1 ? 1 : 0;
    const opposite = savedBranch===1 ? r.turns[1] : r.world.otherReply;
    const pickedExample = r.turns[0][2 + (savedBranch === 1 ? split : 0)];
    if(opposite.slice(2).some(a=>spellings(a).has(value))) return miss('That reply fits the other choice. Follow the last question about 「'+pickedExample+'」.');
  }
  // Contrast checks must also recognize the *incorrect* conjugations, which
  // intentionally are not aliases in the acceptance list.
  if(r.world) {
    for(const [form,reading] of Object.entries({
      撮:'と',載:'の',分け:'わけ',貸:'か',借:'か',欲:'ほ',返:'かえ',切れ:'きれ',空く:'あく',
      乗り換え:'のりかえ',乗り:'のり',置き:'おき',忘れ:'わすれ',伺:'うかが',人:'にん',枚:'まい',
    })) kana=kana.replaceAll(form,reading);
  }
  if (r.contrast[0].test(kana)) return miss(r.contrast[1]);
  if (step === 'build') return miss('Try the model order for this exercise. ' + r.tip);
  if (r.id === 'arrive' && step === 'change' && /れんらくする/.test(kana))
    return miss('That promises a message. The task asks the other person to send one. Try the て form.');
  if (r.id === 'arrive' && step === 'reply' && /れんらくして/.test(kana))
    return miss('The sender has changed. Finish with する to make your own promise.');
  if (r.id === 'notice' && step === 'change' && /みなみぐち/.test(kana))
    return miss('南口 comes before から. Read the place after から to find the new meeting point.');
  return { verdict: 'uncertain' as const, example, note:
    'I can’t verify this wording offline. It may be valid. Compare the example or try a different phrasing.' };
}

export function progressFor(save: PlayerSaveData, r: Route, now: number) {
  const records = steps.map(step => skill(save,r,step));
  const done = records.filter(s => s?.complete).length;
  const started = records.some(s => !!s);
  const next = steps.find(step => !skill(save,r,step)?.complete);
  const lastPractice = Math.max(...records.map(s => s?.lastSeen ?? 0));
  const due = next === 'return' && !records.at(-1) ? lastPractice + interval : 0;
  const missing = r.requires.filter(id => !save.living?.items[id + '/transfer']?.complete);
  const independent = records.filter(s => s?.lastIndependent).length;
  return { started, done, next, due, ready: due <= now, missing, independent, lastPractice };
}

export function recommend(save: PlayerSaveData, now: number) {
  const paths = routes.map(r => ({ r, ...progressFor(save,r,now) }));
  const available = paths.filter(p => p.next && p.ready && !p.missing.length);
  const resume=paths.find(p=>p.r.id===save.living?.current && p.next && p.ready && p.next!=='return');
  return (available.find(p => p.next === 'return') ?? resume ?? available.find(p => p.started)
    ?? available[0] ?? paths.filter(p => p.due).sort((a,b) => a.due - b.due)[0]
    ?? paths.sort((a,b) => a.independent - b.independent)[0]).r;
}

export interface Submission {
  id: number;
  route: Route;
  step: Step;
  answer: string;
  aids: Aid[];
  studied?: boolean;
  now: number;
  elapsedMs: number;
}

// Help remains associated with the prompt across a reload, without storing the draft.
export function noteAid(save:PlayerSaveData, route:Route, step:Step, aid:Aid, now:number) {
  const record = save.living ?? blank();
  const key = itemKey(route,step);
  const previous = record.pending?.[key];
  const current = previous && now - previous.at < interval ? previous.aids : [];
  const pending = { ...record.pending, [key]: { at:now, aids:[...new Set([...current,aid])] } };
  return { ...save, living:{...record,pending,current:route.id} };
}

// Reading a word beside its answer supports the next retrieval. A preview
// never counts as an attempt or changes the lesson in progress.
export function noteWordViews(save:PlayerSaveData, ids:string[], now:number):PlayerSaveData {
  if (!validTime(now)) return save;
  const record=save.living??blank();
  const valid=ids.filter(id=>wordBank.has(id) && (record.pending?.[id]?.at??0)<now);
  if(!valid.length) return save;
  const pending:NonNullable<LivingRecord['pending']>={};
  for(const [id,entry] of Object.entries(record.pending??{})){
    if (now-entry.at<interval) pending[id]=entry;
  }
  for(const id of valid) pending[id]={at:now,aids:['example']};
  return {...save,living:{...record,pending}};
}

const cleanFocus = (chars:string[])=>[...new Set(chars.filter(ch=>typeof ch==='string' && Object.hasOwn(KANJI_BY_CHAR,ch)))];
export function focusKanji(save:PlayerSaveData,chars:string[]):PlayerSaveData {
  return {...save,living:{...save.living??blank(),focus:cleanFocus(chars)}};
}
export function resumeLesson(save:PlayerSaveData,route:Route):PlayerSaveData {
  return {...save,living:{...save.living??blank(),current:route.id}};
}

type Attempt = Omit<Submission,'route'|'step'>;
export function recordWord(save:PlayerSaveData,wordKey:string,sub:Attempt) {
  const w=wordBank.get(wordKey);
  if(!w || typeof sub.answer!=='string') return save;
  return applyEvidence(save,sub,wordKey,'vocab',wordMatches(w,sub.answer)?'match':'uncertain');
}

export function recordLiving(save: PlayerSaveData, sub: Submission): PlayerSaveData {
  const {route,step,now}=sub;
  if(!routes.includes(route) || !steps.includes(step) || typeof sub.answer!=='string') return save;
  const state=progressFor(save,route,now);
  if(step==='return' && !skill(save,route,step)?.complete && (state.next!==step || !state.ready)) return save;
  const {verdict,example}=evaluateLine(route,step,sub.answer,save);
  const split = route.world?.branchSplit ?? 2;
  const choice=route.world && step==='change' && (verdict==='match'||sub.studied)
    ? example===route.turns[0][2+split] ? 1 : 0 : undefined;
  return applyEvidence(save,sub,itemKey(route,step),step,verdict,choice,route.id,state.lastPractice);
}

// Both activities use one serial, one award per stable ID and the same bounded journal.
function applyEvidence(save:PlayerSaveData,sub:Attempt,itemId:string,step:EvidenceEvent['activity'],
  verdict:ReturnType<typeof evaluateLine>['verdict'],choice?:0|1,current?:string,lastPractice=0):PlayerSaveData {
  const record=save.living??blank();
  const {id,now}=sub;
  const old=record.items[itemId];
  if(id!==record.serial+1 || !validCount(id) || !validTime(now) || !Number.isFinite(sub.elapsedMs) ||
      !Array.isArray(sub.aids) || sub.aids.some(a=>!aidTypes.includes(a)) ||
      (!sub.studied && !sub.answer.trim()) || (old && now<old.lastSeen)) return save;
  const pending = {...record.pending};
  const help = pending[itemId];
  const aids = [...new Set([...sub.aids, ...(help && now-help.at < interval ? help.aids : [])])];
  delete pending[itemId];
  const solved = verdict === 'match' && !sub.studied;
  // Rehearsing the same route just before a delayed retry makes it practice.
  const repeat = old && now - (step === 'return' ? lastPractice : old.lastSeen) < interval;
  const outcome: Outcome = sub.studied ? 'studied' :
    !solved ? (verdict === 'uncertain' ? 'uncertain' : 'failed') :
    aids.length || step === 'build' ? 'assisted' :
    repeat && !old.complete ? 'recovered' : repeat ? 'assisted' : 'independent';
  const xp = solved && !old?.xp
    ? Math.round((outcome === 'independent' ? 12 : 4) * getRankXpMultiplier(save)) : 0;
  const event: EvidenceEvent = {
    id, itemId, activity: step, timestamp: now, outcome, aids,
    attemptCount: (old?.attempts ?? 0) + 1, elapsedMs: Math.max(0,Math.round(sub.elapsedMs)),
    xp, contentRevision, rubricRevision: 1, reviewStatus,
  };
  const item: Skill = {
    ...(choice!==undefined?{choice}:old?.choice!==undefined?{choice:old.choice}:{}),
    attempts: event.attemptCount, lastSeen: now, outcome, xp: (old?.xp ?? 0) + xp,
    lastIndependent: outcome === 'independent' ? now : old?.lastIndependent ?? 0,
    complete: !!old?.complete || solved || !!sub.studied,
  };
  const {dailyStreak,activeDate} = computeNextDailyStreak(save.lastActiveDate,save.dailyStreak,now);
  return { ...save, totalXp: save.totalXp + xp,
    ...(solved ? { dailyStreak, lastActiveDate: activeDate } : {}),
    living: { version: 1, serial: id, ...(current || record.current ? {current:current??record.current}:{}), ...(record.focus?{focus:record.focus}:{}), ...(Object.keys(pending).length ? {pending} : {}), items: { ...record.items, [itemId]: item },
      history: [...record.history,event].slice(-120) } };
}
