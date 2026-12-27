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

function assertPlan(plan: unknown) {
  assert.ok(plan && typeof plan === 'object');
  for (const key of ['action', 'primary', 'intensity', 'ask', 'mood', 'impulses']) {
    assert.ok(Object.hasOwn(plan, key), 'Missing plan.' + key);
  }
}

test('comparison reuses seed, notes and history without touching the conversation or Jev budget', async t => {
  const {url,post,store} = await setup(t,'jev');
  const now = Date.now();
  t.mock.method(Date,'now',() => now);
  store.remember('Mèo tên Bắp');
  store.save('Xin chào!', 'Chào bạn!', store.emotions());
  const snapshot = async () => (await request(url + '/api/state')).json();
  const before = await snapshot();
  const calls: {messages:{role:string; content:string}[]; options:{seed:number}; model:string}[] = [];
  const network = t.mock.method(globalThis,'fetch',async (endpoint: string, init: RequestInit) => {
    if (endpoint.endsWith('/show')) return show();
    calls.push(JSON.parse(String(init.body)));
    return Response.json({message:{content:'Câu trả lời ' + calls.length}});
  });
  const text = 'Hôm nay mình muốn kể một chuyện.';
  const emotions = {...before.emotions, joy: 1, calm: 0};
  const result = await post('compare',{text, emotions, personality:before.personality});
  assert.equal(result.status,200);
  const data = await result.json();
  assert.deepEqual([data.baseline,data.variant].sort(),['Câu trả lời 1','Câu trả lời 2']);
  assertPlan(data.plan);
  for (const call of network.mock.calls) {
    assert.match(String(call.arguments[0]),/^http:\/\/127\.0\.0\.1:11434\/api\/(show|chat)$/);
  }
  assert.equal(calls.length,2);
  const a = calls[0]!, b = calls[1]!;
  assert.equal(a.model,b.model);
  assert.ok(Number.isInteger(a.options.seed));
  assert.equal(a.options.seed,b.options.seed);
  assert.deepEqual(a.messages.slice(1), [...before.messages,{role:'user',content:text}]);
  assert.deepEqual(a.messages.slice(1),b.messages.slice(1));
  assert.notEqual(a.messages[0]!.content,b.messages[0]!.content);
  for (const call of calls) assert.match(call.messages[0]!.content,/Mèo tên Bắp/);
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(store.db.prepare('SELECT * FROM usage').all(),[]);
});

test('comparison validates every emotion and trait before calling any model', async t => {
  const {url,post} = await setup(t);
  const mock = t.mock.method(globalThis,'fetch',async () => answer());
  const {emotions, personality} = await (await request(url + '/api/state')).json();
  const valid = {text:'xin chào', emotions, personality};
  for (const key of ['emotions','personality'] as const) {
    const field = Object.keys(valid[key])[0]!;
    for (const value of [undefined, null, '0.4', -0.1, 1.01, [], Infinity]) {
      const bad = {...valid,[key]:{...valid[key],[field]:value}};
      assert.equal((await post('compare',bad)).status,400);
    }
    assert.equal((await post('compare',{...valid,[key]:{...valid[key],extra:0.3}})).status,400);
  }
  for (const text of ['  ','x'.repeat(1501)]) {
    assert.equal((await post('compare',{...valid,text})).status,400);
  }
  assert.equal(mock.mock.callCount(),0);
});

function ollamaStream(done: boolean) {
  const rows = [
    {message:{role:'assistant',content:'Chào '},done:false},
    {message:{role:'assistant',content:'bạn!'},done:false},
  ];
  if (done) rows.push({message:{role:'assistant',content:''},done:true});
  const bytes = Buffer.from(rows.map(row => JSON.stringify(row)).join('\n') + '\n');
  // Split a Vietnamese code point inside JSON and coalesce later lines.
  const offset = bytes.indexOf('à') + 1;
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.subarray(0,offset));
      controller.enqueue(bytes.subarray(offset));
      controller.close();
    },
  }),{headers:{'Content-Type':'application/x-ndjson'}});
}

