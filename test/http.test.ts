import { once } from 'node:events';
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.ts';
import { createApp } from '../src/server.ts';
import { readConfig } from '../src/config.ts';

const request = globalThis.fetch;
async function setup(t: TestContext, provider = 'ollama') {
  const store = new Store(':memory:');
  const config = readConfig({ DECISION_PROVIDER:provider, JEV_API_KEY:'secret', JEV_DAILY_LIMIT:'1' });
  const app = createApp(config,store).listen(0,'127.0.0.1');
  await once(app, 'listening');
  t.after(() => {
    app.close();
    store.db.close();
  });
  const address = app.address();
  if (!address || typeof address === 'string') throw Error('No port');
  const url = 'http://127.0.0.1:' + address.port;
  const post = (path: string, data: object, origin = url) => request(url+'/api/'+path, {
    method:'POST', body:JSON.stringify(data), headers:{'Content-Type':'application/json', origin},
  });
  return { url, post, store };
}

const show = () => Response.json({details:{ family:'qwen3' }});
const answer = () => Response.json({message:{content:'Tin vui quá!'}});

test('only accept local JSON requests and serve known public assets', async t => {
  const {url,post} = await setup(t);
  assert.equal((await request(url+'/')).status,200);
  assert.equal((await request(url+'/.env')).status,404);
  assert.equal((await request(url+'/data/psyche.sqlite')).status,404);
  assert.equal((await request(url+'/api/chat',{method:'POST',body:'{}'})).status,400);
  assert.equal((await post('chat',{text:'hi'},'https://other.example')).status,403);
  assert.equal((await post('chat',{text:'x'.repeat(1501)})).status,400);
  assert.equal((await post('remember',{text:'  '})).status,400);
  assert.equal((await post('forget',{id:'1'})).status,400);
  assert.equal((await post('remember',{text:'Mèo tên Bắp'})).status,200);
  assert.equal((await post('remember',{text:'Mèo tên Bắp'})).status,409);
  const state = await (await post('forget',{id:1})).json();
  assert.deepEqual(state.memories,[]);
  assert.equal(JSON.stringify(state).includes('secret'),false);
});

test('a failed reply commits neither messages nor emotion, invalid decisions fall back locally', async t => {
  const {post,store} = await setup(t);
  let fail = true;
  let lastSystem = '';
  t.mock.method(globalThis,'fetch',async (url: string, init: RequestInit) => {
    if (url.endsWith('/show')) return show();
    const data = JSON.parse(String(init.body));
    if (data.format) return Response.json({message:{content:'bad JSON'}});
    lastSystem = data.messages[0].content;
    if (fail) return new Response('ignored',{status:500});
    return answer();
  });
  const base = store.emotions();
  await post('remember',{text:'Mèo tên Bắp'});
  const text = 'Mình rất vui';
  assert.equal((await post('chat',{text})).status,502);
  assert.deepEqual(store.emotions(),base);
  assert.deepEqual(store.messages(),[]);
  fail = false;
  const state = await (await post('chat',{text})).json();
  assert.match(state.notice,/quy tắc/);
  assert.match(lastSystem,/Bắp/);
  assert.match(lastSystem,/Chia vui/);
  assert.ok(state.emotions.joy > base.joy);
  assert.equal(state.messages.length,2);
  const cleared = await (await post('clear',{})).json();
  assert.equal(cleared.memories.length,1);
  assert.deepEqual(cleared.emotions,base);
});

test('Jev requires a fresh client, respects daily cap even after clearing, excludes saved data', async t => {
  const {post} = await setup(t,'jev');
  const bodies: string[] = [];
  t.mock.method(globalThis,'fetch',async (url: string, init: RequestInit) => {
    if (url.endsWith('/show')) return show();
    if (url.startsWith('https://')) {
      bodies.push(String(init.body));
      return new Response('quota',{status:429});
    }
    return answer();
  });
  await post('remember',{text:'private'});
  assert.equal((await post('chat',{text:'hi',provider:'rules'})).status,409);
  assert.equal(bodies.length,0);
  await post('chat',{text:'hi',provider:'jev'});
  await post('clear',{});
  const state = await (await post('chat',{text:'again',provider:'jev'})).json();
  assert.match(state.notice,/UTC/);
  assert.equal(bodies.length,1);
  assert.doesNotMatch(bodies[0]!,/secret|private/);
});

test('deny remote Ollama aliases before sending chat content', async t => {
  const {post} = await setup(t);
  const mock = t.mock.method(globalThis,'fetch',async () => Response.json({remote_host:'https://cloud.example'}));
  assert.equal((await post('chat',{text:'private'})).status,502);
  assert.equal(mock.mock.callCount(),1);
  assert.doesNotMatch(String(mock.mock.calls[0]!.arguments[1]?.body),/private/);
});

test('a clear cannot interleave with generation', async t => {
  const {post} = await setup(t,'rules');
  const ready = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  t.mock.method(globalThis,'fetch',async (url: string) => {
    if (url.endsWith('/show')) return show();
    ready.resolve();
    await resume.promise;
    return answer();
  });
  const inFlight = post('chat',{text:'Tin vui'});
  await ready.promise;
  try {
    assert.equal((await post('clear',{})).status,409);
  } finally {
    resume.resolve();
  }
  assert.equal((await inFlight).status,200);
});
