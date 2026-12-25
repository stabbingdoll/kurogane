import { ALL_KANJI, KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { ALL_LEXICON_ENTRIES } from '../data/lexiconIndex';
import { allRoutes, senses, type Route } from '../data/livingPlans';
import { usage, type Usage } from '../data/livingWorlds';
import type { PlayerSaveData } from '../types/kanji';
import { kanaToRomaji, katakanaToHiragana } from '../utils/japanese';

export type Word = {
  id:string; word:string; reading:string; meaning:string; domain:string; kanji:string[];
  sourceId?:string; usage?:Usage; aliases?:string[];
};
export const fold=(s:string)=>katakanaToHiragana(s.normalize('NFKC').trim().toLowerCase());
const pair=(word:string,reading:string)=>word+'·'+reading;
export const wordId=(word:string,reading:string)=>pair(word,reading)+'/vocab';
export const wordBank=new Map<string,Word>();
export const kanjiWords=new Map<string,Word[]>();
export const routeKanji=new Map<string,string[]>();
export const kanjiRoutes=new Map<string,Route[]>();
const searchText=new Map<string,string>();
export const indexChars=(text:string)=>[...new Set([...text].filter(ch=>!!KANJI_BY_CHAR[ch]))];

for(const entry of ALL_LEXICON_ENTRIES){
  const {word,reading,meaning,domain}=entry;
  const id=wordId(word,reading);
  wordBank.set(id,{id,word,reading,meaning,domain,sourceId:entry.id,kanji:indexChars(word)});
}
for (const info of Object.values(usage)) {
  const {word,reading,sense}=info;
  const id=wordId(word,reading);
  const base=wordBank.get(id);
  wordBank.set(id,{...base,id,word,reading,kanji:indexChars(word),meaning:sense,domain:base?.domain??'dialogue',
    usage:info,aliases:senses[word]?.[3]});
}
for(const word of wordBank.values()){
  const {id,reading,meaning,domain}=word;
  searchText.set(id,fold([word.word,reading,kanaToRomaji(reading),meaning,domain,word.usage?.frame,word.usage?.register,word.usage?.part,...word.aliases??[]].join(' ')));
  for(const ch of word.kanji){
    const list=kanjiWords.get(ch)??[];
    list.push(word);
    kanjiWords.set(ch,list);
  }
}
for(const list of kanjiWords.values()) list.sort((a,b)=>Number(!!b.usage)-Number(!!a.usage));
for(const r of allRoutes){
  const chars=indexChars([
    ...r.model.split(' ').map(id=>senses[id][0]),r.listen[0],
    ...[...r.turns,...r.transfer,...r.world?[r.world.otherReply]:[]].flatMap(([jp,,...answers])=>[jp,...answers]),
    ...r.world?.focus??[],
  ].join(''));
  routeKanji.set(r.id,chars);
  for (const ch of chars) kanjiRoutes.set(ch,[...kanjiRoutes.get(ch)??[],r]);
}

export const catalog=[...ALL_KANJI].sort((a,b)=>a.stage-b.stage||a.freqRank-b.freqRank);
const glyphText = new Map(catalog.map(k=>[k.char,fold([k.char,...k.allMeanings,...k.on,...k.kun,
  ...[...k.on,...k.kun].map(s=>kanaToRomaji(katakanaToHiragana(s.replaceAll('.',''))))].join(' '))]));
export type Filter='All'|'Seen'|'Unseen'|'Needs work'|'In lessons'|'Selected';
export function searchKanji(save:PlayerSaveData,query:string,stage:number,filter:Filter) {
  const q=fold(query);
  const selected=new Set(save.living?.focus);
  const exact=indexChars(q);
  return catalog.filter(k=>{
    const ch=k.char;
    if (stage && k.stage!==stage) return false;
    const p=save.progress[ch];
    const seen=!!(p?.seenCount || p?.mode2Attempts || p?.mastered);
    if (filter==='Selected' && !selected.has(ch) || filter==='In lessons' && !kanjiRoutes.has(ch) ||
        filter==='Seen' && !seen || filter==='Unseen' && seen ||
        filter==='Needs work' && !(p?.missedMeanings?.length || p?.missedReadings?.length || p?.consecutiveFailures)) return false;
    if (exact.length && [...q].every(c=>exact.includes(c)||/\s/.test(c))) return exact.includes(ch);
    return !q || exact.includes(ch) || glyphText.get(ch)!.includes(q) ||
      kanjiWords.get(ch)?.some(w=>searchText.get(w.id)?.includes(q));
  }).sort((a,b)=>Number(exact.includes(b.char))-Number(exact.includes(a.char)));
}

export function searchWords(text:string, scope?:string[], onlyUsage=false) {
  const q=fold(text);
  const chars=new Set(scope);
  return [...wordBank.values()].filter(w=>(!onlyUsage || !!w.usage) &&
    (!chars.size || w.kanji.some(ch=>chars.has(ch))) && (!q || searchText.get(w.id)?.includes(q)))
    .sort((a,b)=>Number(b.word===text)-Number(a.word===text)||Number(!!b.usage)-Number(!!a.usage));
}

// Round-robin across the chosen kanji. A compound appears only once even if
// multiple constituent characters were picked. Keep distinct readings apart.
export function makeDeck(chars:string[],save:PlayerSaveData,now:number,limit:number,delay:number) {
  const priority=(w:Word)=>{
    const item=save.living?.items[w.id];
    if(!item) return 1;
    if(now-item.lastSeen>=delay) return 0;
    return item.lastIndependent ? 3 : 2;
  };
  // Rotate large selections between sessions, giving due items first priority.
  const last=(w:Word)=>save.living?.items[w.id]?.lastSeen??0;
  const lists=chars.map(ch=>{
    const list=[...kanjiWords.get(ch)??[]].sort((a,b)=>priority(a)-priority(b)||last(a)-last(b));
    return {list,recent:list.reduce((max,w)=>Math.max(max,last(w)),0)};
  }).filter(row=>row.list.length)
    .sort((a,b)=>priority(a.list[0])-priority(b.list[0])||a.recent-b.recent)
    .map(row=>row.list);
  const result=new Map<string,Word>();
  for(let i=0;result.size<limit && lists.some(l=>l.length>i);i++){
    for(const list of lists){
      if(list[i]) result.set(list[i].id,list[i]);
      if(result.size===limit) break;
    }
  }
  return [...result.values()];
}
export function wordMatches(w:Word, answer:string){
  const clean=(s:string)=>fold(s).replace(/[\s。、「」！？!?.,]/gu,'');
  // A homograph alone cannot disambiguate its readings.
  const forms=[w.reading,...w.aliases??[]];
  if (!ambiguous.has(w.word)) forms.push(w.word);
  return !!clean(answer) && forms.some(s=>clean(s)===clean(answer));
}
const seenForms=new Set<string>();
export const ambiguous=new Set<string>();
for (const w of wordBank.values()) {
  if(seenForms.has(w.word)) ambiguous.add(w.word);
  seenForms.add(w.word);
}
