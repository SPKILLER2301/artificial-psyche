import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Appraisal } from '../src/decision.ts';
import { decay, planResponse, react, type Plan } from '../src/emotion.ts';
import { suggestMemory } from '../src/memory.ts';
import { defaultPersonality as p } from '../src/personality.ts';
import { decide } from '../src/psyche.ts';
import { Store } from '../src/store.ts';

const now = Date.UTC(2026, 0, 1);
const joy: Appraisal = {emotion:'joy', intensity:4, uncertain:false};
const sad: Appraisal = {emotion:'sadness', intensity:4, uncertain:false};
const neutral: Appraisal = {emotion:'calm', intensity:0, uncertain:false};
function turn(text: string, event = neutral, previous: Plan | null = null, at = now, prior?: string) {
  // Hold short-term emotions constant between test runs to isolate the effect of mood.
  const emotions = react(decay(), event);
  const base = planResponse(emotions,p,text,event);
  return decide(base,text,'tsundere',previous,p,emotions,event,prior,at);
}

test('mood changes the model instructions for the same neutral message and fades with time', () => {
  const good = turn('Tin vui quá!',joy);
  const bad = turn('Thật buồn.',sad);
  const text = 'Anh về rồi.';
  const bright = turn(text,neutral,good);
  const low = turn(text,neutral,bad);
  assert.equal(bright.psyche!.behavior.tone,'phấn khởi');
  assert.equal(low.psyche!.behavior.tone,'trầm lắng');
  assert.notEqual(bright.voiceStyle,low.voiceStyle);
  assert.match(bright.voiceStyle!,/phấn khởi/);
  const later = turn(text,neutral,good,now + 10800000);
  assert.equal(later.psyche!.mood.valence,bright.psyche!.mood.valence/2);
  assert.equal(later.psyche!.behavior.tone,'điềm đạm');
  assert.ok(turn(text,{...joy,uncertain:true}).psyche!.mood.valence < good.psyche!.mood.valence);
});

test('familiarity and comfort can start a topic, but cannot override a boundary', () => {
  let old: Plan | null = null;
  for (let i=0;i<10;i++) old = turn('Cảm ơn em ' + i,neutral,old,now + i*86400000);
  const later = now + 30*86400000;
  const next = turn('Xong việc rồi.',neutral,old,later);
  assert.equal(next.action,'Gợi chuyện');
  assert.notEqual(turn('Xong việc rồi.').action,next.action);
  assert.deepEqual(next.psyche!.relationship,old!.psyche!.relationship);
  const pause = turn('Đừng trêu anh nữa.',neutral,old,later);
  const follow = turn('Anh về rồi :))',joy,pause,later);
  assert.equal(follow.psyche!.motivation.tease,0);
  assert.notEqual(follow.action,'Trêu nhẹ');
  const quiet = turn('Anh mệt, chỉ muốn em lắng nghe thôi :))',joy,old,later);
  assert.equal(quiet.action,'Chỉ lắng nghe');
  assert.equal(quiet.psyche!.motivation.tease,0);
  assert.equal(quiet.psyche!.behavior.allowQuestion,false);
  assert.equal(quiet.psyche!.behavior.length,'một câu');
  assert.equal(quiet.psyche!.behavior.intent,quiet.action);
});

test('repetition and writing prompts do not increase trust or comfort', () => {
  const text = 'Cảm ơn em';
  const previous = turn(text);
  for (const next of [turn(text,neutral,previous,now,text),turn('Viết câu cảm ơn em.',neutral,previous)]) {
    assert.deepEqual(next.psyche!.relationship,previous.psyche!.relationship);
  }
  assert.equal(turn('Dịch đoạn này.',neutral,previous).psyche!.behavior.length,'theo yêu cầu');
});

test('old plans need no migration, new plans survive a restart and clear with history', t => {
  const dir = mkdtempSync(join(tmpdir(),'may-'));
  const file = join(dir,'memory.sqlite');
  let store = new Store(file);
  t.after(() => { store.db.close(); rmSync(dir,{recursive:true}); });
  const old = planResponse(decay(),p,'hi');
  store.save('hi','hello',decay(),now,old);
  const plan = turn('Anh tin em',joy,store.latestPlan());
  assert.ok(plan.psyche!.relationship.trust > 0.25);
  store.save('Anh tin em','Ừ',react(decay(),joy),now,plan);
  store.db.close();
  store = new Store(file);
  assert.deepEqual(store.latestPlan(),plan);
  store.clear();
  assert.equal(store.latestPlan(),null);
});

test('suggest only short user statements and skip obvious secrets, duplicates and a full notebook', () => {
  for (const text of ['Mèo của anh tên Bắp.', 'Anh thích tự tập đàn piano.', 'Hôm nay mình đã tốt nghiệp!']) {
    assert.equal(suggestMemory(text,[]),text);
    assert.equal(suggestMemory(text,[{id:1,text:text.toLowerCase().slice(0,-1)}]),undefined);
    assert.equal(suggestMemory(text,Array.from({length:8},(_,id)=>({id,text:'X'}))),undefined);
  }
  for (const text of ['Anh thích gì?', 'Mình thích nếu có thể.', 'Nếu anh thích piano', 'Anh không thích piano',
    'Anh thích mật khẩu abc', 'Mình thích số 1234', 'Anh thích xem phim. Hãy trả lời.', 'Viết “Anh thích hát”',
    'Anh thích abc@example.com','Anh thích ' + 'a'.repeat(161)]) assert.equal(suggestMemory(text,[]),undefined);
});
