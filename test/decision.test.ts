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
  assert.deepEqual(await assess('tin vui', extra, signal, 'private prior message'), good);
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

test('rules distinguish good news, teasing, refusal and self-doubt in anh/em chat', async () => {
  const rule = (text: string, previous?: string) => assess(text, { ...config, provider: 'rules' }, signal, previous);
  const news = 'Anh vừa làm được một chuyện cực kỳ tuyệt vời';
  assert.deepEqual(await rule(news), { emotion: 'joy', intensity: 3, uncertain: false });
  const teasing = 'Thôi, không kể đâu :))';
  assert.equal((await rule(teasing, news)).emotion, 'curiosity');
  assert.equal((await rule(teasing, 'Anh không vui')).emotion, 'calm');
  assert.equal((await rule('Anh không kể đâu', news)).emotion, 'calm');
  for (const text of ['Anh mệt', 'Anh thay minh phien phuc', 'Anh buồn', 'Em mệt quá']) {
    assert.equal((await rule(text, news)).emotion, 'concern', text);
  }
  for (const text of ['Anh không mệt', 'Anh không buồn', 'Anh chẳng thấy mình phiền phức']) {
    assert.equal((await rule(text, news)).emotion, 'calm', text);
  }
  assert.notEqual((await rule('Anh không làm được chuyện gì tuyệt vời')).emotion, 'joy');
});

test('local System One uses Tev1 with extra local questions, local context and no key', async t => {
  const local = { ...config, provider: 'systemone', decisionModel: 'tev1' } as const;
  const network = t.mock.method(globalThis, 'fetch', async () => Response.json({ answers }));
  assert.deepEqual(await assess('new', local, signal, 'earlier'), good);
  await assess('new', jev, signal, 'earlier');
  const [url, options] = network.mock.calls[0]!.arguments;
  assert.equal(url, config.ollamaUrl + '/v1/systemone');
  assert.equal(options?.method, 'POST');
  assert.equal(options?.redirect, 'error');
  assert.equal(new Headers(options?.headers).has('Authorization'), false);
  const body = JSON.parse(String(options?.body));
  const external = JSON.parse(String(network.mock.calls[1]!.arguments[1]?.body));
  assert.equal(body.model, 'tev1');
  assert.equal(external.state, 'new');
  const {intent,claim,playful,...shared}=body.questions;
  assert.deepEqual(shared, external.questions);
  assert.deepEqual([intent.type,claim.type,playful.type],['choice','choice','noul']);
  assert.deepEqual(Object.values(JSON.parse(body.state)), ['earlier', 'new']);
  assert.doesNotMatch(String(options?.body), /test-only/);
});

test('Ollama local chat also receives the previous user text as data', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ message: { content: JSON.stringify(good) } }));
  await assess('new', config, signal, 'earlier');
  const body = JSON.parse(String(network.mock.calls[0]!.arguments[1]?.body));
  assert.deepEqual(Object.values(JSON.parse(body.messages[1].content)), ['earlier', 'new']);
});

test('local System One rejects malformed responses without retrying through Jev', async t => {
  const local = { ...config, provider: 'systemone', jevKey: '' } as const;
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ answers: { ...answers, intensity: { type: 'score', score: 5 } } }));
  await assert.rejects(assess('new', local, signal), /Ollama/);
  assert.equal(network.mock.callCount(), 1);
  assert.equal(network.mock.calls[0]!.arguments[0], config.ollamaUrl + '/v1/systemone');
});

test('lost work beats ironic praise, with negated loss and later recovery kept distinct', async () => {
  const rule = (text: string) => assess(text, { ...config, provider: 'rules' }, signal);
  for (const text of ['Tuyệt vời thật, cả tuần làm việc mất sạch vì quên lưu.',
    'Hay qua, anh xoa nham thu muc roi.', 'Tuyệt, mất file rồi, lại không khôi phục được.']) {
    assert.equal((await rule(text)).emotion, 'disappointment');
  }
  assert.equal((await rule('Tuyệt vời, lần này anh không quên lưu.')).emotion, 'joy');
  assert.equal((await rule('Anh xóa nhầm nhưng đã khôi phục được rồi.')).emotion,'relief');
});
