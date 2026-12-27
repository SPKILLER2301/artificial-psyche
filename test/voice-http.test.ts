import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import { readConfig } from '../src/config.ts';
import { createApp } from '../src/server.ts';
import { Store } from '../src/store.ts';

const request = globalThis.fetch;

async function setup(t: TestContext, provider = 'rules', unavailable = false) {
  const config = readConfig({ DECISION_PROVIDER: provider, JEV_API_KEY: 'must-not-send' });
  const store = new Store(':memory:');
  const app = createApp(config, store).listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => { app.close(); store.db.close(); });
  const address = app.address();
  if (!address || typeof address === 'string') throw Error('No port');
  const origin = 'http://127.0.0.1:' + address.port;
  const state = async () => (await request(origin + '/api/state')).json();
  const post = (route: string, data: object) => request(origin + '/api/' + route, {
    method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const prompts: string[] = [];
  const network = t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/api/show')) return Response.json({ details: { family: 'local' } });
    if (url.endsWith('/v1/systemone')) {
      if (unavailable) return new Response('unavailable', { status: 503 });
      return Response.json({ answers: {
        emotion: { type: 'choice', choice: 'surprise' },
        intensity: { type: 'score', score: 4 },
        uncertain: { type: 'noul', noul: 0.1 },
      } });
    }
    prompts.push(JSON.parse(String(init.body)).messages[0].content);
    return Response.json({ message: { content: 'Em nghe đây.' } });
  });
  return { config, store, state, post, prompts, network };
}

test('voice is validated and preserved across normal chat, both comparison prompts and clearing', async t => {
  const { state, post, prompts } = await setup(t);
  const initial = await state();
  assert.equal(initial.voice, 'classic');
  assert.equal(initial.familiarity, 'new');
  assert.equal((await post('voice', { voice: 'tsundere' })).status, 200);
  for (const voice of ['unknown', null, ['classic']]) {
    assert.equal((await post('voice', { voice })).status, 400);
  }
  assert.equal((await state()).voice, 'tsundere');
  assert.equal((await post('remember', { text: 'Mèo tên Bắp' })).status, 200);
  assert.equal((await post('chat', { text: 'Xin chào!' })).status, 200);
  const before = await state();
  assert.equal(before.messages.length, 2);
  const { emotions, personality } = before;
  assert.equal((await post('compare', { text: 'Hôm nay thế nào?', emotions, personality })).status, 200);
  const after = await state();
  assert.deepEqual(after.messages, before.messages);
  assert.deepEqual(after.memories, before.memories);
  assert.equal(prompts.length, 3);
  for (const prompt of prompts) {
    assert.match(prompt, /\banh\b/i);
    assert.match(prompt, /\bem\b/i);
    assert.match(prompt, /Bắp/);
  }
  assert.equal((await post('clear', {})).status, 200);
  assert.equal((await state()).voice, 'tsundere');
  assert.equal((await post('voice', { voice: 'classic' })).status, 200);
  assert.equal((await state()).voice, 'classic');
});

for (const unavailable of [false, true]) {
  test('local System One ' + (unavailable ? 'falls back to rules' : 'uses tev1') + ' without Jev', async t => {
    const { config, store, state, post, network } = await setup(t, 'systemone', unavailable);
    assert.equal(config.decisionModel, 'tev1:0.8b');
    const before = await state();
    const text = 'Mình rất vui!';
    const response = await post('chat', { text });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.messages.length, 2);
    const key = unavailable ? 'joy' : 'surprise';
    assert.ok(result.emotions[key] > before.emotions[key]);
    if (unavailable) assert.match(result.notice, /quy tắc/);
    else assert.equal(result.notice, '');
    const calls = network.mock.calls.map(c => c.arguments);
    for (const [url, init] of calls) {
      assert.match(String(url), /^http:\/\/127\.0\.0\.1:11434\/(api\/(show|chat)|v1\/systemone)$/);
      assert.equal(new Headers(init?.headers).has('Authorization'), false);
    }
    const decisions = calls.filter(([url]) => String(url).endsWith('/v1/systemone'));
    assert.equal(decisions.length, 1);
    assert.equal(JSON.parse(String(decisions[0]![1]?.body)).model, 'tev1:0.8b');
    assert.deepEqual(store.db.prepare('SELECT * FROM usage').all(), []);
  });
}

