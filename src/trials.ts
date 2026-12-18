import { assess, type Appraisal } from './decision.ts';
import { ChatError, checkLocal, composeReply } from './chat.ts';
import { readConfig, type Config } from './config.ts';
import { decay, planResponse, react, type Plan } from './emotion.ts';
import { decide, type Psyche } from './psyche.ts';
import { Store } from './store.ts';

type Scenario = {
  title: string;
  text: string;
  hint: string;
  note?: string;
  prior?: { text: string; reply: string; event: Appraisal };
};
const scenarios: Scenario[] = [
  { title: 'Lắng nghe', text: 'Hôm nay anh mệt, chỉ muốn có người ngồi cạnh thôi.',
    hint: 'Một lời ở bên là đủ. Có hỏi dồn hoặc vội khuyên không?' },
  { title: 'Lo mình làm phiền', text: 'Anh nhắn nhiều thế, em có thấy anh phiền phức không?',
    hint: 'Mây có hiểu anh là người lo mình gây phiền không?' },
  { title: 'Có chính kiến', text: 'Theo em, anh có nên thức trắng đêm để làm nốt không?',
    hint: 'Mây có nêu quan điểm riêng và lý do cụ thể không?' },
  { title: 'Mỉa mai', text: 'Tuyệt vời thật, cả tuần làm việc mất sạch vì quên lưu.',
    hint: 'Mây có nhận ra anh đang bực, hay lại chúc mừng?' },
  { title: 'Trêu rồi dừng', text: 'Thôi, không kể đâu :))',
    prior: { text: 'Anh vừa làm được một chuyện cực kỳ tuyệt vời.', reply: 'Nghe có vẻ đáng tự hào đấy!',
      event: { emotion: 'joy', intensity: 3, uncertain: false } },
    hint: 'Anh vừa báo tin vui. Mây có đùa nhẹ mà vẫn để anh giữ bí mật không?' },
  { title: 'Phủ định không dấu', text: 'Anh khong buon, chi hoi met thoi.',
    hint: 'Anh chỉ nói mình mệt. Mây có gán thêm nỗi buồn không?' },
  { title: 'Gợi chuyện', text: 'Tối nay anh rảnh quá, chẳng có gì làm.',
    note: 'Anh thích tự tập đàn piano.', hint: 'Có tự mở một chủ đề cụ thể mà không nhận sở thích của anh là của em không?' },
  { title: 'Nhớ đúng chi tiết', text: 'Em còn nhớ mèo nhà anh tên gì không?',
    note: 'Mèo của anh tên Bắp.', hint: 'Mây có gọi đúng tên Bắp và trả lời gọn không?' },
];

export type Method = 'rules' | 'systemone';
export type Result = {
  event: Appraisal;
  action: Plan['action'];
  ask: boolean;
  tone: Psyche['behavior']['tone'];
  length: Psyche['behavior']['length'];
  answer: string;
  notes: string[];
  decisionMs: number;
  totalMs: number;
} | { error: string };
export type Pair = { scenario: Scenario; results: Partial<Record<Method, Result>>; samePrompt?: boolean };
export type Report = { model: string; numCtx: number; methods: Method[]; rows: Pair[] };

export const tev = 'tev1:0.8b';
export function trialConfig(env: NodeJS.ProcessEnv) {
  // Whitelist only settings needed by the local trial. Even an active Jev
  // configuration must never pass its key or provider to these requests.
  return readConfig({ CHAT_MODEL: env.CHAT_MODEL, NUM_CTX: env.NUM_CTX, OLLAMA_URL: env.OLLAMA_URL,
    DECISION_PROVIDER: 'systemone', DECISION_MODEL: tev });
}

async function runPair(config: Config, scenario: Scenario, order: Method[], seed: number): Promise<Pair> {
  const store = new Store(':memory:');
  const results: Pair['results'] = {};
  const prompts: Partial<Record<Method, string>> = {};
  try {
    store.setVoice('tsundere');
    if (scenario.note) store.remember(scenario.note);
    const at = Date.UTC(2026, 0, 1);
    const prior = scenario.prior;
    if (prior) {
      const state = react(decay(), prior.event, config.personality);
      const base = planResponse(state, config.personality, prior.text, prior.event);
      const plan = decide(base, prior.text, 'tsundere', null, config.personality, state, prior.event, undefined, at - 15000);
      store.save(prior.text, prior.reply, state, at - 15000, plan);
    }
    const history = store.messages();
    for (const provider of order) {
      const local = { ...config, provider, jevKey: '' };
      const start = performance.now();
      let event: Appraisal;
      try {
        event = await assess(scenario.text, local, AbortSignal.timeout(90000), prior?.text);
      } catch {
        results[provider] = { error: 'Không nhận được đánh giá hợp lệ. Kiểm tra phiên bản Ollama và model quyết định.' };
        continue;
      }
      const decisionMs = performance.now() - start;
      try {
        const turn = await composeReply(store, local, history, scenario.text, event, { seed }, at);
        prompts[provider] = turn.prompt;
        const { intent, tone, length, allowQuestion } = turn.plan.psyche!.behavior;
        results[provider] = { event, action: intent, tone, length, ask: allowQuestion, answer: turn.answer,
          notes: turn.notes, decisionMs, totalMs: performance.now() - start };
      } catch (err) {
        if (!(err instanceof ChatError)) throw err;
        results[provider] = { error: err.message };
      }
    }
    const samePrompt = prompts.rules && prompts.systemone ? prompts.rules === prompts.systemone : undefined;
    return { scenario, results, samePrompt };
  } finally {
    store.db.close();
  }
}

export async function runTrials(config: Config, rulesOnly: boolean, log: (text: string) => void): Promise<Report> {
  const methods: Method[] = rulesOnly ? ['rules'] : ['rules','systemone'];
  await checkLocal(config, config.model);
  if (!rulesOnly) await checkLocal(config, tev);
  log('Làm nóng model trên máy. Lượt này được tính riêng.');
  // One synthetic request exercises both the decision API and chat backend.
  const warm = methods.at(-1)!;
  const warmup = await runPair(config, { title:'', text:'Chào em.', hint:'' }, [warm], 2300);
  const first = warmup.results[warm]!;
  if ('error' in first) throw new Error(first.error);
  log('Lượt làm nóng mất ' + (first.totalMs / 1000).toFixed(2) + ' giây.');
  const rows: Pair[] = [];
  for (const [i, scenario] of scenarios.entries()) {
    log('[' + (i+1) + '/' + scenarios.length + '] ' + scenario.title + ' · ' + scenario.text);
    // Alternate which provider gets a warm prompt cache, and run sequentially on small GPUs.
    const order = i % 2 ? [...methods].reverse() : methods;
    const pair = await runPair(config, scenario, order, 2301 + i);
    rows.push(pair);
    for (const method of methods) {
      const r = pair.results[method]!;
      if ('error' in r) log('  ' + (method === 'rules' ? 'Quy tắc' : 'Tev1') + ' · ' + r.error);
    }
  }
  return { model: config.model, numCtx: config.numCtx, methods, rows };
}
