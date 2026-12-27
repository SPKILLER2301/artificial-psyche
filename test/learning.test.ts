import { dataset } from '../src/dataset.ts';
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync, backup } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readConfig } from '../src/config.ts';
import { Store } from '../src/store.ts';
import { adapt, candidate, extract, preferences, selfFrom, rank, strength } from '../src/learning.ts';
import { classify, retrieve } from '../src/retrieval.ts';
import { chat, composeReply } from '../src/chat.ts';
import { decay, planResponse } from '../src/emotion.ts';
import { defaultPersonality as p } from '../src/personality.ts';

const config = readConfig({DECISION_PROVIDER:'rules',EMBEDDING_MODEL:'local-vector'});
const piano = 'Anh thích tự tập đàn piano.';
const pet = 'Mèo của anh tên Bắp.';
const project = 'Anh vừa hoàn thành dự án.';
const less = 'Em hỏi nhiều quá đấy.';
const now = Date.now();
function setup(t: TestContext) {
  const store = new Store(':memory:');
  t.after(()=>store.db.close());
  return store;
}

test('extracts only verbatim statements and keeps feelings and assistant promises subject to approval',()=>{
  assert.equal(extract(piano,0.5)?.kind,'semantic');
  assert.equal(extract(project,0.5)?.kind,'episodic');
  assert.equal(extract(less,0.5)?.kind,'relationship');
  const feeling = extract('Anh rất vui khi được khen.',0.8);
  assert.equal(feeling?.kind,'emotional');
  assert.equal(feeling?.auto,false);
  const promise = selfFrom('Em hứa sẽ nhắc anh tập đàn.',0.4);
  assert.equal(promise?.kind,'self');
  assert.equal(promise?.source,'assistant');
  assert.equal(promise?.auto,false);
  assert.equal(selfFrom('Anh hứa sẽ cố gắng',0.3),undefined);
  for (const text of ['Anh thích gì?', 'Anh thích piano. Đừng lưu.', 'Anh thích mã PIN của mình', 'Mèo của anh tên Bắp 123',
    'Viết câu Anh thích piano', 'Anh không thích piano', 'Nếu anh thích piano', 'Địa chỉ email của anh là a@b']) {
    assert.equal(extract(text,0.5),undefined,text);
  }
  assert.equal(extract('Anh thích nghe nhạc cổ điển.',0.3)?.auto,false);
  assert.throws(()=>readConfig({EMBEDDING_MODEL:'foo:cloud'}));
  assert.throws(()=>readConfig({MEMORY_EXTRACTOR:'cloud'}));
});

test('migration from schema 2, backup, clear and restart retain independent long-term entries',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'may-v5-'));
  t.after(()=>rmSync(dir,{recursive:true}));
  const file=join(dir,'old.sqlite');
  const old=new DatabaseSync(file);
  old.exec(`CREATE TABLE turns(id INTEGER PRIMARY KEY,created INTEGER NOT NULL,prompt TEXT NOT NULL,
    reply TEXT NOT NULL,emotions TEXT NOT NULL,plan TEXT) STRICT;
    CREATE TABLE memories(id INTEGER PRIMARY KEY AUTOINCREMENT,text TEXT UNIQUE NOT NULL) STRICT;
    INSERT INTO turns VALUES(1,123,'hi','hello','{}',NULL);
    INSERT INTO memories(text) VALUES('Ghim từ trước');
    PRAGMA user_version=2;`);
  old.close();
  const store=new Store(file);
  assert.equal(store.messages()[1]!.content,'hello');
  assert.equal(store.automatic(),false);
  store.setAutomatic(true);
  store.learn(extract(pet,0.5)!);
  const copy=join(dir,'backup.sqlite');
  await backup(store.db,copy);
  store.db.close();
  const recovered=new Store(copy);
  recovered.clear();
  assert.equal(recovered.automatic(),true);
  assert.equal(recovered.experiences()[0]?.text,pet);
  assert.equal(recovered.memories()[0]?.text,'Ghim từ trước');
  assert.equal(recovered.db.prepare('PRAGMA user_version').get()!.user_version,3);
  recovered.db.close();
});

