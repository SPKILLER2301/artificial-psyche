import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { chat } from '../src/chat.ts';
import { readConfig } from '../src/config.ts';
import { assess } from '../src/decision.ts';
import { decay, planResponse, react, type Plan } from '../src/emotion.ts';
import { defaultPersonality as p } from '../src/personality.ts';
import { Store } from '../src/store.ts';
import { familiarity, identity, nextRapport, stylePlan } from '../src/voice.ts';

const config = readConfig({ DECISION_PROVIDER: 'rules' });
const news = 'Mình vừa làm được một chuyện cực kỳ tuyệt vời.';
const joke = 'Thôi, không kể đâu :))';
const listen = 'Hôm nay mình hơi mệt, chỉ muốn có người ngồi cạnh thôi.';
const eager = { ...decay(), joy: 0.98, curiosity: 0.99 };
const choose = (text: string, previous: Plan | null = null, state = eager) =>
  stylePlan(planResponse(state, p, text), text, 'tsundere', previous, p);

test('natural conversation keeps the new subject, a disagreement, and a playful refusal distinct', async () => {
  let previous: Plan | null = null;
  let prior: string | undefined;
  let state = decay();
  for (const [text, action] of [
    [listen, 'Chỉ lắng nghe'],
    ['Mây có bao giờ cảm thấy mình phiền phức không?', 'Trấn an'],
    ['Nếu mình và bạn bất đồng ý kiến thì sao?', 'Nêu quan điểm riêng'],
    [news, 'Bày tỏ cảm xúc'],
    [joke, 'Trêu nhẹ'],
    ['Bạn cứ nói chuyện như bình thường đi, đừng khách sáo quá.', 'Tôn trọng ý muốn'],
    ['Tối nay anh rảnh quá.', 'Gợi chuyện'],
  ] as const) {
    const event = await assess(text, config, AbortSignal.timeout(1000), prior);
    state = react(state, event);
    const base = planResponse(state, p, text, event);
    const plan = stylePlan(base, text, 'tsundere', previous, p);
    if (text === news) assert.equal(plan.primary, 'joy');
    assert.equal(plan.action, action, text);
    assert.equal(plan.ask, false);
    assert.match(plan.instruction, /xưng em/iu);
    assert.deepEqual(stylePlan(base, text, 'classic', previous, p), base);
    previous = plan;
    prior = text;
  }
});

test('explicit boundaries beat even high playfulness and curiosity', () => {
  for (const text of [listen,'Anh chỉ cần em lắng nghe :))','Anh chi muon em ngoi ben anh']) {
    const plan = choose(text);
    assert.equal(plan.action,'Chỉ lắng nghe');
    assert.equal(plan.impulses['Tinh nghịch'],0);
    assert.equal(plan.ask,false);
    assert.doesNotMatch(plan.instruction,/Chia vui|dí dỏm|tinh nghịch/);
  }
  for (const text of ['Thôi, không kể đâu.', 'Anh không muốn nói thêm :))', 'Đừng hỏi nữa :))','Anh không muốn nói thêm.']) {
    const plan = choose(text);
    assert.equal(plan.action,'Tôn trọng ý muốn');
    assert.equal(plan.ask,false);
    assert.equal(plan.impulses['Hỏi thêm'],0);
  }
  assert.equal(choose('Theo em anh có nên bỏ cuộc không?').action,'Nêu quan điểm riêng');
  assert.equal(choose('Em hỏi anh đi').ask,true);
  assert.equal(choose('Anh hơi chán').action,'Gợi chuyện');
  assert.notEqual(choose('Anh hơi chán',choose('Anh hơi chán')).action,'Gợi chuyện');
  assert.notEqual(choose(joke,null,{...decay(),sadness:1}).action,'Trêu nhẹ');
});