test('a suggestion is transient until approved and comparisons do not change saved state', async t => {
  const { state, post } = await setup(t);
  const text = 'Anh thích tự tập đàn piano.';
  const result = await (await post('chat',{text})).json();
  assert.equal(result.suggestion,text);
  assert.deepEqual(result.memories,[]);
  const before = await state();
  assert.ok(before.plan.psyche);
  assert.equal(before.suggestion,undefined);
  await post('compare',{text,emotions:before.emotions,personality:before.personality});
  const after = await state();
  assert.deepEqual(after.plan,before.plan);
  assert.deepEqual(after.memories,[]);
  const approved = await (await post('remember',{text:result.suggestion})).json();
  assert.equal(approved.memories[0].text,text);
  assert.equal((await (await post('chat',{text})).json()).suggestion,undefined);
});

test('learning needs explicit consent, validates stale approvals and separates experiences from pins',async t=>{
  const {post,state,store}=await setup(t);
  const text='Anh thích tự tập đàn piano.';
  const a=await (await post('chat',{text})).json();
  assert.equal(a.automatic,false);
  assert.equal(a.experiences.length,0);
  const b=await (await post('chat',{text:'Mèo của anh tên Bắp.'})).json();
  assert.equal((await post('learn',{token:a.token})).status,409);
  const saved=await (await post('learn',{token:b.token,text:'wrong'})).json();
  assert.equal(saved.experiences[0].text,b.suggestion);
  assert.equal((await post('learn',{token:b.token})).status,409);
  assert.equal((await post('automatic',{enabled:1})).status,400);
  await post('automatic',{enabled:true});
  const ambiguous=await (await post('chat',{text:'Mèo của anh tên Ngô.'})).json();
  assert.equal(ambiguous.suggestion,'Mèo của anh tên Ngô.');
  assert.equal(ambiguous.experiences.length,1);
  await post('chat',{text});
  const again=await (await post('chat',{text:text.toLowerCase()})).json();
  assert.equal(again.experiences.length,2);
  assert.equal(again.experiences[0].mentions,2);
  const id=again.experiences[0].id;
  assert.equal((await post('edit',{id,library:true,text:'Anh thích guitar.'})).status,200);
  assert.doesNotMatch(JSON.stringify(store.messages(true)),/piano/);
  assert.match(JSON.stringify(store.messages()),/piano/);
  assert.equal((await post('forget',{id,library:true})).status,200);
  assert.equal((await state()).experiences.length,1);
  await post('clear',{});
  assert.equal((await state()).experiences[0].text,b.suggestion);
});

test('flirt is tab scoped, reversible, and never promoted to a memory',async t=>{
  const {state,post,prompts,store}=await setup(t);
  const text='Em thả thính anh đi :))';
  const optIn = {enabled:true,adult:true};
  assert.equal((await post('flirt',optIn)).status,400);
  await post('voice',{voice:'tsundere'});
  assert.equal((await post('flirt',{enabled:true})).status,400);
  const {consent}=await (await post('flirt',optIn)).json();
  assert.ok(consent);
  assert.ok(!JSON.stringify(await state()).includes(consent));
  await post('chat',{text});
  assert.doesNotMatch(prompts.at(-1)!,/Cả hai đều trưởng thành/);
  const active=await (await post('chat',{text,consent})).json();
  assert.equal(active.plan.character.situation,'Tán tỉnh nhẹ');
  assert.match(prompts.at(-1)!,/Cả hai đều trưởng thành/);
  assert.equal(active.suggestion,undefined);
  assert.equal(store.messages(true).length,2);
  assert.equal(store.messages().length,4);
  const tired=await (await post('chat',{text:'Anh hơi mệt, thả thính anh đi.',consent})).json();
  assert.notEqual(tired.plan.character?.situation,'Tán tỉnh nhẹ');
  const stopped=await post('chat',{text:'dung lai',consent});
  assert.equal(stopped.headers.get('x-flirt-active'),'false');
  const stale=await (await post('chat',{text,consent})).json();
  assert.notEqual(stale.plan.character?.situation,'Tán tỉnh nhẹ');
  const current=await (await post('flirt',optIn)).json();
  await post('clear',{});
  const cleared=await post('chat',{text,consent:current.consent});
  assert.equal(cleared.headers.get('x-flirt-active'),'false');
});

