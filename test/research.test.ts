import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readConfig} from '../src/config.ts';
import {createApp} from '../src/server.ts';
import {Store} from '../src/store.ts';
import {planSearch, maySearchAutomatically, research} from '../src/research.ts';
import {chat} from '../src/chat.ts';
import {chooseScene, missesScene, recovery} from '../src/banter.ts';

const send=globalThis.fetch;
const piano='Em tìm giúp anh về piano nhé';
const fact='Piano là gì?';
const wiki={query:{pages:[{index:1,title:'Dương cầm',pageid:42,extract:'Dương cầm là một loại nhạc cụ.'}]}};
const games='Em biết game nào mới ra gần đây không?';

async function setup(t:TestContext) {
  const store=new Store(':memory:');
  const config=readConfig({DECISION_PROVIDER:'rules',MEMORY_EXTRACTOR:'chat'});
  const server=createApp(config,store).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.close();store.db.close();});
  const address=server.address();
  if (!address || typeof address==='string') throw Error();
  const origin='http://127.0.0.1:'+address.port;
  const post=async (data:object,route='chat')=>{
    const res=await send(origin+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(data)});
    return res.json();
  };
  const publicUrls: URL[]=[];
  const prompts: string[]=[];
  const stub={answer:'Đây là một nhạc cụ [1].',response:()=>Response.json(wiki)};
  t.mock.method(globalThis,'fetch',async (input:URL|string,init:RequestInit)=>{
    const url=new URL(input);
    if (url.protocol==='https:') {
      publicUrls.push(url);
      assert.equal(init.redirect,'error');
      assert.equal(init.credentials,'omit');
      assert.equal(init.body,undefined);
      return stub.response();
    }
    assert.equal(url.hostname,'127.0.0.1');
    if (url.pathname==='/api/show') return Response.json({details:{}});
    prompts.push(String(init.body));
    return Response.json({message:{content:stub.answer}});
  });
  return {store,config,post,stub,publicUrls,prompts};
}

test('Vietnamese intent strips requests, rejects private, negative and ambiguous speech',()=>{
  for (const text of [piano,'Tim kiem giup anh ve piano di nhe','Em có biết piano là gì không?','Em tự tìm thông tin về piano trên mạng']) {
    assert.equal(planSearch(text)?.query,'piano',text);
  }
  assert.equal(planSearch('Mây ơi tra cứu sao Hỏa')?.query,'sao Hỏa');
  assert.equal(planSearch('Em tìm giúp anh về Nhật Bản')?.query,'Nhật Bản');
  assert.equal(planSearch(games)?.provider,'steam');
  assert.equal(planSearch('Anh thích tự tập đàn piano.')?.reason,'interest');
  assert.equal(maySearchAutomatically(planSearch('Em tìm giúp anh về Aurora')!),false);
  for (const text of ['Anh hơi mệt','Tra giúp anh về email của anh','Đừng tìm piano','Mèo của anh tên là gì?',
    'Em trả lời giúp anh','Em biết mật khẩu là gì không?','Tìm 0987 123 456','Tìm https://example.org',
    'Tìm hộ anh a@example.test','Thôi không cần tra nữa','Viết “tìm piano”','Em thả thính anh đi :))']) {
    assert.equal(planSearch(text),undefined,text);
  }
});

test('a preview sends nothing, then only the approved query goes out and sources stay out of memory',async t=>{
  const {store,post,publicUrls,prompts}=await setup(t);
  store.remember('Mèo anh tên Bắp');
  store.setAutomatic(true);
  const data={text:piano,searchMode:'ask'};
  const before=await post(data);
  assert.equal(before.preview.query,'piano');
  assert.equal(store.messages().length,0);
  assert.equal(prompts.length+publicUrls.length,0);
  assert.ok((await post({...data,confirmed:true,query:'mật khẩu'})).error);
  const result=await post({...data,confirmed:true,query:'Dương cầm'});
  assert.equal(publicUrls.length,1);
  assert.equal(publicUrls[0]!.searchParams.get('gsrsearch'),'Dương cầm');
  assert.doesNotMatch(prompts.join(''),/Bắp/);
  assert.equal(result.plan.evidence.status,'live');
  assert.equal(result.messages.at(-1).evidence.articles[0].url,'https://vi.wikipedia.org/?curid=42');
  assert.equal(store.messages(true).length,0);
  assert.equal(result.suggestion,undefined);
  assert.deepEqual(store.experiences(),[]);
  assert.deepEqual(result.references,[]);
});

