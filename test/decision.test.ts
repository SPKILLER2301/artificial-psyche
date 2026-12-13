import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assess } from '../src/decision.ts';

const config = {
  provider: 'ollama', decisionModel: 'local', numCtx: 4096,
  jevKey: 'test-only', ollamaUrl: 'http://127.0.0.1:11434',
} as const;
const jev = { ...config, provider: 'jev' } as const;
const signal = new AbortController().signal;
const good = { emotion: 'joy', intensity: 3, uncertain: false };
const answers = {
  emotion: { type: 'choice', choice: 'joy', confidence: 0.94 },
  intensity: { type: 'score', score: 2.63 },
  uncertain: { type: 'noul', noul: 0.2 },
};

test('rules work without a model in Vietnamese and English', async t => {
  const network = t.mock.method(globalThis, 'fetch', () => { throw Error('offline'); });
  for (const [text, expected] of [
    ['HÔM NAY MÌNH ĐÃ LÀM ĐƯỢC RỒI!'.normalize('NFD'), 'joy'],
    ['Không vui.', 'concern'], ['how?', 'curiosity'], ['Unexpected!', 'surprise'], ['unknown', 'calm'],
  ] as const) {
    assert.equal((await assess(text, { ...config, provider: 'rules' }, signal)).emotion, expected);
  }
  assert.equal(network.mock.callCount(), 0);
});

test('Ollama receives local schema, no key, and validates the result', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ message: { content: JSON.stringify(good) } }));
  assert.deepEqual(await assess('vui', config, signal), good);
  const [url, options] = network.mock.calls[0]!.arguments;
  assert.equal(url, config.ollamaUrl + '/api/chat');
  assert.equal(new Headers(options?.headers).has('Authorization'), false);
  assert.equal(options?.redirect, 'error');
  const data = JSON.parse(String(options?.body));
  assert.equal(data.think, false);
  assert.equal(data.options.num_ctx, config.numCtx);
  assert.equal(data.format.properties.intensity.maximum, 4);
});

test('Jev sends the current text and static questions only; rounds score separately', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => Response.json({ answers }));
  const extra = { ...jev, history: ['private'], memory: 'private' };
  assert.deepEqual(await assess('tin vui', extra, signal), good);
  const [url, options] = network.mock.calls[0]!.arguments;
  assert.equal(url, 'https://api.typesafe.ai/v1/systemone');
  assert.equal(new Headers(options?.headers).get('Authorization'), 'Bearer test-only');
  const data = JSON.parse(String(options?.body));
  assert.deepEqual(Object.keys(data).sort(), ['model', 'questions', 'state']);
  assert.equal(data.state, 'tin vui');
  assert.deepEqual(Object.keys(data.questions), ['emotion', 'intensity', 'uncertain']);
  assert.doesNotMatch(String(options?.body), /private|test-only/);
});

test('invalid Jev responses and missing keys fail closed', async t => {
  let payload: unknown;
  const network = t.mock.method(globalThis, 'fetch', async () => Response.json(payload));
  await assert.rejects(assess('hi', { ...jev, jevKey: '' }, signal));
  assert.equal(network.mock.callCount(), 0);
  for (const broken of [
    { uncertain: { type: 'noul', noul: -1 } },
    { intensity: { type: 'score', score: 4.1 } },
    { emotion: { type: 'noul', choice: 'joy' } },
    { emotion: null },
  ]) {
    payload = { answers: { ...answers, ...broken } };
    await assert.rejects(assess('hi', jev, signal), /Jev/);
  }
});

test('malformed local decisions never become emotional state', async t => {
  let content: string;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: { content } }));
  for (const broken of [
    { emotion: 'constructor' }, { intensity: 0.5 }, { intensity: '1' },
    { uncertain: 'false' }, { extra: 'field' },
  ]) {
    content = JSON.stringify({ ...good, ...broken });
    await assert.rejects(assess('hi', config, signal), /Ollama/);
  }
  content = 'not JSON';
  await assert.rejects(assess('hi', config, signal), /Ollama/);
});

test('no retry, redirect, or leak on provider failure; aborted signal stops calls', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => new Response('private', { status: 429 }));
  await assert.rejects(assess('private', jev, signal), error => !String(error).includes('private'));
  await assert.rejects(assess('hi', jev, AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(network.mock.callCount(), 1);
  assert.equal(network.mock.calls[0]!.arguments[1]?.redirect, 'error');
});

test('rules handle common negations and diacritics', async () => {
  for (const [text, expected] of [
    ['mình chưa hoàn thành', 'concern'], ['Khong thanh cong', 'concern'],
    ['không buồn', 'calm'], ['Khong buon, chi hoi met thoi', 'concern'],
    ['Toi lam duoc roi!', 'joy'],
  ]) {
    const result = await assess(text!, { ...config, provider: 'rules' }, signal);
    assert.equal(result.emotion, expected);
  }
});

test('rules distinguish Mây’s reactions to shared, personal and social events', async () => {
  const cases = [
    ['Mình rất vui', 'joy'], ['Bà mình qua đời', 'sadness'], ['Minh bi bat nat', 'anger'],
    ['Đang gặp nguy hiểm', 'fear'], ['Không ngờ!', 'surprise'], ['Đồ ăn bị thiu', 'disgust'],
    ['Tại sao?', 'curiosity'], ['Cam on May', 'affection'], ['Dự án bị hủy', 'disappointment'],
    ['Chung ta da hoan thanh', 'pride'], ['Bạn làm mình tổn thương', 'guilt'],
    ['Mây gọi nhầm tên rồi', 'embarrassment'], ['An toàn rồi', 'relief'],
    ['Sắp ra mắt', 'excitement'], ['Mình buồn lắm', 'concern'], ['Lỗi lặp đi lặp lại', 'frustration'],
    ['Vui lòng xem giúp', 'calm'],
  ] as const;
  for (const [text, expected] of cases) {
    const result = await assess(text, { ...config, provider: 'rules' }, signal);
    assert.equal(result.emotion, expected, text);
  }
});

test('negation, conflict, uncertainty and intensity remain distinct', async () => {
  const rule = (text: string) => assess(text, { ...config, provider: 'rules' }, signal);
  for (const message of ['Khong con thay buon', 'Không thất vọng', 'I am not worried', 'Chẳng hề bất ngờ']) {
    assert.equal((await rule(message)).emotion, 'calm', message);
  }
  assert.equal((await rule('Mình vừa vui vừa buồn')).uncertain, true);
  assert.deepEqual(await rule('Co le minh rat vui'), { emotion: 'joy', intensity: 3, uncertain: true });
  assert.deepEqual(await rule('Minh hoi vui'), { emotion: 'joy', intensity: 1, uncertain: false });
});