test('stopping revokes consent before even a failed reply, and age cues block reactivation',async t=>{
  const {post,network}=await setup(t);
  await post('voice',{voice:'tsundere'});
  const enable=async()=> (await (await post('flirt',{adult:true,enabled:true})).json()).consent;
  const consent=await enable();
  network.mock.mockImplementationOnce(async()=>new Response('offline',{status:500}));
  assert.equal((await post('chat',{text:'Đừng tán tỉnh nữa.',consent})).status,502);
  const text='Thả thính anh đi';
  assert.equal((await post('chat',{text,consent})).headers.get('x-flirt-active'),'false');
  await post('chat',{text:'Anh mới 17 tuổi.'});
  const reply=await (await post('chat',{text,consent:await enable()})).json();
  assert.notEqual(reply.plan.character?.situation,'Tán tỉnh nhẹ');
});

test('wiki requires confirmation, sends only keywords and leaves personal state intact',async t=>{
  const {post,network,state}=await setup(t,'jev');
  await post('remember',{text:'Mèo tên Bắp'});
  const before=await state();
  assert.equal((await post('wiki',{text:'piano'})).status,400);
  assert.equal(network.mock.callCount(),0);
  network.mock.mockImplementationOnce(async()=>Response.json({query:{pages:[]}}));
  assert.equal((await post('wiki',{text:'piano',confirmed:true})).status,200);
  assert.equal(network.mock.callCount(),1);
  const [url,options]=network.mock.calls[0]!.arguments;
  assert.equal(new URL(String(url)).searchParams.get('gsrsearch'),'piano');
  assert.doesNotMatch(JSON.stringify(options),/Bắp|must-not-send/);
  assert.deepEqual(await state(),before);
});

test('excluded topics still receive a reply without proposing or auto-saving a memory',async t=>{
  const {post,store}=await setup(t);
  await post('automatic',{enabled:true});
  for (const text of ['Anh thích lập trình game.','Anh thích chính trị.','Anh thích NSFW.']) {
    const result=await (await post('chat',{text})).json();
    assert.equal(result.messages.at(-1).role,'assistant');
    assert.equal(result.suggestion,undefined);
  }
  assert.equal(store.experiences().length,0);
});

test('an echoed invitation is corrected locally before being shown or stored',async t=>{
  const {post,network,store}=await setup(t);
  await post('voice',{voice:'tsundere'});
  const {consent}=await (await post('flirt',{enabled:true,adult:true})).json();
  const text='Anh nhớ em quá.';
  network.mock.mockImplementationOnce(async()=>Response.json({details:{}}));
  network.mock.mockImplementationOnce(async()=>Response.json({message:{content:text}}),1);
  network.mock.mockImplementationOnce(async()=>Response.json({message:{content:'Sến thật, anh nói lại lần nữa đi.'}}),2);
  const response=await post('chat',{text,consent});
  assert.equal(response.status,200);
  assert.equal(network.mock.callCount(),3);
  assert.equal(store.messages().at(-1)?.content,'Sến thật, anh nói lại lần nữa đi.');
});

test('dark humor follows the local ceiling, with ordinary support taking precedence',async t=>{
  const {post,config}=await setup(t);
  await post('voice',{voice:'tsundere'});
  const text='Kể anh một dark joke đi.';
  const planned=async (text:string)=>(await (await post('chat',{text})).json()).plan;
  assert.equal((await planned(text)).character?.situation,'Hài đen');
  assert.notEqual((await planned('Anh đang buồn, '+text)).character?.situation,'Hài đen');
  config.policy.maxDarkHumor=0;
  assert.notEqual((await planned(text)).character?.situation,'Hài đen');
});

