import {test} from 'node:test';
import assert from 'node:assert/strict';

const clockModule='../public/avatar.js';
const {frameClock}=await import(clockModule);
type Draw=(ms:number)=>void;

function animation() {
  let next:Draw|undefined;
  let draws=0;
  const clock=frameClock(()=>assert.fail('unexpected renderer failure'),{
    requestAnimationFrame(fn:Draw) { assert.equal(next,undefined); next=fn; return 1; },
    cancelAnimationFrame(){ next=undefined; },
  });
  const draw=()=>{ draws++; clock.request(draw); };
  clock.request(draw);
  return {clock,count:()=>draws,pending:()=>!!next,
    step(now:number){ const run=next; next=undefined; run?.(now); }};
}

test('the VISI clock caps the draw loop and pauses without losing the next frame',()=>{
  for (const eco of [true,false]) {
    const {clock,count,pending,step}=animation();
    clock.configure(true,false,eco);
    for(let i=0;i<120;i++) { clock.refresh(); step(i*1000/120); }
    assert.equal(count(),eco?15:30);
    clock.configure(false,false,eco);
    clock.refresh();
    assert.equal(pending(),false);
    const stopped=count();
    step(2000);
    assert.equal(count(),stopped);
    clock.configure(true,false,eco);
    step(3000);
    assert.equal(count(),stopped+1);
    clock.cancel();
    clock.refresh();
    assert.equal(pending(),false);
  }
});

test('reduced motion draws only on changes and merges multiple refreshes',()=>{
  const {clock,count,pending,step}=animation();
  clock.configure(true,true,true);
  step(0);
  assert.equal(count(),1);
  assert.equal(pending(),false);
  clock.refresh();
  clock.refresh();
  step(500);
  assert.equal(count(),2);
  assert.equal(pending(),false);
});

test('a draw failure invokes the fallback and stops scheduling',()=>{
  let failed=false;
  let next:Draw|undefined;
  const clock=frameClock(()=>{failed=true;},{
    requestAnimationFrame(fn:Draw){ next=fn; return 1; },
    cancelAnimationFrame(){ next=undefined; },
  });
  clock.configure(true,false,true);
  clock.request(()=>{throw Error('WebGL');});
  const step=next;
  next=undefined;
  step?.(1);
  assert.equal(failed,true);
  assert.equal(next,undefined);
});