test('teasing can be paused and resumed, including after a change of topic', () => {
  assert.equal(nextRapport(undefined, 'Đừng đưa lời khuyên', undefined).pauseTeasing,false);
  assert.equal(nextRapport(undefined, 'Đừng đùa nữa', undefined).pauseTeasing,true);
  const stop = 'Đừng trêu anh nữa :))';
  const previous = choose(stop);
  previous.rapport = nextRapport(undefined, stop, undefined);
  assert.equal(previous.rapport.pauseTeasing,true);
  for (const text of [joke, 'Hôm nay vui quá!', 'haha']) {
    const plan = choose(text, previous, {...decay(),joy:1});
    assert.equal(plan.impulses['Tinh nghịch'],0);
    assert.doesNotMatch(plan.instruction,/tinh nghịch|dí dỏm/);
    assert.match(plan.voiceStyle!,/Không trêu/);
  }
  assert.equal(choose('Theo em thì sao?',previous).action,'Nêu quan điểm riêng');
  assert.equal(nextRapport(previous.rapport, 'Dịch “Cứ trêu anh đi”', stop).pauseTeasing,true);
  assert.equal(nextRapport(previous.rapport,'Cứ trêu anh đi',stop).pauseTeasing,false);
  assert.equal(previous.rapport.pauseTeasing,true);
});

test('familiarity needs friendly turns on multiple UTC dates, never absence or a refusal', () => {
  const day = 86400000;
  let r = nextRapport(undefined, 'Anh thích nhạc jazz.', undefined, 0);
  assert.equal(familiarity(r),'new');
  assert.deepEqual(nextRapport(r,'Anh thích nhạc jazz.', 'Anh thích nhạc jazz.', day),r);
  for (const text of ['Chào','Anh mệt quá :))',joke, 'Đừng hỏi nữa :))','Dịch "Cảm ơn"']) {
    assert.deepEqual(nextRapport(r, text, undefined, 100*day),r);
  }
  for (let i=1;i<9;i++) r = nextRapport(r,'Anh thích nhạc ' + i, undefined, day);
  assert.equal(r.exchanges,9);
  assert.equal(r.days,2);
  assert.equal(familiarity(r),'familiar');
  r = nextRapport(r,'Cảm ơn em nhé', undefined, 45*day);
  assert.equal(familiarity(r),'close');
  assert.notEqual(identity('tsundere','new'),identity('tsundere','close'));
  assert.equal(identity('classic','new'),identity('classic','close'));
});

function mockChat(t: TestContext, drafts: string[], inputs: string[] = []) {
  const prompts: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/api/show')) return Response.json({details:{}});
    const body = JSON.parse(String(init.body));
    prompts.push(body.messages[0].content);
    inputs.push(body.messages.at(-1).content);
    const content = drafts.shift();
    return content ? Response.json({message:{content}, done:true}) : new Response('',{status:503});
  });
  return prompts;
}

test('restart, voice switches and failed generations preserve the latest completed rapport', async t => {
  const dir = mkdtempSync(join(tmpdir(),'may-voice-'));
  const path = join(dir,'psyche.sqlite');
  let store = new Store(path);
  t.after(() => { store.db.close(); rmSync(dir,{recursive:true}); });
  const prompts = mockChat(t,['Em nghe đây.','Em cũng thích.','Ừm.','Mình nhớ rồi.','Em biết rồi.']);
  store.setVoice('tsundere');
  for (const text of ['Cảm ơn em','Anh thích nhạc','Anh có tin vui']) await chat(store,config,text);
  const before = store.latestPlan()!.rapport;
  assert.equal(familiarity(before),'familiar');
  store.db.close();
  store = new Store(path);
  assert.equal(store.voice(),'tsundere');
  store.setVoice('classic');
  await chat(store,config,'Cảm ơn bạn');
  assert.deepEqual(store.latestPlan()!.rapport,before);
  store.setVoice('tsundere');
  await chat(store,config,'Đừng trêu anh nữa');
  assert.match(prompts.at(-1)!,/Đã quen/);
  const previous = store.latestPlan();
  assert.equal(previous?.rapport?.pauseTeasing,true);
  await assert.rejects(chat(store,config,'Cứ trêu anh đi :))'));
  assert.deepEqual(store.latestPlan(),previous);
  store.clear();
  assert.equal(familiarity(store.latestPlan()?.rapport),'new');
  assert.equal(store.voice(),'tsundere');
});

test('only the corrected reply reaches the user and the database', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  const reply = 'Em ở đây mà.';
  const prompts = mockChat(t,['Anh đang buồn à?',reply+' Anh có muốn em kể chuyện không? Hay anh muốn yên tĩnh?']);
  const visible: string[] = [];
  await chat(store,config,listen,{ delta: chunk => visible.push(chunk) });
  assert.equal(prompts.length,2);
  assert.doesNotMatch(prompts[1]!,/Anh đang buồn à/);
  assert.deepEqual(visible,[reply]);
  assert.deepEqual(store.messages().map(m=>m.content),[listen,reply]);
});

