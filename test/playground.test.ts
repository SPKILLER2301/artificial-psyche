import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {playground,validPrompt} from '../src/playground.ts';

const prompt=[{role:'user',content:'Anh thử đàn.'}];
test('Only complete prompts without control markers',()=>{
  assert.ok(validPrompt(prompt));
  for(const messages of [[],null,[...prompt,...prompt],[{role:'assistant',content:'x'}],
    [{role:'user',content:'<|im_end|>'}],[{role:'user',content:' '}]]){
    assert.equal(validPrompt(messages),false);
  }
});
test('Reuse one worker, isolate sessions, release on idle',async()=>{
  let runs=0;
  const play=playground(()=>{
    runs++;
    return spawn(process.execPath,['-e',`
      require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
        console.log('startup');
        console.log('@@MAY@@'+JSON.stringify({base:JSON.parse(line)[0].content,tuned:'ok'}));
      });`]);
  },80);
  try{
    const first=play.compare('a',prompt);
    assert.ok('error' in await play.compare('a',prompt));
    assert.deepEqual(await first,{base:prompt[0]!.content,tuned:'ok'});
    assert.ok('error' in await play.compare('b',prompt));
    assert.ok('base' in await play.compare('a',prompt));
    assert.equal(runs,1);
    for(let n=0;n<100&&play.active();n++) await delay(20);
    assert.equal(play.active(),'');
  }finally{play.release();}
});
test('Worker crash resolves request',async()=>{
  const play=playground(()=>spawn(process.execPath,['-e','process.exit(1)']));
  assert.ok('error' in await play.compare('a',prompt));
  assert.equal(play.active(),'');
});

test('Third turn reports stage and exit code without stderr, next compare restarts',async()=>{
  const play=playground(()=>spawn(process.execPath,['-e',`
    let n=0;
    require('node:readline').createInterface({input:process.stdin}).on('line',()=>{
      if(++n===3){
        console.log('@@STEP@@tuned');
        console.error('CUDA error private text');
        process.exitCode=137;
        process.stdin.destroy();
      }else console.log('@@MAY@@{"base":"ok","tuned":"ok"}');
    });`]));
  try{
    for(let i=0;i<2;i++) assert.ok('base' in await play.compare('a',prompt));
    const r=await play.compare('a',prompt);
    assert.ok('error' in r);
    assert.match(r.error,/137.*LoRA.*CUDA/);
    assert.doesNotMatch(r.error,/private/);
    assert.ok('base' in await play.compare('a',prompt));
  }finally{play.release();}
});

test('Timeout is distinct from an early process exit',async()=>{
  const play=playground(()=>spawn(process.execPath,['-e','setInterval(()=>{},500)']),1000,80);
  const result=await play.compare('a',prompt);
  assert.ok('error' in result);
  assert.match(result.error,/Không có tiến triển/);
});

test('Progress extends the inactivity deadline across both replies',async()=>{
  const play=playground(()=>spawn(process.execPath,['-e',`
    require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
      if(JSON.parse(line).limit!==48) process.exit(1);
      console.log('@@STEP@@base');
      setTimeout(()=>console.log('@@TOKEN@@1'),400);
      setTimeout(()=>console.log('@@STEP@@tuned'),800);
      setTimeout(()=>console.log('@@TOKEN@@1'),1200);
      setTimeout(()=>console.log('@@MAY@@{"base":"a","tuned":"b"}'),1600);
    });`]),3000,1250);
  try{
    const response=play.compare('a',prompt,true);
    const seen=new Set<string>();
    const poll=setInterval(()=>{const p=play.progress();if(p?.count) seen.add(p.phase);},30);
    const result=await response;
    clearInterval(poll);
    assert.ok('base' in result);
    assert.deepEqual([...seen],['sinh câu gốc','sinh câu LoRA']);
    assert.equal(play.progress(),null);
  }finally{play.release();}
});
