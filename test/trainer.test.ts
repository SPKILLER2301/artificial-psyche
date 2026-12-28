import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,existsSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readArchive} from '../src/archive.ts';
import {Store} from '../src/store.ts';
import {readPolicy} from '../src/policy.ts';
import {localTrainer} from '../src/trainer.ts';
import {studio} from '../src/studio.ts';

test('ZIP validates names, size and CRC before importing text',()=>{
  const zip='UEsDBBQAAAAIAJQRnF1Dv6ajBAAAAAIAAAAHAAAAYS5qc29ubKuuBQBQSwECFAMUAAAACACUEZxdQ7+mowQAAAACAAAABwAAAAAAAAAAAAAAgAEAAAAAYS5qc29ubFBLBQYAAAAAAQABADUAAAApAAAAAAA=';
  const files=readArchive(zip);
  assert.deepEqual([...files],[['a.jsonl','{}']]);
  const bytes=Buffer.from(zip,'base64');
  for(const edit of ['crc','size','name']) {
    const broken=Buffer.from(bytes);
    const pos=broken.indexOf(Buffer.from([80,75,1,2]));
    if(edit==='crc') broken.writeUInt32LE(0,pos+16);
    if(edit==='size') broken.writeUInt32LE(10000000,pos+24);
    if(edit==='name') broken.write('/',pos+46);
    assert.throws(()=>readArchive(broken.toString('base64')));
  }
});

test('local run isolates SFT input and guards pause, resume and stale data',async t=>{
  const root=mkdtempSync(join(tmpdir(),'may-run-'));
  const store=new Store(':memory:'),policy=readPolicy();
  t.after(()=>{store.db.close();rmSync(root,{recursive:true,force:true});});
  const call=(data:Record<string,unknown>)=>studio(store.db,policy,data)!;
  for(let n=0;n<160;n++) {
    call({action:n===159?'save':'approve',confirmed:true,source:'test',license:'test',split:n===158?'test':'train',
      rejected:'never include',messages:[{role:'user',content:'Chọn số '+n},{role:'assistant',content:'Ừ.'}]});
  }
  const snapshot=call({action:'lab'}).report!.snapshot;
  let child:ReturnType<typeof mock>;
  function mock() {return spawn(process.execPath,['-e','process.stdout.write("ok")']);}
  const run=localTrainer(store.db,policy,root,()=>child=mock());
  const input={action:'start',mode:'pilot',snapshot,confirmed:true};
  assert.ok(run({...input,confirmed:false}).error);
  assert.ok(run({...input,snapshot:'wrong'}).error);
  const id=run(input).id!;
  const dir=join(root,id);
  assert.ok(run(input).error);
  assert.ok(run({action:'pause',id:'wrong'}).error);
  assert.ok(run({action:'pause',id}).ok);
  assert.ok(existsSync(join(dir,'pause')));
  for(const file of ['train','validation']) {
    const text=readFileSync(join(dir,file+'.jsonl'),'utf8');
    assert.ok(text.length);
    assert.doesNotMatch(text,/never include|Chọn số 15[89]/);
  }
  await once(child!,'close');
  const resume={...input,action:'resume',id};
  assert.ok(run(resume).error);
  writeFileSync(join(dir,'checkpoint.pt'),'test');
  assert.equal(run(resume).id,id);
  assert.ok(!existsSync(join(dir,'pause')));
  await once(child!,'close');
  assert.equal(run({action:'status'}).tail,'ok');
  const r=call({action:'list'}).rows!.find(r=>r.approved)!;
  call({...r,action:'save'});
  assert.ok(run({...resume,snapshot:call({action:'lab'}).report!.snapshot}).error);
});