test('frequency, strength and time affect relevance, dormant items stay editable and leave model context',t=>{
  const store=setup(t);
  const first=extract(piano,0.25)!;
  const past=now-500*86400000;
  store.save(piano,'Ừ',decay(),past,planResponse(decay(),p,piano),first);
  assert.equal(store.messages().length,2);
  assert.equal(store.messages(true).length,0);
  const m=store.experiences()[0]!;
  assert.ok(strength(m,now)<0.15);
  assert.deepEqual(rank([m],piano,now,new Map([[m.id,1]])),[]);
  store.learn(first,now);
  assert.equal(store.experiences()[0]!.mentions,2);
  assert.equal(rank(store.experiences(),'Anh chơi nhạc cụ gì?',now)[0]?.text,piano);
  store.learn(extract(project,0.6)!,now);
  store.learn(extract(pet,0.5)!,now);
  assert.equal(rank(store.experiences(),'Cuối cùng cũng xong rồi.',now)[0]?.text,project);
  assert.equal(rank(store.experiences(),'Thú cưng nhà anh',now)[0]?.text,pet);
  assert.deepEqual(rank(store.experiences(),'Hôm nay trời mưa.',now),[]);
});

test('feedback changes the real prompt, most recent preference wins, deletion restores baseline',async t=>{
  const store=setup(t);
  t.mock.method(globalThis,'fetch',async()=>Response.json({message:{content:'Ừ.'}}));
  const compose=()=>composeReply(store,config,[],'Kỳ lạ ghê.',{emotion:'curiosity',intensity:4,uncertain:false},{seed:123},now);
  const before=await compose();
  store.learn(extract(less,0.2)!,now-1);
  const adjusted=await compose();
  assert.equal(adjusted.plan.ask,false);
  assert.match(adjusted.prompt!,/ít câu hỏi/);
  assert.notEqual(adjusted.prompt,before.prompt);
  store.learn(extract('Em cứ hỏi thêm nhé.',0.3)!,now);
  assert.ok(adapt(p,preferences(store.experiences(),now)).questionFrequency>p.questionFrequency);
  for (const m of store.experiences()) store.change(m.id,true);
  assert.deepEqual(adapt(p,preferences(store.experiences(),now)),p);
  assert.equal((await compose()).prompt,before.prompt);
});

test('vectors use the local endpoint, support non-overlapping queries and rebuild on model revision and edit',async t=>{
  const store=setup(t);
  store.learn(extract(pet,0.2)!);
  const id=store.experiences()[0]!.id;
  const sizes:number[]=[];
  let revision='a';
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    assert.match(url,/^http:\/\/127\.0\.0\.1:11434\/api\/(show|embed)$/);
    if (url.endsWith('show')) return Response.json({details:{},modified_at:revision});
    const data=JSON.parse(String(init.body));
    sizes.push(data.input.length);
    return Response.json({embeddings:data.input.map(()=>[3,4])});
  });
  const find=(cache=true)=>retrieve(store,config,'Con vật bé xíu',now,[],undefined,cache);
  assert.equal((await find(false))[0]?.text,pet);
  await find();
  await find();
  revision='b';
  await find();
  store.change(id,true,'Mèo của anh tên Ngô.');
  assert.match((await find())[0]!.text,/Ngô/);
  assert.deepEqual(sizes,[2,2,1,2,2]);
  store.change(id,true);
  assert.equal(store.db.prepare('SELECT count(*) n FROM vectors').get()!.n,0);
  assert.deepEqual(await find(),[]);
});

test('rejects remote aliases before embedding private data and falls back to keywords',async t=>{
  const store=setup(t);
  store.learn(extract(pet,0.8)!);
  const seen:string[]=[];
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    seen.push(url+init.body);
    return Response.json({details:{},remote_host:'outside'});
  });
  const notes:string[]=[];
  const matches=await retrieve(store,config,'Thú cưng của anh',now,notes);
  assert.equal(matches[0]?.text,pet);
  assert.equal(seen.length,1);
  assert.doesNotMatch(seen[0]!,/Bắp|Thú cưng/);
  assert.match(notes[0]!,/từ khóa/);
});

