import { readPolicy } from './policy.ts';
import { readPersonality } from './personality.ts';
import type { Provider } from './decision.ts';

function integer(key: string, value: string | undefined, base: number, min: number, max: number) {
  const n = Number(value ?? base);
  if (!Number.isInteger(n) || n < min || n > max) throw Error(`${key} phải nằm trong khoảng ${min}–${max}.`);
  return n;
}

function localName(name: string) {
  if (!/^[a-z\d][a-z\d._:/-]{0,127}$/i.test(name) || /cloud/i.test(name)) {
    throw Error('Chọn tên model local trong ollama list, ví dụ qwen3.5:4b.');
  }
  return name;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  if (env.MEMORY_EXTRACTOR && !['rules','chat'].includes(env.MEMORY_EXTRACTOR)) {
    throw Error('MEMORY_EXTRACTOR phải là rules hoặc chat.');
  }
  if (env.EMBEDDING_DEVICE && !['auto','cpu'].includes(env.EMBEDDING_DEVICE)) {
    throw Error('EMBEDDING_DEVICE phải là auto hoặc cpu.');
  }
  const provider = env.DECISION_PROVIDER ?? 'ollama';
  if (provider !== 'ollama' && provider !== 'rules' && provider !== 'jev' && provider !== 'systemone') {
    throw Error('DECISION_PROVIDER phải là ollama, systemone, rules hoặc jev.');
  }
  const jevKey = env.JEV_API_KEY?.trim() ?? '';
  if (provider === 'jev' && !jevKey) throw Error('Hãy đặt JEV_API_KEY hoặc đổi DECISION_PROVIDER thành ollama.');
  const url = new URL(env.OLLAMA_URL || 'http://127.0.0.1:11434');
  if (url.protocol !== 'http:' || !['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw Error('OLLAMA_URL cần trỏ tới Ollama trên máy này, ví dụ http://127.0.0.1:11434.');
  }
  const model = localName(env.CHAT_MODEL || 'qwen3.5:4b');
  const decisionModel = localName(env.DECISION_MODEL || (provider === 'systemone' ? 'tev1:0.8b' : model));
  return {
    personality: readPersonality(),
    policy: readPolicy(),
    model, decisionModel,
    retrievalTimeout: integer('RETRIEVAL_TIMEOUT_MS', env.RETRIEVAL_TIMEOUT_MS, 5000, 500, 60000),
    embeddingCpu: env.EMBEDDING_DEVICE === 'cpu',
    embeddingModel: env.EMBEDDING_MODEL ? localName(env.EMBEDDING_MODEL) : '',
    classifyMemory: env.MEMORY_EXTRACTOR === 'chat',
    provider: provider as Provider, jevKey, ollamaUrl: url.origin,
    numCtx: integer('NUM_CTX', env.NUM_CTX, 4096, 4096, 65536),
    port: integer('PORT', env.PORT, 3210, 1024, 65535),
    dailyLimit: integer('JEV_DAILY_LIMIT', env.JEV_DAILY_LIMIT, 20, 0, 10000),
  };
}
export type Config = ReturnType<typeof readConfig>;
