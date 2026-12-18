import type { Config } from './config.ts';

export class ChatError extends Error {}

export async function checkLocal(config: Config, model: string, signal?: AbortSignal) {
  try {
    const timeout = AbortSignal.timeout(15000);
    const r = await fetch(config.ollamaUrl + '/api/show', {
      method: 'POST', redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    });
    if (r.status === 404) throw new ChatError('Chưa có model. Hãy chạy ollama pull ' + model);
    if (!r.ok) throw Error();
    const info = await r.json();
    if (info.remote_model || info.remote_host) throw new ChatError('Chỉ dùng model đã tải về máy.');
    if (!info.details) throw Error();
    return String(info.modified_at ?? '');
  } catch (e) {
    if (e instanceof ChatError) throw e;
    throw new ChatError('Chưa kết nối được với Ollama. Hãy mở Ollama rồi thử lại.');
  }
}
