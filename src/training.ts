import {createHash} from 'node:crypto';
import type {Entry} from './studio.ts';

type Split='train'|'validation'|'test';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const words=(s:string)=>s.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu)??[];
function clean(s:string) {
  return words(s).join(' ')||s.trim();
}
function grams(s:string) {
  const w=words(s);
  if(w.length<3) return new Set([clean(s)]);
  return new Set(w.slice(2).map((_,i)=>w.slice(i,i+3).join(' ')));
}
function similar(a:Set<string>,b:Set<string>) {
  if(Math.min(a.size,b.size)<0.8*Math.max(a.size,b.size)) return false;
  let common=0;
  for(const g of a) if(b.has(g)) common++;
  return common/(a.size+b.size-common)>=0.8;
}

// Use user text only so rewritten answers cannot separate equivalent prompts.
export function training(rows:Entry[]) {
  const parent=rows.map((_,i)=>i);
  function root(i:number) {
    while(parent[i]!==i) {
      parent[i]=parent[parent[i]!]!;
      i=parent[i]!;
    }
    return i;
  }
  const openings=new Map<string,number>(), index=new Map<string,number[]>();
  const sets:Set<string>[]=[];
  const warnings:{ids:string[],reason:string}[]=[];
  const bias=new Map<string,[number,number]>();
  let pairs=0,short=0,replies=0,questions=0;
  const keys=rows.map((r,i)=>{
    const users=r.messages.filter(m=>m.role==='user').map(m=>clean(m.content));
    const key=users[0]!;
    const prev=openings.get(key);
    if(prev!==undefined) parent[i]=root(prev);
    else openings.set(key,i);
    const set=grams(users.join(' '));
    sets.push(set);
    const seen=new Set<number>();
    for(const g of set) {
      const hits=index.get(g)??[];
      for(const j of hits) {
        if(seen.has(j)||root(i)===root(j)) continue;
        seen.add(j);
        if(similar(set,sets[j]!)) {
          parent[root(i)]=root(j);
          warnings.push({ids:[r.id,rows[j]!.id],reason:'Tin người dùng gần trùng'});
        }
      }
      hits.push(i);
      index.set(g,hits);
    }
    if(prev!==undefined) warnings.push({ids:[r.id,rows[prev]!.id],reason:'Cùng lời mở đầu'});
    if(r.messages[1]!.content.includes('?')) questions++;
    for(const m of r.messages) if(m.role==='assistant') {
      replies++;
      if(words(m.content).length<8) short++;
    }
    if(r.rejected) {
      pairs++;
      const chosen=r.messages.at(-1)!.content;
      if(similar(grams(chosen),grams(r.rejected)))
        warnings.push({ids:[r.id],reason:'Hai phương án DPO gần giống nhau'});
      for(const side of [0,1] as const) {
        const w=words(side?r.rejected:chosen);
        for(const term of new Set([...w,...w.slice(1).map((s,k)=>w[k]+' '+s)])) {
          const counts=bias.get(term)??[0,0];
          counts[side]++;
          bias.set(term,counts);
        }
      }
    }
    return key;
  });
  const groups=new Map<number,{key:string,test:boolean}>();
  rows.forEach((r,i)=>{
    const id=root(i),key=keys[i]!;
    const group=groups.get(id)??{key,test:false};
    if(key<group.key) group.key=key;
    if(r.split==='test') group.test=true;
    groups.set(id,group);
  });
  const counts={train:0,validation:0,test:0};
  const dpo={...counts};
  const splits=rows.map((r,i):Split=>{
    const group=groups.get(root(i))!;
    const bucket=parseInt(hash('may-v1:'+group.key).slice(0,8),16)%100;
    const split=group.test||bucket<5?'test':bucket<10?'validation':'train';
    counts[split]++;
    if(r.rejected) dpo[split]++;
    return split;
  });
  const terms=[...bias].map(([term,[chosen,rejected]])=>({term,chosen,rejected,gap:Math.abs(chosen-rejected)}))
    .filter(t=>t.gap>=3).sort((a,b)=>b.gap-a.gap).slice(0,12);
  const snapshot=hash(JSON.stringify(rows.map((r,i)=>[r.id,r.revision,splits[i]])));
  return {splits,report:{snapshot,counts,dpo,terms,pairs,questions,short,replies,warnings}};
}