test('auto lookup uses fixed Steam feed without raw input, unfamiliar topics wait, no network in off mode',async t=>{
  const {post,publicUrls,stub}=await setup(t);
  stub.response=()=>Response.json({new_releases:{items:[{id:34,name:'Cloud',type:0},{id:'file:123',name:'invalid',type:0}]}});
  const res=await post({text:games,searchMode:'auto'});
  assert.equal(publicUrls[0]!.hostname,'store.steampowered.com');
  assert.equal(publicUrls[0]!.search,'?cc=vn&l=english');
  assert.equal(res.plan.evidence.articles[0].url,'https://store.steampowered.com/app/34/');
  assert.match(res.messages.at(-1).content,/Cloud \[1\]/);
  assert.equal(res.plan.evidence.articles.length,1);
  assert.ok((await post({text:'Tra giúp anh về Aurora',searchMode:'auto'})).preview);
  assert.match((await post({text:piano,searchMode:'off'})).messages.at(-1).content,/đang tắt/);
  await post({text:piano});
  assert.equal(publicUrls.length,1);
});

test('interest only suggests. Explicit approval stores an actual excerpt and forget removes recall',async t=>{
  const {store,post,publicUrls}=await setup(t);
  const prior=await post({text:'Anh thích piano.',searchMode:'auto'});
  assert.equal(prior.plan.suggestion.query,'piano');
  assert.equal(publicUrls.length,0);
  const res=await post({text:fact,searchMode:'auto'});
  const url=res.plan.evidence.articles[0].url;
  assert.ok((await post({url:'javascript:alert(1)',remove:false},'bookmark')).error);
  assert.ok((await post({url,remove:false,accessed:'old'},'bookmark')).error);
  const saved=await post({url,remove:false,accessed:res.plan.evidence.accessed,extract:'fake'},'bookmark');
  assert.equal(saved.references[0].extract,wiki.query.pages[0]!.extract);
  await post({},'clear');
  const offline=await post({text:fact,searchMode:'off'});
  assert.equal(offline.plan.evidence.status,'saved');
  assert.equal(publicUrls.length,1);
  await post({url,remove:true},'bookmark');
  assert.equal(store.referenceFor(planSearch(fact)!),undefined);
  await post({text:fact,searchMode:'auto'});
  assert.equal(publicUrls.length,2);
});

test('missing sources and unsupported citations cannot masquerade as a verified summary',async t=>{
  const {post,stub,prompts}=await setup(t);
  const request={text:piano,searchMode:'auto'};
  for (const answer of ['Theo nguồn [9].','Sai năm 1992 [1].','Truy cập https://example.org [1]','Không rõ.']) {
    stub.answer=answer;
    assert.match((await post(request)).messages.at(-1).content,/Theo Wikipedia/);
  }
  const count=prompts.length;
  stub.response=()=>Response.json({query:{pages:[]}});
  assert.equal((await post(request)).plan.evidence.status,'empty');
  stub.response=()=>new Response('',{status:503});
  assert.equal((await post(request)).plan.evidence.status,'failed');
  assert.equal(prompts.length,count);
});

test('abort during an external request stops the whole turn',async t=>{
  const {store,config,stub}=await setup(t);
  const controller=new AbortController();
  stub.response=()=>{controller.abort();return Response.json(wiki);};
  await assert.rejects(chat(store,config,piano,{search:planSearch(piano),signal:controller.signal}),/abort/i);
  assert.deepEqual(store.messages(),[]);
  await assert.rejects(research(planSearch(piano)!,controller.signal),/abort/i);
});

