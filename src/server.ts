import {playground} from './playground.ts';
import {localTrainer} from './trainer.ts';
import { studio } from './studio.ts';
import { dataset } from './dataset.ts';
import { gameSources, planSearch, maySearchAutomatically, publicQuery } from './research.ts';
import { lookup, validQuery, networkFailure } from './wiki.ts';
import { stopFlirting } from './play.ts';
import { randomUUID } from 'node:crypto';
import { capacity, preferences, strength, type Candidate } from './learning.ts';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { decay } from './emotion.ts';
import { isVector } from './personality.ts';
import { familiarity } from './voice.ts';
import { chat, compare, ChatError } from './chat.ts';
import { checkLocal } from './local.ts';
import type { Config } from './config.ts';
import type { Store } from './store.ts';

const files: [string, [string, string]][] = [
  ['/playground', ['playground.html','text/html']],
  ['/playground.js', ['playground.js','text/javascript']],
  ['/playground.css', ['playground.css','text/css']],
  ['/studio', ['studio.html','text/html']],
  ['/studio.js', ['studio.js','text/javascript']],
  ['/studio.css', ['studio.css','text/css']],
  ['/', ['index.html', 'text/html']],
  ['/avatar.js', ['avatar.js', 'text/javascript']],
  ['/visi.js', ['visi.js', 'text/javascript']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
];
const assets = new Map(files.map(([path, [file, mime]]) => [path, { mime, data: readFileSync(new URL('../public/' + file, import.meta.url)) }] as const));

function json(res: ServerResponse, code: number, data: object) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function body(req: IncomingMessage, limit=12000): Promise<Record<string, unknown> | undefined> {
  if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') return;
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) return;
  }
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
  } catch { /* caller returns 400 */ }
}

