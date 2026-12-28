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
