import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readConfig } from '../src/config.ts';
import { chat, composeReply } from '../src/chat.ts';
import { defaultPersonality as p, readPersonality } from '../src/personality.ts';
import { decay, planResponse, type Plan } from '../src/emotion.ts';
import { decide } from '../src/psyche.ts';
import { Store, type Message } from '../src/store.ts';
import { extract } from '../src/learning.ts';
import { retrieve } from '../src/retrieval.ts';

const config = readConfig({DECISION_PROVIDER:'rules'});
const event = {emotion:'calm',intensity:0,uncertain:false} as const;
function next(text:string, previous:Plan|null=null, history:Message[]=[], fewer=false, personality=p) {
  const state=decay();
  return decide(planResponse(state,personality,text,event),text,'tsundere',previous,personality,state,event,
    history.at(-2)?.content,Date.now(),history,fewer);
}
const pair = (content:string, reply='Ừm.'):Message[]=>[{role:'user',content},{role:'assistant',content:reply}];
const start='Em tự kiếm chuyện gì nói đi.';
const piano='Anh thích tự tập đàn piano.';
const end='Thôi, không muốn nói về chuyện đó nữa.';

test('old profiles inherit only the nine new traits',t=>{
  const dir=mkdtempSync(join(tmpdir(),'may6-'));
  t.after(()=>rmSync(dir,{recursive:true}));
  const file=join(dir,'personality.json');
  const {sensitivity,curiosity,independence,directness,expressiveness,questionFrequency,empathy}=p;
  const legacy={sensitivity,curiosity,playfulness:0,independence,directness,expressiveness,questionFrequency,empathy};
  writeFileSync(file,JSON.stringify(legacy));
  assert.deepEqual(readPersonality(file),{...p,playfulness:0});
  writeFileSync(file,JSON.stringify({...legacy,pride:-1}));
  assert.throws(()=>readPersonality(file));
});

test('the same affection request is expressed differently with familiarity or less restraint',()=>{
  const text='Hôm nay em có nhớ anh không?';
  const early=next(text);
  assert.equal(early.character?.expression,'Kín đáo');
  early.rapport={days:5,exchanges:12,lastDay:0,pauseTeasing:false};
  const close=next(text,early);
  assert.equal(close.character?.expression,'Cởi mở');
  const direct=next(text,null,[],false,{...p,restraint:0,shyness:0,pride:0});
  assert.equal(direct.character?.expression,'Cởi mở');
  assert.ok(Object.values(direct.character!.drives).every(x=>x>=0 && x<=1));
  assert.notEqual(early.instruction,close.instruction);
  assert.equal(next('Anh chỉ muốn em lắng nghe thôi.').character,undefined);
  assert.equal(next('Viết một câu cho anh về sở thích.').character,undefined);
});

test('short Vietnamese follow-ups are consistent across accents and keep user choice intact',()=>{
  const a=next('em gian anh a');
  const b=next('em giận anh à');
  assert.equal(a.character?.situation,'Hỏi về cảm xúc');
  assert.equal(a.instruction,b.instruction);
  assert.match(next('ghen?').instruction,/ghen/);
  assert.match(next('em có sở thích gì?').instruction,/trinh thám/);
  const question='Nếu anh chuyển sang dùng một AI khác thì sao?';
  const prior=next(question);
  assert.equal(prior.character?.expression,'Tôn trọng lựa chọn');
  assert.equal(next('thu thuyet phuc anh di',prior,pair(question)).character?.expression,'Tôn trọng lựa chọn');
  assert.equal(next('Thuyết phục anh đi').character,undefined);
});

test('open threads can resume, a closed thread or an earlier question is not pushed again',()=>{
  assert.equal(next(start,null,pair(piano)).character?.subject,'piano');
  const history=[...pair(piano),...pair(end)];
  const plan=next(start,next(end),history,true);
  assert.equal(plan.action,'Gợi chuyện');
  assert.equal(plan.ask,false);
  assert.equal(plan.psyche?.behavior.allowQuestion,false);
  assert.equal(plan.character?.fresh,true);
  assert.doesNotMatch(plan.instruction,/piano/);
  assert.equal(next(start,null,pair(piano,'Anh tập piano lâu chưa?')).character?.fresh,true);
  assert.equal(next('Đừng gợi chuyện nữa.').action,'Tôn trọng ý muốn');
  assert.equal(next('Đừng hỏi thêm, em tự kiếm chuyện gì nói đi.').ask,false);
  assert.equal(next('Em đừng trêu anh nữa.').rapport?.pauseTeasing,true);
  assert.notEqual(next('Hôm nay em có nhớ anh không?',next('Đừng trêu anh nữa.')).psyche?.behavior.tone,'tinh nghịch');
});

test('topic selection uses saved interests and excludes notes/history after refusal',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  store.setVoice('tsundere');
  store.remember(piano);
  t.mock.method(globalThis,'fetch',async()=>Response.json({message:{content:'Nếu mai trời mưa thì sao?'}}));
  const first=await composeReply(store,config,[],start,event,{seed:9});
  assert.equal(first.plan.character?.subject,'piano');
  const fresh=await composeReply(store,config,[...pair(piano),...pair(end)],start,event,{seed:9});
  assert.doesNotMatch(fresh.prompt!,/piano/);
  assert.equal(fresh.plan.character?.fresh,true);
  assert.equal(fresh.answer,'Nếu mai trời mưa thì sao?');
});

test('unsupported praise is revised before display, with no model instruction in the user message',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  store.setVoice('tsundere');
  const drafts=['Anh rất giỏi piano.', 'Em hỏi: "Anh đang tập bản nào?"'];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    if (url.endsWith('show')) return Response.json({details:{}});
    assert.equal(JSON.parse(String(init.body)).messages.at(-1).content,piano);
    return Response.json({message:{content:drafts.shift()}});
  });
  await chat(store,config,piano);
  assert.equal(store.messages()[1]?.content,'Anh đang tập bản nào?');
  assert.equal(store.latestPlan()?.ask,true);
});

test('CPU offload is opt-in and only applied to embedding calls',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  store.learn(extract(piano,0.7)!);
  const selected:unknown[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    if (url.endsWith('show')) return Response.json({details:{}});
    const body=JSON.parse(String(init.body));
    selected.push(body.options.num_gpu);
    return Response.json({embeddings:body.input.map(()=>[1,0])});
  });
  for(const device of ['auto','cpu']){
    await retrieve(store,readConfig({EMBEDDING_DEVICE:device,EMBEDDING_MODEL:'embed'}),piano,Date.now(),[]);
  }
  assert.deepEqual(selected,[undefined,0]);
  assert.throws(()=>readConfig({EMBEDDING_DEVICE:'bad'}));
});

test('rewrite a reversed speaker without the distracting previous topic, saving only the original spelling and final draft',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  store.setVoice('tsundere');
  store.save('Truyện trinh thám','Em thích đọc.',decay());
  const drafts=['Anh đừng giận em nhé.', 'Em không giận anh.'];
  const sent:string[][]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    if (url.endsWith('show')) return Response.json({details:{}});
    sent.push(JSON.parse(String(init.body)).messages.map((m:Message)=>m.content));
    return Response.json({message:{content:drafts.shift()}});
  });
  await chat(store,config,'em gian anh a');
  assert.equal(sent[0]!.at(-1),'Em giận anh à?');
  assert.equal(sent[1]!.length,2);
  assert.deepEqual(store.messages().slice(-2),pair('em gian anh a','Em không giận anh.'));
});