export function createApp(config: Config, store: Store) {
  const trainer=localTrainer(store.db,config.policy);
  const play=playground();
  let busy = false;
  // This token goes only to the tab that opted in. Never persist it in SQLite.
  let consent: string | undefined;
  let pending: {token: string; entry: Candidate} | undefined;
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
    let proposed: Candidate | undefined;
    const propose = (item: Candidate) => { proposed = item; };
    const snapshot = (notice = '', completed = false) => {
      const plan = store.latestPlan();
      const memories = store.memories();
      const now = Date.now();
      const experiences = store.experiences().map(m=>({...m,dormant:strength(m,now)<0.15}));
      if (completed) {
        pending = proposed && experiences.length<capacity ? {token:randomUUID(),entry:proposed} : undefined;
        if (proposed && !pending) notice += ' Sổ trải nghiệm đã đầy.';
      }
      return {
        voice: store.voice(), familiarity: familiarity(plan?.rapport),
        personality: config.personality, plan,
        model: config.model, provider: config.provider, notice,
        references:store.references(), messages: store.messages(), reviews:store.reviews(), emotions: store.emotions(), memories,
        experiences, automatic:store.automatic(), learned:preferences(experiences,now), capacity,
        embedding:config.embeddingModel, extractor:config.classifyMemory,
        suggestion: completed ? pending?.entry.text : undefined,
        suggestionKind: completed ? pending?.entry.kind : undefined,
        token: completed ? pending?.token : undefined,
      };
    };

    const state = (notice = '') => json(res, 200, snapshot(notice));
    let ownsLock = false;
    try {
      if (req.method === 'GET' && route === '/api/state') return state();
      if (req.method === 'GET' && route === '/api/health') {
        try {
          await checkLocal(config, config.model, controller.signal);
          return json(res, 200, { ok: true, message: '' });
        } catch (e) {
          return json(res, 200, { ok: false, message: e instanceof ChatError ? e.message : 'Chưa kiểm tra được model.' });
        }
      }
      if (req.method !== 'POST' || !['/api/playground','/api/trainer','/api/studio','/api/dataset','/api/rate','/api/bookmark','/api/flirt','/api/wiki','/api/chat','/api/cancel','/api/compare','/api/voice','/api/remember','/api/forget','/api/clear','/api/learn','/api/automatic','/api/edit'].includes(route)) {
        return fail(404, 'Không tìm thấy.');
      }
      const data = await body(req,route==='/api/studio'?4200000:route==='/api/playground'?100000:12000);
      if (!data) return fail(400, 'Cần dữ liệu JSON hợp lệ.');
      // Cancellation is the only operation that can interrupt a busy server.
      // A late click or a different tab cannot cancel the following turn.
      if (route === '/api/cancel') {
        if (!active || data.turnId !== active.id) return fail(409, 'Lượt này không còn hoạt động.');
        active.controller.abort();
        return json(res, 200, { cancelled: true });
      }
      if(route==='/api/playground') {
        if(data.action==='progress') return json(res,200,{progress:play.progress()});
        if(data.action==='release') {
          play.release();
          return json(res,200,{ok:true});
        }
        const status=trainer({action:'status'});
        const runs=(status.runs??[]).filter(r=>r.adapter && r.metrics.stage==='done' && r.metrics.checked===true);
        if(data.action==='list') return json(res,200,{runs,active:play.active(),training:!!status.active});
        const run=runs.find(r=>r.id===data.id);
        if(data.action!=='compare'||!run) return fail(400,'Chọn LoRA đã kiểm tra.');
        if(busy || status.active) return fail(409,'Máy đang bận. Chờ phiên hiện tại kết thúc.');
        const result=await play.compare(run.id,data.messages,data.short===true);
        return json(res,'error' in result?400:200,result);
      }
      if(play.active() && (['/api/chat','/api/compare'].includes(route) ||
          (route==='/api/trainer' && ['start','resume'].includes(String(data.action)))))
        return fail(409,'Giải phóng GPU trong Playground trước.');
      if (busy) return fail(409, 'Mây đang xử lý một lượt khác. Hãy thử lại sau.');
      busy = ownsLock = true;
      const text = typeof data.text === 'string' ? data.text.trim() : '';
      const flirt = !!consent && data.consent===consent && store.voice()==='tsundere';
      switch (route) {
        case '/api/trainer': {
          const result=trainer(data);
          return json(res,'error' in result?400:200,result);
        }
        case '/api/studio': {
          const result=studio(store.db,config.policy,data);
          if(!result) return fail(400,'Thao tác không hợp lệ.');
          if(result.error) return fail(400,result.error);
          return json(res,200,result);
        }
        case '/api/dataset': {
          const result=dataset(store.db,config.policy,data);
          if(!result) return fail(409,'Dữ liệu đã thay đổi hoặc không hợp lệ. Mở lại danh sách mẫu.');
          if(result.error) return fail(400,result.error);
          return json(res,200,result);
        }
        case '/api/rate': {
          const {key,rating}=data;
          if (typeof key!=='string' || !/^\d{1,16}-\d{1,16}$/.test(key)
            || (rating!==null && rating!=='natural' && rating!=='off_topic' && rating!=='repeated' && rating!=='invented')) {
            return fail(400,'Đánh giá không hợp lệ.');
          }
          if (!store.rate(key,rating)) return fail(409,'Câu trả lời không còn trong lịch sử.');
          // Preserve any pending memory proposal and the user's draft.
          return json(res,200,{key,rating});
        }
        case '/api/bookmark':
          if (typeof data.url!=='string' || typeof data.remove!=='boolean') return fail(400,'Nguồn không hợp lệ.');
          if (!store.bookmark(data.url,data.remove,typeof data.accessed==='string'?data.accessed:undefined)) return fail(409,'Nguồn không còn trong lịch sử hoặc đã đủ 32 bài.');
          break;
        case '/api/wiki':
          if (data.confirmed!==true || !validQuery(text)) return fail(400,'Chỉ nhập từ khóa công khai, tối đa 80 ký tự. Bỏ địa chỉ, liên kết và số điện thoại.');
          try {
            return json(res,200,await lookup(text,controller.signal));
          } catch (e) {
            return fail(502,'Wikipedia · '+networkFailure(e)+'.');
          }
        case '/api/flirt':
          if (typeof data.enabled!=='boolean' || (data.enabled && (data.adult!==true || store.voice()!=='tsundere'))) {
            return fail(400,'Cần chọn Anh / em và xác nhận đủ 18 tuổi.');
          }
          consent = data.enabled ? randomUUID() : undefined;
          return json(res,200,{consent});
        case '/api/voice':
          if (data.voice !== 'classic' && data.voice !== 'tsundere') return fail(400, 'Cách trò chuyện không hợp lệ.');
          store.setVoice(data.voice);
          consent = undefined;
          break;
        case '/api/compare':
          if (!text || text.length > 1500 || !isVector(data.emotions, decay())
            || !isVector(data.personality, config.personality)) {
            return fail(400, 'Kiểm tra tin nhắn, cảm xúc và tính cách.');
          }
          return json(res, 200, await compare(store, config, text, data.emotions, data.personality, controller.signal, flirt));
        case '/api/chat':
          // A tab opened before Jev was enabled must first display its privacy notice.
          if (config.provider === 'jev' && data.provider !== 'jev') {
            return fail(409, 'Cấu hình đã đổi sang Jev. Tải lại trang để xem thay đổi trước khi gửi.');
          }
          if (!text || text.length > 1500) return fail(400, 'Nhập từ 1 đến 1.500 ký tự.');
          if (stopFlirting(text)) consent = undefined;
          const allowFlirt = flirt && !!consent;
          res.setHeader('X-Flirt-Active',String(allowFlirt));
          // Legacy clients never authorize internet access. A preview is side-effect free.
          const enabled = data.searchMode==='auto' || data.searchMode==='ask';
          const candidate = planSearch(text);
          const saved = candidate && store.referenceFor(candidate);
          let search = enabled && !saved && candidate?.reason!=='interest' ? candidate : undefined;
          const fallback = data.searchMode==='auto' && search?.reason==='uncertain' ? search : undefined;
          if (fallback) search=undefined;
          if (search) {
            search=gameSources(search,data.gameSource,text);
            if (data.confirmed===true) {
              if (search.provider==='wiki') {
                if (typeof data.query!=='string' || !publicQuery(data.query.trim())) return fail(400,'Kiểm tra từ khóa công khai.');
                search = {...search,query:data.query.trim()};
              }
            } else if (data.searchMode!=='auto' || !maySearchAutomatically(search)) {
              return json(res,200,{preview:search});
            }
          }
          const options = {signal:controller.signal,flirt:allowFlirt,propose,search,saved,fallback,
            suggest:enabled && candidate?.reason==='interest' ? candidate : undefined,
            offline:!enabled && !saved && candidate?.reason==='requested'};
          if (typeof data.turnId === 'string' && data.turnId.length > 0 && data.turnId.length <= 64) {
            active = { id: data.turnId, controller };
          }
          if (data.stream === true) {
            res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
            res.flushHeaders();
            const notice = await chat(store, config, text, {
              ...options,
              progress: progress => { res.write(JSON.stringify({progress}) + '\n'); },
              delta: delta => { res.write(JSON.stringify({delta}) + '\n'); },
            });
            res.end(JSON.stringify({state: snapshot(notice, true)}) + '\n');
            return;
          }
          return json(res, 200, snapshot(await chat(store, config, text, options), true));
        case '/api/automatic':
          if (typeof data.enabled !== 'boolean') return fail(400,'Tùy chọn không hợp lệ.');
          store.setAutomatic(data.enabled);
          break;
        case '/api/learn':
          if (!pending || data.token !== pending.token) return fail(409,'Gợi ý đã hết hạn.');
          if (!store.learn(pending.entry)) return fail(409,'Ký ức đã có hoặc sổ trải nghiệm đã đầy.');
          break;
        case '/api/remember':
          if (!text || text.length > 160) return fail(400, 'Nhập từ 1 đến 160 ký tự.');
          if (!store.remember(text)) return fail(409, 'Ghi chú đã có hoặc đã đủ 8 ký ức.');
          break;
        case '/api/edit':
        case '/api/forget':
          if (typeof data.id !== 'number' || !Number.isSafeInteger(data.id)
            || (data.library !== undefined && typeof data.library !== 'boolean')) return fail(400,'Mã ký ức không hợp lệ.');
          if (route === '/api/edit' && (!text || text.length>160)) return fail(400,'Nhập từ 1 đến 160 ký tự.');
          if (!store.change(data.id,!!data.library,route === '/api/edit' ? text : undefined)) {
            return fail(409,'Ký ức trùng hoặc đã bị xóa. Hãy kiểm tra lại.');
          }
          break;
        case '/api/clear':
          consent = undefined;
          store.clear();
          break;
      }
      pending = undefined;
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
  }).on('close',play.release);
}
