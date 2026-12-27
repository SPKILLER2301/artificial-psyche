import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {Store} from '../src/store.ts';
import {studio} from '../src/studio.ts';
import {readPolicy} from '../src/policy.ts';

const messages=['Anh tập vẽ rồi.','Anh vẽ gì thế?','Một con mèo.','Mèo nhà ai đấy?']
  .map((content,i)=>({role:i%2?'assistant':'user',content}));
const row={messages,rejected:'Rất tốt.',source:'Tự soạn',license:'Cá nhân',split:'train'};
const approval={...row,action:'approve',confirmed:true};
function setup(t:TestContext){
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  const policy=readPolicy();
  const call=(data:Record<string,unknown>)=>studio(store.db,policy,data)!;
  const list=()=>call({action:'list'}).rows!;
  const output=(format='sft',split='train')=>call({action:'export',format,split}).lines!.map(s=>JSON.parse(s));
  return {store,call,policy,list,output};
}

test('Studio is independent from chat and rechecks revisions, approval and policy at export',t=>{
  const {store,call,list,output,policy}=setup(t);
  assert.ok(call({...approval,confirmed:false}).error);
  call({...row,action:'save'});
  assert.deepEqual(output(),[]);
  const draft=list()[0]!;
  call({...draft,action:'approve',confirmed:true});
  store.clear();
  assert.deepEqual(store.messages(),[]);
  assert.deepEqual(output(),[{messages}]);
  assert.deepEqual(output('dpo'),[{prompt:messages.slice(0,-1),chosen:messages.slice(-1),rejected:[{role:'assistant',content:row.rejected}]}]);
  assert.ok(call({...draft,action:'delete'}).error);
  policy.priorities.daily_conversation=0;
  assert.deepEqual(output(),[]);
  policy.priorities.daily_conversation=1;
  call({...list()[0],action:'save'});
  assert.deepEqual(output(),[]);
  call({...list()[0],action:'delete'});
  assert.equal(list().length,0);
});

test('import is atomic and cannot grant approval, leak metadata or duplicate a prompt',t=>{
  const {call,list,output}=setup(t);
  const line=JSON.stringify({...approval,approved:true,split:'test'});
  const load=(jsonl:string)=>call({action:'import',jsonl,source:'Nguồn',license:'CC0',split:'train'});
  assert.match(load(line+'\n{').error!,/Dòng 2/);
  assert.equal(list().length,0);
  assert.equal(load(line+'\n'+line).skipped,1);
  assert.equal(list()[0]?.approved,false);
  assert.equal(list()[0]?.source,'Nguồn');
  assert.equal(list()[0]?.split,'train');
  assert.deepEqual(output(),[]);
  assert.ok(call({...approval,messages:messages.slice(0,2),split:'test'}).error);
  assert.ok(call(approval).error);
});

test('DPO import retains context and stays in test until explicitly moved',t=>{
  const {call,list,output}=setup(t);
  const dpo={prompt:messages.slice(0,-1),chosen:messages.slice(-1),rejected:[{role:'assistant',content:'Tốt.'}]};
  call({...row,action:'import',split:'test',jsonl:JSON.stringify(dpo)});
  call({...list()[0],action:'approve',confirmed:true});
  assert.deepEqual(output(),[]);
  assert.deepEqual(output('dpo','test'),[dpo]);
  assert.deepEqual(output('sft','test'),[{messages}]);
});

test('filters cover every message, rejected alternatives, inspector prompts and malformed sequences',t=>{
  const {call,output}=setup(t);
  for(const rejected of ['Anh học lập trình.','chính trị','abc@example.org','  Mèo NHÀ ai đấy? ','dark joke','tán tỉnh']){
    assert.ok(call({...approval,rejected}).error);
  }
  for(const content of ['Hello','Anh học lập trình.',' ','x'.repeat(1501)]) {
    assert.ok(call({...approval,messages:[{role:'user',content},...messages.slice(1)]}).error);
  }
  for(const invalid of [[],messages.slice(1),messages.slice(0,3),[...messages,...Array(22).fill(messages[0])]]) {
    assert.ok(call({...approval,messages:invalid}).error);
  }
  call({...approval,rejected:''});
  assert.equal(output().length,1);
  assert.equal(output('dpo').length,0);
});

test('Lab previews drafts but exports only approved rows with matching snapshots',t=>{
  const {call,list,policy}=setup(t);
  const lab={action:'lab'};
  call({...row,action:'save'});
  const first=call(lab);
  assert.equal(first.preview!.pairs,1);
  assert.equal(first.report!.pairs,0);
  const input={...lab,format:'sft',split:'test',snapshot:first.report!.snapshot};
  assert.deepEqual(call(input).lines,[]);
  call({...list()[0],...approval,split:'test'});
  assert.ok(call(input).error);
  const report=call(lab).report!;
  assert.equal(report.counts.test,1);
  assert.equal(report.dpo.test,1);
  input.snapshot=report.snapshot;
  assert.deepEqual(call(input).lines!.map(s=>JSON.parse(s)),[{messages}]);
  assert.deepEqual(call({...input,format:'dpo'}).lines,call({action:'export',format:'dpo',split:'test'}).lines);
  policy.priorities.daily_conversation=0;
  assert.ok(call(input).error);
});