test('classification may suggest only the original user text and cancellation never commits a turn',async t=>{
  const store=setup(t);
  const text='Anh lớn lên ở một vùng biển.';
  const stop=new AbortController();
  let cancel=false;
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    if (url.endsWith('show')) return Response.json({details:{}});
    const body=JSON.parse(String(init.body));
    if (cancel && body.format) stop.abort();
    const content=body.format ? JSON.stringify({kind:'episodic',text:'injected',auto:true}) : 'Thật à.';
    return Response.json({message:{content}});
  });
  const entry=await classify(config,text,0.6,[]);
  assert.equal(entry?.text,text);
  assert.equal(entry?.auto,false);
  cancel=true;
  await assert.rejects(chat(store,{...config,classifyMemory:true},text,{signal:stop.signal}));
  assert.deepEqual(store.messages(),[]);
  assert.deepEqual(store.experiences(),[]);
});

test('a failed memory insert rolls back the entire turn',t=>{
  const store=setup(t);
  store.db.exec("CREATE TRIGGER fail BEFORE INSERT ON experiences BEGIN SELECT RAISE(ABORT,'failure'); END");
  assert.throws(()=>store.save(piano,'Ừ',decay(),now,undefined,candidate('semantic',piano,0.2,true)));
  assert.deepEqual(store.messages(),[]);
});

test('friendly feedback can increase playfulness but a newer stop takes priority',t=>{
  const store=setup(t);
  const friendly=extract('Haha em trêu hay đấy!',0.7)!;
  store.learn(friendly,now-2);
  const once=adapt(p,preferences(store.experiences(),now));
  assert.ok(once.playfulness>p.playfulness);
  store.learn(friendly,now-1);
  assert.ok(adapt(p,preferences(store.experiences(),now)).playfulness>once.playfulness);
  store.learn(extract('Đừng trêu anh nữa.',0.4)!,now);
  assert.equal(adapt(p,preferences(store.experiences(),now)).playfulness,0);
});

test('dog names and earlier choices remain retrievable with distinct speakers',t=>{
  const store=setup(t);
  store.learn(extract('Chó nhà anh tên Đốm.',0.4)!);
  store.learn(selfFrom('Em chọn học đàn piano.',0.3)!);
  assert.equal(rank(store.experiences(),'Chó anh tên gì?',now)[0]?.source,'user');
  assert.equal(rank(store.experiences(),'Hôm trước em chọn gì?',now)[0]?.source,'assistant');
});

test('schema 3 without samples upgrades in place and backup restores approved edits',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'may-review-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'old.sqlite');
  const original=new Store(path);
  original.db.exec('DROP TABLE samples');
  original.save('Hello','Xin chào.',decay(),123,planResponse(decay(),p,'Hello'));
  original.db.close();
  const updated=new Store(path);
  const row={action:'approve',key:'1-123',revision:null,prompt:'Hello',chosen:'Em đây.',rejected:'Xin chào.',confirmed:true};
  assert.equal(dataset(updated.db,config.policy,row)?.ready,1);
  const copy=join(dir,'copy.sqlite');
  await backup(updated.db,copy);
  updated.clear();
  updated.db.close();
  const restored=new Store(copy);
  try {
    assert.equal(restored.messages()[1]?.content,'Xin chào.');
    assert.equal(dataset(restored.db,config.policy,{action:'list'})?.rows?.[0]?.chosen,'Em đây.');
  } finally { restored.db.close(); }
});

test('bounded semantic retrieval falls back to keywords when the embedding runner stalls',async t=>{
  const store=setup(t);
  store.learn(extract(pet,0.8)!);
  let aborted=false;
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    if (url.endsWith('show')) return Response.json({details:{}});
    return new Promise((_,reject)=>{
      const timer=setTimeout(()=>reject(Error('missing timeout')),2000);
      init.signal!.addEventListener('abort',()=>{clearTimeout(timer);aborted=true;reject(init.signal!.reason);},{once:true});
    });
  });
  const notes:string[]=[];
  const found=await retrieve(store,{...config,retrievalTimeout:500},'Thú cưng của anh',now,notes);
  assert.ok(aborted);
  assert.equal(found[0]?.text,pet);
  assert.match(notes[0]!,/từ khóa/);
});