async function readEvents(response: Response) {
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type') ?? '',/^application\/x-ndjson/);
  return (await response.text()).trim().split('\n').map(line => JSON.parse(line));
}

test('fragmented UTF-8 stream emits deltas then a saved plan, and clearing resets it', async t => {
  const {url,post,store} = await setup(t,'rules');
  const before = await (await request(url + '/api/state')).json();
  assert.equal(before.plan,null);
  t.mock.method(globalThis,'fetch',async (endpoint: string, init: RequestInit) => {
    if (endpoint.endsWith('/show')) return show();
    if (!JSON.parse(String(init.body)).stream) return answer();
    assert.equal(JSON.parse(String(init.body)).stream,true);
    return ollamaStream(true);
  });
  const events = await readEvents(await post('chat',{text:'Mình rất vui!',stream:true}));
  assert.ok(events.length >= 2);
  const {state} = events.pop();
  assert.equal(events.map(e => e.delta).join(''),'Chào bạn!');
  assertPlan(state.plan);
  assert.equal(state.messages[1].content,'Chào bạn!');
  assert.deepEqual(store.messages(),state.messages);
  assert.ok(state.emotions.joy > before.emotions.joy);
  const reloaded = await (await request(url + '/api/state')).json();
  assert.deepEqual(reloaded.plan,state.plan);
  assert.equal((await (await post('clear',{})).json()).plan,null);
  const normal = await (await post('chat',{text:'Bạn có vui không?'})).json();
  assertPlan(normal.plan);
});

test('a stream ending before done reports an error and never saves partial output', async t => {
  const {url,post} = await setup(t,'rules');
  const before = await (await request(url + '/api/state')).json();
  t.mock.method(globalThis,'fetch',async (endpoint: string) =>
    endpoint.endsWith('/show') ? show() : ollamaStream(false));
  const events = await readEvents(await post('chat',{text:'Hôm nay mình vui!',stream:true}));
  assert.ok(events.some(e => e.delta));
  assert.equal(typeof events.at(-1).error,'string');
  assert.ok(events.every(e => !e.state));
  assert.deepEqual(await (await request(url + '/api/state')).json(),before);
});

test('a declined trailing service question stays out of streaming and saved messages', async t => {
  const {post,store} = await setup(t,'rules');
  const reply = 'Mèo của bạn tên Bắp.';
  const offer = ' Bạn có muốn kể thêm về Bắp không?';
  let content = reply + offer;
  t.mock.method(globalThis,'fetch',async (endpoint: string, init: RequestInit) => {
    if (endpoint.endsWith('/show')) return show();
    if (!JSON.parse(String(init.body)).stream) return Response.json({message:{content}});
    const lines = [...content].map(c => JSON.stringify({message:{content:c}, done:false}));
    return new Response([...lines, '{"done":true}'].join('\n'));
  });
  const text = 'Đừng hỏi thêm nhé. Mèo của mình tên gì?';
  const events = await readEvents(await post('chat', {text,stream:true}));
  const { state } = events.pop();
  assert.equal(events.map(e => e.delta).join(''), reply);
  assert.equal(state.messages.at(-1).content,reply);
  assert.equal(store.messages().at(-1)!.content, reply);
  const chat = async (prompt:string) => (await (await post('chat',{text:prompt})).json()).messages.at(-1).content;
  assert.equal(await chat(text), reply);
  assert.equal(await chat('Hãy hỏi thêm nhé'), reply + offer);
  assert.equal(await chat('Viết một đoạn hội thoại.'), reply + offer);
  for (content of [offer.trim(), reply + offer + ' Mình nghe đây.', reply + ' Bạn có muốn cũng được.', 'Bạn vừa nói “Bạn có muốn thử không?”']) {
    const result = await readEvents(await post('chat', {text,stream:true}));
    assert.equal(result.at(-1).state.messages.at(-1).content,content);
    assert.equal(result.map(e => e.delta).join(''), content);
  }
});

