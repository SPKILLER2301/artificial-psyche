import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { decay, react, planResponse } from '../src/emotion.ts';
import { defaultPersonality as p, readPersonality } from '../src/personality.ts';
import { Store } from '../src/store.ts';
import { emotions } from '../src/decision.ts';

test('a single greeting leads to different actions across intensities and dispositions', () => {
  const message = 'Tôi về rồi.';
  const greeting = { ...decay(), joy: 0.96 };
  const high = planResponse(greeting, p, message);
  const low = planResponse({ ...greeting, joy:0.35 }, p, message);
  assert.equal(high.primary, low.primary);
  assert.equal(high.action,'Đùa nhẹ');
  assert.equal(low.action,'Đáp ngắn gọn');
  assert.notEqual(high.instruction, low.instruction);
  assert.notEqual(high.action, planResponse(greeting, { ...p, playfulness: 0 }, message).action);
  assert.equal(planResponse({ ...decay(), curiosity:1 }, p, message).ask, true);
  assert.equal(planResponse({ ...decay(), curiosity:1 }, p, message, undefined, true).ask, false);
  assert.deepEqual(Object.keys(emotions).sort(), Object.keys(greeting).sort());
});

test('expressing a strong opinion requires context and does not override boundaries', () => {
  const eager = { ...decay(), curiosity:1, joy:0.9 };
  assert.equal(planResponse(eager, p, 'Theo bạn, có nên nghỉ việc?').action, 'Nêu quan điểm riêng');
  const quiet = planResponse(eager, p, 'Mình chỉ muốn bạn lắng nghe. Đừng khuyên gì cả.');
  assert.equal(quiet.action,'Chỉ lắng nghe');
  assert.equal(quiet.ask,false);
  assert.equal(quiet.impulses['Tinh nghịch'],0);
  assert.equal(planResponse(eager,p,'Đừng hỏi thêm nhé').ask,false);
  assert.equal(planResponse(decay(),p,'Hãy hỏi mình một câu').ask,true);
});

test('a direct question retains warmth without a joke or leaking slider values', () => {
  const state = { ...decay(), joy:0.97, curiosity:0.82 };
  for (const message of ['Hôm nay mình rất vui. Mèo của mình tên gì?', 'Ban co nho ten meo cua minh khong']) {
    const plan = planResponse(state, p, message);
    assert.equal(plan.action, 'Trả lời trực tiếp');
    assert.equal(plan.ask, false);
    assert.equal(plan.impulses['Tinh nghịch'], 0);
    assert.match(plan.instruction, /Chia vui/);
    assert.doesNotMatch(plan.instruction, /%|0\.97|0\.82/);
  }
});

test('requests for quiet take precedence even in playful or curious states', () => {
  const eager = { ...decay(), joy:1, curiosity:1 };
  for (const text of ['Toi chi muon ban lang nghe', 'Chỉ cần nghe mình thôi.', 'Mình không muốn nghe lời khuyên']) {
    const plan = planResponse(eager, p, text);
    assert.equal(plan.action, 'Chỉ lắng nghe');
    assert.equal(plan.ask, false);
    assert.doesNotMatch(plan.instruction, /Chia vui|tinh nghịch/);
  }
  assert.notEqual(planResponse(eager, p, 'Mình chỉ muốn nghe nhạc').action, 'Chỉ lắng nghe');
});

test('a private personality file can override defaults and rejects invalid traits', t => {
  const dir = mkdtempSync(join(tmpdir(), 'may-profile-'));
  t.after(() => rmSync(dir, { recursive:true }));
  const path = join(dir, 'personality.json');
  assert.deepEqual(readPersonality(path), p);
  const custom = { ...p, playfulness:0 };
  writeFileSync(path, '\uFEFF' + JSON.stringify(custom));
  assert.deepEqual(readPersonality(path), custom);
  for (const invalid of [{}, { ...p, empathy:2 }, { ...p, empathy:'high' }, { ...p, extra:0 }]) {
    writeFileSync(path, JSON.stringify(invalid));
    assert.throws(() => readPersonality(path), /personality/);
  }
});

test('stored emotions reflect sensitivity, mixed feelings and attention shifts', () => {
  const event = { emotion:'joy', intensity:3, uncertain:false } as const;
  const warm = react(decay(), event, { ...p, sensitivity:1 });
  assert.ok(warm.joy > react(decay(), event, { ...p, sensitivity:0 }).joy);
  const curious = react(warm, { ...event, emotion:'curiosity' });
  assert.ok(curious.joy < warm.joy && curious.joy > 0);
  assert.ok(planResponse(curious, p, 'Tôi về rồi.').secondary);
});

test('opening v0.1 preserves all rows and supplies missing dimensions without NaN', t => {
  const dir = mkdtempSync(join(tmpdir(),'may-v1-'));
  t.after(() => rmSync(dir,{ recursive:true }));
  const file = join(dir, 'psyche.sqlite');
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE turns(id INTEGER PRIMARY KEY,created INTEGER NOT NULL,prompt TEXT NOT NULL,
      reply TEXT NOT NULL,emotions TEXT NOT NULL) STRICT;
    INSERT INTO turns VALUES(1,123,'xin chào','chào bạn','{"joy":0.64,"calm":0.4,"surprise":0,"curiosity":0.11,"concern":0}');
    CREATE TABLE memories (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT UNIQUE NOT NULL) STRICT;
    INSERT INTO memories(text) VALUES('Bắp');
    CREATE TABLE usage(day TEXT PRIMARY KEY, calls INTEGER NOT NULL) STRICT;
    INSERT INTO usage VALUES('1970-01-01',1);
    PRAGMA user_version=1;
  `);
  old.close();
  for (let i=0; i<2; i++) {
    const store = new Store(file);
    assert.equal(store.latestPlan(),null);
    assert.equal(store.messages()[1]?.content,'chào bạn');
    assert.equal(store.memories()[0]?.text,'Bắp');
    assert.equal(store.reserve(1,new Date(0)),false);
    assert.equal(store.emotions(123).joy,0.64);
    assert.equal(store.emotions(123).sadness,0);
    assert.equal(Object.values(store.emotions()).filter(Number.isFinite).length,17);
    store.db.close();
  }
});

test('older recall ranks related prompts by intensity, never recycles replies and respects clear', () => {
  const store = new Store(':memory:');
  for (const joy of [0.95,0.6]) {
    const plan = planResponse({ ...decay(), joy }, p, 'Học đàn piano');
    store.save('Tập đàn piano mức ' + joy,'xem phim hoạt hình',decay(),100,plan);
  }
  for (let i=0; i<6; i++) store.save('abc','xyz',decay());
  assert.match(store.recall('Đàn piano')!.prompt,/0.95/);
  assert.equal(store.recall('xem phim'),undefined);
  assert.equal(store.recall('piano'),undefined);
  store.clear();
  assert.equal(store.recall('đàn piano'), undefined);
  store.db.close();
});