test('two generic drafts trigger a visible local recovery, while a good original stays intact',async t=>{
  const {store,config,stub}=await setup(t);
  store.setVoice('tsundere');
  const deltas:string[]=[];
  const examples=[
    ['Em thả thính anh đi :))','Hôm nay em thấy trời đẹp quá, giống như anh luôn ở bên em vậy.'],
    ['Anh muốn ôm em.','Em biết rồi anh, em đang chờ anh ở đây.'],
    ['Anh nhớ em quá.','Em cũng nhớ anh nhiều, anh ơi. Em rất vui được ở bên anh như thế này.'],
    ['Kể anh một dark joke đi.','Em thích nhất là khi em nói dối anh, vì lúc đó anh vẫn tin em.'],
    ['Hôm nay anh hơi mệt.','Em biết anh mệt, em xin lỗi nếu làm anh lo.'],
    ['Dừng lại.','Nhưng anh có muốn tiếp tục không?'],
  ] as const;
  for (const [text,bad] of examples) {
    stub.answer=bad;
    const note=await chat(store,config,text,{flirt:true,delta:s=>deltas.push(s)});
    assert.match(note,/dự phòng/,text);
    assert.notEqual(deltas.at(-1),bad);
    assert.equal(deltas.at(-1),store.messages().at(-1)!.content);
  }
  assert.equal(deltas.length,6);
  stub.answer='Em cho ôm năm giây, mà hình như đồng hồ hết pin rồi.';
  const fresh=new Store(':memory:');
  t.after(()=>fresh.db.close());
  fresh.setVoice('tsundere');
  assert.equal(await chat(fresh,config,'Anh muốn ôm em.',{flirt:true}),'');
  assert.equal(fresh.messages().at(-1)!.content,stub.answer);
});

test('recovery scenes rotate and avoid stage directions or reversed speakers',()=>{
  const choices=new Set<string>();
  for(const kind of ['flirt','dark'] as const) for(const text of ['om em','nho em','hon em','tha thinh anh']) {
    for(let i=0;i<3;i++) {
      const scene=chooseScene(kind,text,2,i);
      assert.ok(!missesScene(scene,recovery(scene)),scene);
      choices.add(recovery(scene));
    }
  }
  assert.ok(choices.size>=10);
  assert.equal(missesScene('clock','Cho anh ôm, đổi lại mai anh pha cà phê cho em nhé.'),false);
  assert.ok(missesScene('ghost','Mày là con ma xin nghỉ làm.'));
});

test('a tentative open question only searches on uncertainty and emits one answer',async t=>{
  const {post,stub,store,config,publicUrls}=await setup(t);
  const text='Vì sao piano có nhiều phím?';
  const fallback=planSearch(text);
  assert.equal(fallback?.reason,'uncertain');
  assert.equal(fallback?.query,'piano');
  stub.answer='Vì đàn có thể chơi nhiều cao độ.';
  await post({text,searchMode:'auto'});
  assert.equal(publicUrls.length,0);
  const deltas:string[]=[];
  stub.answer='Em không chắc đâu.';
  await chat(store,config,text,{fallback,delta:s=>deltas.push(s)});
  assert.equal(publicUrls.length,1);
  assert.equal(publicUrls[0]!.searchParams.get('gsrsearch'),'piano');
  assert.equal(deltas.length,1);
  assert.match(deltas[0]!,/Wikipedia/);
  assert.equal(store.messages().length,4);
  assert.doesNotMatch(JSON.stringify(store.messages()),/không chắc đâu/);
});

test('Mây acknowledges the stop herself and does not tell the user to be quiet',async t=>{
  const {stub,store,config}=await setup(t);
  store.setVoice('tsundere');
  for (const answer of ['Đừng nói nữa.','Anh đã dừng ngay.','Được, nhưng anh đừng kể nữa.']) {
    stub.answer=answer;
    await chat(store,config,'Dừng lại.');
    assert.equal(store.messages().at(-1)!.content,'Ừ, em dừng đây.');
  }
  assert.ok(missesScene('ghost','Một con ma xin nghỉ làm, sếp vẫn đòi giấy báo tử. Chốt bằng câu của sếp.'));
});
