import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decay, react, planResponse } from '../src/emotion.ts';
import { readConfig } from '../src/config.ts';
import { Store } from '../src/store.ts';
import { recent } from '../src/chat.ts';

test('elapsed time, ambiguity and saturation', () => {
  const event = { emotion: 'joy', intensity: 4, uncertain: false } as const;
  const base = decay();
  const high = react(base, event);
  assert.ok(react(base, { ...event, uncertain:true }).joy < high.joy);
  assert.ok(Math.abs(decay(high, 45 * 60000).joy - (high.joy + base.joy) / 2) < 1e-12);
  assert.deepEqual(decay(high, -1), high);
  assert.deepEqual(decay(high, 1e12), base);
  assert.match(planResponse(high, readConfig({}).personality, 'tin vui', event).instruction, /Chia vui/);
  let state = high;
  for (let i=0; i<100; i++) state = react(state, event);
  assert.ok(state.joy <= 1 && state.joy > high.joy);
  assert.equal(state.concern, 0);
});

test('configuration never implicitly selects cloud models or external URLs', () => {
  assert.equal(readConfig({ JEV_API_KEY:'example' }).provider, 'ollama');
  assert.equal(readConfig({ CHAT_MODEL:'local' }).decisionModel, 'local');
  for (const env of [
    { CHAT_MODEL:'example:cloud' }, { OLLAMA_URL:'https://example.com' },
    { OLLAMA_URL:'http://localhost@bad.example' }, { DECISION_PROVIDER:'jev' },
    { NUM_CTX:'10' }, { JEV_DAILY_LIMIT:'no' },
  ]) assert.throws(() => readConfig(env));
});

test('disk state survives restarts and a portable SQLite snapshot, independently of chat reset', t => {
  const dir = mkdtempSync(join(tmpdir(), 'psyche-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'data/psyche.sqlite');
  const first = new Store(file);
  first.setVoice('tsundere');
  first.save('xin chào', 'chào bạn', { ...decay(), surprise: 0.83 }, 100);
  assert.ok(first.remember('Mèo tên Bắp'));
  assert.ok(first.reserve(1));
  first.db.close();

  const output = execFileSync(process.execPath, [fileURLToPath(new URL('../src/backup.ts', import.meta.url))],
    { cwd:dir, encoding:'utf8' });
  const copy = new Store(join(dir, output.match(/backups\/[^ ]+\.sqlite/)![0]));
  assert.equal(copy.voice(),'tsundere');
  assert.equal(copy.memories()[0]?.text,'Mèo tên Bắp');
  assert.equal(copy.messages()[1]?.content,'chào bạn');
  copy.db.close();
  const reopened = new Store(file);
  assert.equal(reopened.emotions(100).surprise, 0.83);
  reopened.clear();
  assert.equal(reopened.messages().length, 0);
  assert.deepEqual(reopened.emotions(), decay());
  assert.equal(reopened.memories().length, 1);
  assert.equal(reopened.reserve(1), false);
  reopened.db.close();
});

test('memory capacity, daily limit and context selection', () => {
  const store = new Store(':memory:');
  for (let i=0; i<8; i++) assert.ok(store.remember(String(i)));
  assert.ok(!store.remember('extra'));
  store.forget(1);
  assert.ok(store.remember('extra'));
  assert.ok(!store.reserve(0));
  assert.ok(store.reserve(1, new Date(0)));
  assert.ok(!store.reserve(1, new Date(1)));
  assert.ok(store.reserve(1, new Date(86400000)));
  for (let i=0; i<80; i++) store.save('a',String(i),decay());
  assert.equal(store.messages().length,100);
  assert.equal(recent(store.messages(),50)[1]?.content,'79');
  assert.equal(recent(store.messages(),30).length,0);
  assert.equal(recent(store.messages(),5000).length,12);
  store.db.close();
});

test('a prior celebration never instructs the model to celebrate a loss', () => {
  const state = { ...decay(), joy: 1 };
  const cue = planResponse(state, readConfig({}).personality, 'mình buồn', { emotion:'concern', intensity:2, uncertain:false }).instruction;
  assert.match(cue,/lắng nghe/);
  assert.doesNotMatch(cue,/Chia vui/);
});

test('an existing version 2 database without preferences keeps its turns and notes', t => {
  const dir = mkdtempSync(join(tmpdir(),'may-version2-'));
  t.after(() => rmSync(dir,{recursive:true}));
  const file = join(dir,'psyche.sqlite');
  const before = new Store(file);
  before.remember('Một ghi chú cũ');
  const plan = planResponse(decay(), readConfig({}).personality, 'Tôi về rồi.');
  before.save('Tôi về rồi.', 'Chào bạn!',decay(),100,plan);
  before.db.exec('DROP TABLE preferences');
  before.db.close();
  const after = new Store(file);
  assert.equal(after.voice(),'classic');
  after.setVoice('tsundere');
  assert.deepEqual(after.latestPlan(),plan);
  assert.equal(after.memories()[0]?.text,'Một ghi chú cũ');
  assert.equal(after.messages()[1]?.content,'Chào bạn!');
  after.db.close();
});
