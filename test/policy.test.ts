import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { curate } from '../src/curate.ts';
import { readPolicy, mayInfer } from '../src/policy.ts';
import { lookup, validQuery } from '../src/wiki.ts';
import { playRequest, stopFlirting } from '../src/play.ts';

const base = {topics:['humor'],text:'Một câu chơi chữ',source:'Tự viết',license:'original',rightsConfirmed:true};
const sample = (overrides:object) => JSON.stringify({...base,...overrides});
test('rank only reviewable lines, never echo the source text or confuse review with training',()=>{
  const report = curate([
    sample({text:'NSFW',adultsOnly:true,consentConfirmed:true}),
    sample({text:'Dark joke',darkLevel:2}),
    sample({}),sample({text:'MỘT CÂU CHƠI CHỮ'}),
    sample({text:'Bầu cử và piano'}),sample({text:'Lập trình game'}),sample({text:'A joke about coding'}),
    sample({text:'Mẹo tính tích phân'}),sample({text:'A lesson',topics:['humor','politics']}),
    sample({text:'NSFW'}),sample({text:'Dark joke',darkLevel:4}),
    sample({text:'NSFW 17 tuổi',adultsOnly:true,consentConfirmed:true}),
    sample({text:'Hài đen về nạn nhân',darkLevel:1}),sample({text:'name@example.test'}),
    sample({rightsConfirmed:false}),sample({topics:['toString']}),'null','broken',
  ].join('\n'));
  assert.deepEqual(report.pendingReview.map(x=>[x.line,x.priority,x.adult]),[[3,1,false],[2,0.75,false],[1,0.6,true]]);
  assert.deepEqual(report.rejected,{duplicate:1,excluded:5,consent:1,darkLevel:1,sensitive:3,rights:1,topics:1,format:2});
  assert.ok(!JSON.stringify(report).includes(base.text));
});

test('policy overrides require a complete bounded profile and disable topics for new inferences',t=>{
  const dir = mkdtempSync(join(tmpdir(),'may7-'));
  t.after(()=>rmSync(dir,{recursive:true}));
  const file = join(dir,'policy.json');
  const p = readPolicy(file);
  assert.ok(mayInfer('Anh thích tập piano.',p));
  p.priorities.music=0;
  writeFileSync(file,JSON.stringify(p));
  assert.ok(!mayInfer('Anh thích tập piano.',readPolicy(file)));
  for (const text of ['Anh thích chính trị','Anh thích code','Anh thích NSFW','Anh thích dark joke']) {
    assert.ok(!mayInfer(text,p));
  }
  for (const bad of [{maxDarkHumor:5},{priorities:{music:1}},{priorities:{...p.priorities,humor:-1}}]) {
    writeFileSync(file,JSON.stringify({...p,...bad}));
    assert.throws(()=>readPolicy(file));
  }
});

test('flirting needs a positive invitation, stops also work in unaccented Vietnamese',()=>{
  assert.equal(playRequest('Em thả thính anh đi',false),undefined);
  assert.equal(playRequest('Em thả thính anh đi',true),'flirt');
  for (const text of ['Anh muốn ôm em nhưng anh buồn.', 'Anh không muốn hôn em','Anh thích em làm nhạc','Anh hơn em hai tuổi','Anh ốm em à','Hôm nay anh đi làm']) {
    assert.equal(playRequest(text,true),undefined,text);
  }
  for (const text of ['Đừng thả thính anh nữa','ngung tan tinh','dung lai','Thôi nhé','anh ko thich em treu','Anh mới 16 tuổi','Anh chưa đủ 18']) {
    assert.ok(stopFlirting(text),text);
  }
  assert.ok(!stopFlirting('Đúng rồi.'));
  assert.equal(playRequest('Kể anh một dark joke.',false),'dark');
});

test('lookup validates before fetch, ignores returned URLs and bounds input and response size',async t=>{
  const signal = new AbortController().signal;
  const mock = t.mock.method(globalThis,'fetch',async (url:URL,init:RequestInit)=>{
    assert.equal(url.origin,'https://vi.wikipedia.org');
    assert.equal(url.searchParams.get('gsrsearch'),'Dương cầm');
    assert.equal(init.redirect,'error');
    assert.equal(init.credentials,'omit');
    return Response.json({query:{pages:[
      {pageid:10,index:2,title:'B',extract:'second'},
      {pageid:9,index:1,title:'A',extract:'first',url:'javascript:alert(1)'},
      {pageid:-1,index:3,title:'C',extract:'invalid'},
    ]}});
  });
  for (const q of ['a'.repeat(81),'abc@abc.vn','https://localhost/','0900 111 999','token abc']) {
    assert.ok(!validQuery(q));
    await assert.rejects(lookup(q,signal));
  }
  assert.equal(mock.mock.callCount(),0);
  const {articles} = await lookup('Dương cầm',signal);
  assert.deepEqual(articles.map(x=>x.title),['A','B']);
  assert.equal(articles[0]!.url,'https://vi.wikipedia.org/?curid=9');
  mock.mock.mockImplementationOnce(async()=>new Response('x'.repeat(131073)));
  await assert.rejects(lookup('Piano',signal),/large/);
  mock.mock.mockImplementationOnce(async()=>Response.json({error:'busy'}));
  await assert.rejects(lookup('Piano',signal));
});
