import { suggestMemory } from './memory.ts';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { decay } from './emotion.ts';
import { isVector } from './personality.ts';
import { familiarity } from './voice.ts';
import { chat, compare, ChatError } from './chat.ts';
import type { Config } from './config.ts';
import type { Store } from './store.ts';

const files: [string, [string, string]][] = [
  ['/', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
];
const assets = new Map(files.map(([path, [file, mime]]) => [path, { mime, data: readFileSync(new URL('../public/' + file, import.meta.url)) }] as const));

function json(res: ServerResponse, code: number, data: object) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function body(req: IncomingMessage): Promise<Record<string, unknown> | undefined> {
  if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') return;
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 12000) return;
  }
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
  } catch { /* caller returns 400 */ }
}

export function createApp(config: Config, store: Store) {
  let busy = false;
  let active: { id: string; controller: AbortController } | undefined;
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const controller = new AbortController();
    res.on('close', () => { if (!res.writableEnded) controller.abort(); });
    const fail = (code: number, error: string) => {
      if (res.destroyed) return;
      if (res.headersSent) res.end(JSON.stringify({error}) + '\n');
      else json(res, code, {error});
    };
    const host = req.headers.host;
    const origin = req.headers.origin;
    if (![ '127.0.0.1:' + req.socket.localPort, 'localhost:' + req.socket.localPort ].includes(host ?? '')
      || (origin !== undefined && origin !== 'http://' + host)
      || (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))) {
      return fail(403, 'Chỉ truy cập từ máy này.');
    }
    const route = req.url ?? '';
    const asset = assets.get(route);
    if (req.method === 'GET' && asset) {
      res.writeHead(200, { 'Content-Type': asset.mime + '; charset=utf-8' });
      res.end(asset.data);
      return;
    }
    const snapshot = (notice = '', source?: string) => {
      const plan = store.latestPlan();
      const memories = store.memories();
      return {
        voice: store.voice(), familiarity: familiarity(plan?.rapport),
        personality: config.personality, plan,
        model: config.model, provider: config.provider, notice,
        messages: store.messages(), emotions: store.emotions(), memories,
        suggestion: source && suggestMemory(source, memories),
      };
    };

    const state = (notice = '') => json(res, 200, snapshot(notice));
    let ownsLock = false;
    try {
      if (req.method === 'GET' && route === '/api/state') return state();
      if (req.method !== 'POST' || !['/api/chat','/api/cancel','/api/compare','/api/voice','/api/remember','/api/forget','/api/clear'].includes(route)) {
        return fail(404, 'Không tìm thấy.');
      }
      const data = await body(req);
      if (!data) return fail(400, 'Cần dữ liệu JSON hợp lệ.');
      // Cancellation is the only operation that can interrupt a busy server.
      // A late click or a different tab cannot cancel the following turn.
      if (route === '/api/cancel') {
        if (!active || data.turnId !== active.id) return fail(409, 'Lượt này không còn hoạt động.');
        active.controller.abort();
        return json(res, 200, { cancelled: true });
      }
      if (busy) return fail(409, 'Mây đang xử lý một lượt khác. Hãy thử lại sau.');
      busy = ownsLock = true;
      const text = typeof data.text === 'string' ? data.text.trim() : '';
      switch (route) {
        case '/api/voice':
          if (data.voice !== 'classic' && data.voice !== 'tsundere') return fail(400, 'Cách trò chuyện không hợp lệ.');
          store.setVoice(data.voice);
          break;
        case '/api/compare':
          if (!text || text.length > 1500 || !isVector(data.emotions, decay())
            || !isVector(data.personality, config.personality)) {
            return fail(400, 'Kiểm tra tin nhắn, cảm xúc và tính cách.');
          }
          return json(res, 200, await compare(store, config, text, data.emotions, data.personality, controller.signal));
        case '/api/chat':
          // A tab opened before Jev was enabled must first display its privacy notice.
          if (config.provider === 'jev' && data.provider !== 'jev') {
            return fail(409, 'Cấu hình đã đổi sang Jev. Tải lại trang để xem thay đổi trước khi gửi.');
          }
          if (!text || text.length > 1500) return fail(400, 'Nhập từ 1 đến 1.500 ký tự.');
          if (typeof data.turnId === 'string' && data.turnId.length > 0 && data.turnId.length <= 64) {
            active = { id: data.turnId, controller };
          }
          if (data.stream === true) {
            res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
            res.flushHeaders();
            const notice = await chat(store, config, text, {
              signal: controller.signal,
              delta: delta => { res.write(JSON.stringify({delta}) + '\n'); },
            });
            res.end(JSON.stringify({state: snapshot(notice, text)}) + '\n');
            return;
          }
          return json(res, 200, snapshot(await chat(store, config, text, { signal: controller.signal }), text));
        case '/api/remember':
          if (!text || text.length > 160) return fail(400, 'Nhập từ 1 đến 160 ký tự.');
          if (!store.remember(text)) return fail(409, 'Ghi chú đã có hoặc đã đủ 8 ký ức.');
          break;
        case '/api/forget':
          if (typeof data.id !== 'number' || !Number.isSafeInteger(data.id)) return fail(400, 'Mã ký ức không hợp lệ.');
          store.forget(data.id);
          break;
        case '/api/clear':
          store.clear();
          break;
      }
      state();
    } catch (err) {
      if (controller.signal.aborted) return fail(409, 'Đã dừng. Lượt này chưa được lưu.');
      if (err instanceof ChatError) return fail(502, err.message);
      fail(500, 'Lỗi xử lý dữ liệu. Kiểm tra dung lượng và quyền ghi của thư mục data.');
    } finally {
      if (ownsLock) {
        active = undefined;
        busy = false;
      }
    }
  });
}