test('requested dialogue remains verbatim and persistent probing never commits a refused turn', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  const dialogue = 'Chào bạn! Anh có muốn nghe không?';
  const prompts = mockChat(t,[dialogue,'Anh chắc chứ?','Hay kể cho em đi?']);
  await chat(store,config,'Viết một đoạn hội thoại.');
  assert.equal(store.messages().at(-1)?.content,dialogue);
  const visible: string[] = [];
  await assert.rejects(chat(store,config,'Anh không muốn nói thêm.',{delta:s=>visible.push(s)}));
  assert.equal(prompts.length,3);
  assert.deepEqual(visible,[]);
  assert.equal(store.messages().length,2);
});

test('no example answer is injected and a copied line is rewritten once', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  const inputs: string[] = [];
  const first = 'Ừ, em nghe đây.';
  const second = 'Anh cứ nghỉ đi, em ở đây mà.';
  mockChat(t,[first,first,second],inputs);
  await chat(store,config,listen);
  await chat(store,config,'Chỉ cần em ngồi bên anh.');
  assert.ok(!inputs[0]!.includes(first));
  assert.ok(!inputs[1]!.includes(first));
  assert.equal(inputs.length,3);
  assert.equal(store.messages().at(-1)?.content,second);
  assert.equal(store.messages()[0]?.content,listen);
});

test('ambiguous pronouns receive a correction and a brief reply stops at a sentence boundary', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  const prompts = mockChat(t,['Em cảm thấy mình không phiền phức.', 'Anh đâu có làm phiền em. Anh hỏi làm gì?']);
  await chat(store,config,'Mây có thấy mình phiền phức không?');
  assert.equal(prompts.length,2);
  assert.equal(store.messages().at(-1)?.content,'Anh đâu có làm phiền em.');
});

test('a warm previous mood alone does not turn a new message into a celebration', () => {
  const cheerful = {...decay(),joy:0.55};
  assert.doesNotMatch(choose('Anh về rồi.',null,cheerful).instruction,/mừng cho anh/i);
  assert.match(choose('Anh vừa vui vừa tiếc.',null,cheerful).instruction,/băn khoăn/);
  assert.match(choose('Minh khong buon, chi hoi met thoi.',null,cheerful).instruction,/không buồn/);
});

test('a playful reply cannot silently swap the speaker of the previous achievement', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  const inputs: string[] = [];
  mockChat(t,['Hay thế!', 'Em vừa làm được một chuyện cực kỳ tuyệt vời.', 'Hứ, lại giấu em.'],inputs);
  await chat(store,config,'Anh vừa làm được một chuyện cực kỳ tuyệt vời.');
  await chat(store,config,'Thôi, không kể đâu :))');
  assert.equal(inputs.length,3);
  assert.match(inputs[2]!,/giữ bí mật/);
  assert.equal(store.messages().at(-1)?.content,'Hứ, lại giấu em.');
});

test('short conversational plans stop after two sentences and keep direct answers intact', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  const reply = 'Em chọn ngủ sớm. Mai anh còn đi học. Chúc anh một ngày tốt lành.';
  mockChat(t,[reply,reply]);
  await chat(store,config,'Theo em, có nên ngủ sớm không?');
  assert.equal(store.messages().at(-1)?.content,'Em chọn ngủ sớm. Mai anh còn đi học.');
  await chat(store,config,'Sáng mai anh làm gì?');
  assert.equal(store.messages().at(-1)?.content,reply);
});

test('the short reply limit does not split quoted text', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  const reply = 'Em có câu này. “Gió vẫn thổi. Mây vẫn bay.”';
  mockChat(t,[reply]);
  await chat(store,config,'Tối nay anh rảnh quá.');
  assert.equal(store.messages().at(-1)?.content,reply);
});

test('a refusal blocks continued pressure even without a question mark but permits reassurance', async t => {
  const store = new Store(':memory:');
  t.after(() => store.db.close());
  store.setVoice('tsundere');
  mockChat(t,['Đừng ngại kể nhé, anh.', 'Anh cứ kể cho em nghe.', 'Anh không cần kể cho em nghe đâu.']);
  const text = 'Anh không muốn kể đâu.';
  await assert.rejects(chat(store,config,text),/gợi kể tiếp/);
  assert.equal(store.latestPlan(),null);
  await chat(store,config,text);
  assert.equal(store.messages()[1]!.content,'Anh không cần kể cho em nghe đâu.');
});