test('cancelling a stream interrupts Ollama, preserves the draft state and releases the lock', async t => {
  const {post,store} = await setup(t,'rules');
  store.setVoice('tsundere');
  store.remember('Anh thích nhạc');
  const started = Promise.withResolvers<void>();
  let blocked = true;
  t.mock.method(globalThis,'fetch',async (url: string, init:RequestInit) => {
    if (url.endsWith('/show')) return show();
    if (!blocked) return answer();
    started.resolve();
    return new Promise<Response>((_,reject) => {
      init.signal!.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});
    });
  });
  const request = post('chat',{text:'Anh có tin vui',turnId:'this-tab',stream:true});
  await started.promise;
  assert.equal((await post('cancel',{turnId:'stale-id'})).status,409);
  assert.equal((await post('clear',{})).status,409);
  assert.equal((await post('cancel',{turnId:'this-tab'})).status,200);
  const events = await readEvents(await request);
  assert.match(events.at(-1).error,/Đã dừng/);
  assert.equal(store.messages().length,0);
  assert.equal(store.latestPlan(),null);
  assert.equal(store.memories().length,1);
  assert.equal((await post('cancel',{turnId:'this-tab'})).status,409);
  blocked = false;
  assert.equal((await post('chat',{text:'Anh có tin vui',turnId:'next'})).status,200);
  assert.equal(store.messages().length,2);
});

test('stopping during local appraisal skips fallback and never starts writing a reply', async t => {
  const {post,store} = await setup(t,'systemone');
  const started = Promise.withResolvers<void>();
  const endpoints: string[] = [];
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit) => {
    endpoints.push(url);
    if (url.endsWith('/show')) return show();
    if (!url.endsWith('/v1/systemone')) return answer();
    started.resolve();
    return new Promise<Response>((_,reject) =>
      init.signal!.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}));
  });
  const pending = post('chat',{text:'Xin chào',turnId:'appraisal',stream:true});
  await started.promise;
  const rejected = await post('cancel',{turnId:'appraisal'},'https://other.example');
  assert.equal(rejected.status,403);
  assert.equal((await post('cancel',{turnId:'appraisal'})).status,200);
  const events = await readEvents(await pending);
  assert.match(events.at(-1).error,/Đã dừng/);
  assert.equal(store.latestPlan(),null);
  assert.equal(store.messages().length,0);
  assert.ok(!endpoints.some(url=>url.endsWith('/api/chat')));
});

test('avatar assets are local JS modules, with no public access to packages or build scripts',async t=>{
  const {url}=await setup(t);
  for (const path of ['/avatar.js','/visi.js']) {
    const asset=await request(url+path);
    assert.equal(asset.status,200);
    assert.match(asset.headers.get('content-type')!,/^text\/javascript/);
    assert.match(asset.headers.get('content-security-policy')!,/default-src 'self'/);
    const source=await asset.text();
    if(path==='/visi.js') assert.match(source,/MIT License[\s\S]+joshkim456/);
  }
  assert.equal((await request(url+'/scripts/build-visi.mjs')).status,404);
  assert.equal((await request(url+'/node_modules/visi-react/dist/core/state.js')).status,404);
});

test('health checks only the local chat model and supports retry without touching chat',async t=>{
  const {url,store}=await setup(t);
  let calls=0;
  t.mock.method(globalThis,'fetch',async(endpoint:string,init:RequestInit)=>{
    assert.equal(endpoint,'http://127.0.0.1:11434/api/show');
    assert.deepEqual(Object.keys(JSON.parse(String(init.body))),['model']);
    if(++calls===1) throw Error('offline');
    return show();
  });
  const probe=async()=> (await request(url+'/api/health')).json();
  const offline=await probe();
  assert.equal(offline.ok,false);
  assert.match(offline.message,/Ollama/);
  assert.deepEqual(await probe(),{ok:true,message:''});
  assert.equal(calls,2);
  assert.equal((await request(url+'/api/health',{headers:{origin:'https://other.example'}})).status,403);
  assert.deepEqual(store.messages(),[]);
});
