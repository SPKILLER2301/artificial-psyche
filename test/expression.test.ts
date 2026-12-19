import assert from 'node:assert/strict';
import {test} from 'node:test';
import {decay,planResponse,type Plan} from '../src/emotion.ts';
import {decide} from '../src/psyche.ts';
import {defaultPersonality as traits} from '../src/personality.ts';
import {expressionFor} from '../src/expression.ts';
import {composeReply} from '../src/chat.ts';
import {readConfig} from '../src/config.ts';
import {Store} from '../src/store.ts';

const neutral={emotion:'calm',intensity:0,uncertain:false} as const;
function turn(text:string,previous:Plan|null=null,flirt=false,p=traits) {
  const emotions=decay();
  return decide(planResponse(emotions,p,text,neutral),text,'tsundere',previous,p,emotions,neutral,
    undefined,100000,[],false,[],flirt);
}

test('an identical inner reaction can show differently with rapport or reserve',()=>{
  const text='Hôm nay em có nhớ anh không?';
  const early=turn(text);
  const direct=turn(text,null,false,{...traits,pride:0,restraint:0,shyness:0});
  assert.equal(early.expression?.strategy,'reserved');
  assert.equal(early.expression?.outward.gesture,'glance');
  assert.equal(direct.expression?.strategy,'open');
  assert.deepEqual(early.expression?.inner,direct.expression?.inner);
  assert.notDeepEqual(early.expression?.outward,direct.expression?.outward);
  assert.notEqual(early.instruction,direct.instruction);
  early.rapport={days:5,exchanges:10,lastDay:0,pauseTeasing:false};
  const close=turn(text,early);
  assert.equal(close.expression?.strategy,'open');
  assert.ok(close.expression!.restraint<early.expression!.restraint);
});

test('all axes stay finite at extremes and a second mixed feeling changes the reaction',()=>{
  const plan=turn('Chào em.');
  const emotions=decay();
  for (const key of Object.keys(emotions) as (keyof typeof emotions)[]) emotions[key]=0;
  const still=expressionFor(plan,emotions,traits);
  emotions.joy=1;
  const bright=expressionFor(plan,emotions,traits);
  emotions.sadness=1;
  const mixed=expressionFor(plan,emotions,traits);
  assert.ok(bright.inner.pleasure>mixed.inner.pleasure);
  for (const key of Object.keys(emotions) as (keyof typeof emotions)[]) emotions[key]=1;
  for (const e of [still,bright,mixed,expressionFor(plan,emotions,traits)]) {
    for (const value of [...Object.values(e.inner),...Object.values(e.outward.pad)])
      assert.ok(Number.isFinite(value) && Math.abs(value)<=1);
    assert.ok(e.restraint>=0 && e.restraint<=1);
  }
});

test('opting out, pausing and serious turns suppress playful gestures, even after banter',()=>{
  const known=turn('Chào em.');
  known.rapport!.exchanges=6;
  const tease=turn('Ghen à :))',known,true);
  assert.equal(tease.expression?.strategy,'reserved');
  assert.match(tease.instruction,/Hơi ngượng/);
  assert.equal(turn('Ghen à :))',known).expression?.outward.gesture,'none');
  const paused=turn('Đừng trêu anh nữa.',tease,true);
  assert.equal(paused.expression?.outward.gesture,'none');
  assert.equal(turn('Ghen à :))',paused,true).expression?.outward.gesture,'none');
  const quiet=turn('Anh mệt, chỉ muốn em ngồi cạnh.',tease,true);
  assert.equal(quiet.expression?.strategy,'listen');
  assert.equal(quiet.expression?.outward.gesture,'soft-nod');
  for(const text of ['Viết một bài thơ về mưa.','Anh nghĩ Trái Đất phẳng, em thấy sao?'])
    assert.equal(turn(text,tease,true).expression?.strategy,'focused');
});

test('lookup replaces the draft expression and old plans can still be read',async t=>{
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  store.setVoice('tsundere');
  const old=turn('Chào em.');
  delete old.expression;
  store.save('Chào em.','Chào anh.',decay(),Date.now(),old);
  assert.equal(store.latestPlan()?.expression,undefined);
  const {plan}=await composeReply(store,readConfig({DECISION_PROVIDER:'rules'}),store.messages(),
    'Hôm nay em có nhớ anh không?',neutral,{offline:true});
  assert.equal(plan.expression?.strategy,'focused');
  assert.equal(plan.expression?.outward.gesture,'none');
  store.save('Tra cứu','Chưa rõ',decay(),Date.now(),plan);
  assert.deepEqual(store.latestPlan()?.expression,plan.expression);
});

test('the outward energy affects wording while numbers stay outside the chat prompt',()=>{
  const text='Mình vừa hoàn thành một dự án dài.';
  const event={emotion:'excitement',intensity:4,uncertain:false} as const;
  const emotions={...decay(),excitement:1,calm:0};
  const decideWith=(expressiveness:number)=>{
    const p={...traits,expressiveness,playfulness:0,questionFrequency:0,curiosity:0};
    return decide(planResponse(emotions,p,text,event),text,'classic',null,p,emotions,event,undefined,100000);
  };
  const high=decideWith(1);
  assert.equal(high.action,'Bày tỏ cảm xúc');
  assert.match(high.instruction,/hào hứng bật ra/);
  assert.doesNotMatch(high.instruction,/arousal|pleasure|dominance|[0-9]+\.[0-9]+/);
  assert.doesNotMatch(decideWith(0).instruction,/hào hứng bật ra/);
});
