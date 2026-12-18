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