test('a speaker clarifying his joke keeps tab consent while an explicit stop still revokes it',async t=>{
  const {post}=await setup(t);
  await post('voice',{voice:'tsundere'});
  const {consent}=await (await post('flirt',{enabled:true,adult:true})).json();
  const justKidding=await post('chat',{text:'Thôi anh đùa đấy.',consent});
  assert.equal(justKidding.headers.get('x-flirt-active'),'true');
  assert.equal((await justKidding.json()).plan.dialogue.intent,'correction');
  const stop=await post('chat',{text:'Thôi anh đùa đấy, đừng trêu nữa.',consent});
  assert.equal(stop.headers.get('x-flirt-active'),'false');
});

test('local reply ratings are reversible, neither sent to a model nor applied to a replacement turn',async t=>{
  const {state,post,store}=await setup(t);
  const first=await (await post('chat',{text:'Anh hơi buồn'})).json();
  const key=first.reviews.at(-1).key;
  assert.ok(key);
  for(const rating of ['invented','off_topic','repeated','natural',null]) {
    assert.equal((await post('rate',{key,rating})).status,200);
    const next=await state();
    assert.equal(next.reviews.at(-1).rating,rating);
    assert.equal(next.plan.continuity.mode,'listen');
    assert.deepEqual(next.plan.psyche,first.plan.psyche);
    assert.doesNotMatch(JSON.stringify(store.messages(true)),/reviewKey|rating/);
  }
  assert.equal((await post('rate',{key,rating:'text'})).status,400);
  assert.equal((await post('rate',{key:12,rating:null})).status,400);
  await post('clear',{});
  await post('chat',{text:'Xin chào'});
  assert.equal((await post('rate',{key,rating:'natural'})).status,409);
  assert.equal((await state()).plan.rating,undefined);
});

test('edited copies require consent, stay out of chat, export only approved rows and clear with turns',async t=>{
  const {post,state,store}=await setup(t);
  const chat=await (await post('chat',{text:'Anh hơi buồn'})).json();
  const key=chat.reviews[0].key;
  const sample={key,prompt:'Hơi buồn',chosen:'Mình ngồi đây với bạn.',rejected:'Bạn đang buồn.',revision:null};
  const api=(data:object)=>post('dataset',data);
  const download=async(format:string)=>(await (await api({action:'export',format})).json()).lines.map((s:string)=>JSON.parse(s));
  for(const extra of [{chosen:sample.rejected},{prompt:'mail@example.com'},{rejected:'Mật khẩu của anh'}]) {
    assert.equal((await api({...sample,...extra,action:'save'})).status,400);
  }
  const draft=await (await api({...sample,action:'save'})).json();
  assert.equal(draft.ready,0);
  assert.deepEqual(await download('sft'),[]);
  const approve={...sample,revision:draft.rows[0].revision,action:'approve'};
  assert.equal((await api(approve)).status,409);
  const ok=await (await api({...approve,confirmed:true})).json();
  assert.equal(ok.ready,1);
  assert.equal((await api({...approve,confirmed:true})).status,409);
  const user={role:'user',content:sample.prompt};
  const good={role:'assistant',content:sample.chosen};
  assert.deepEqual(await download('sft'),[{messages:[user,good]}]);
  assert.deepEqual(await download('dpo'),[{prompt:[user],chosen:[good],rejected:[{role:'assistant',content:sample.rejected}]}]);
  assert.deepEqual((await state()).messages,chat.messages);
  assert.ok(!JSON.stringify(store.messages(true)).includes(sample.chosen));
  const second=await (await post('chat',{text:'Chán quá'})).json();
  const newer=await (await api({...sample,key:second.reviews[1].key,action:'approve',confirmed:true})).json();
  assert.equal(newer.rows.length,2);
  assert.equal(newer.ready,1);
  assert.equal((await download('sft')).length,1);
  assert.equal((await api({...newer.rows[0],action:'delete'})).status,200);
  await post('clear',{});
  assert.deepEqual(await download('dpo'),[]);
  assert.equal(store.db.prepare('SELECT * FROM samples').all().length,0);
});
