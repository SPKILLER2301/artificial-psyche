import { fold, isWritingRequest, refusesTopic, type Voice } from './voice.ts';
import { lookup, releases, validQuery } from './wiki.ts';

export type Search = {
  provider: 'wiki'|'steam';
  query: string;
  reason: 'requested'|'fact'|'recent'|'interest'|'uncertain';
};
export type Article = Awaited<ReturnType<typeof lookup>>['articles'][number];
export type Evidence = Search & {
  articles: Article[];
  accessed: string;
  status: 'live'|'saved'|'empty'|'failed';
};

const request = /^(?:(?:em|may|ban) )?(?:(?:oi|co the|hay|thu|giup anh|giup minh|len mang|len internet|len web|tu) )*(?:tim kiem|tim hieu|tra cuu|tim|tra(?! loi)|search|google|kiem tra)(?: (?:tren mang|tren internet|tren wikipedia|google|giup|ho|cho|dum|anh|minh|toi|thong tin|ve|thu|xem))*(?= |$)/;
const fact = /^(?:(?:em|may|ban) )?(?:co )?(?:biet gi ve|biet ve|biet|cho anh biet ve|cho minh biet ve|giai thich ve|ke anh nghe ve|ke cho anh nghe ve|ai la|the nao la|ai sang tac|ai phat minh ra|ai phat minh|ai sang lap|ai viet|nguon goc cua|lich su cua|thu do cua) /;
const blocked = /\b(?:mat khau|password|dien thoai|dia chi|email|cccd|so the|ma pin|tai khoan|ten that|ho ten|ngay sinh|token|api key|otp|vi tri|nha anh|nha toi|benh cua|tinh duc|nsfw|rieng tu|bi mat|tin nhan|ky uc|lich su chat)\b/;
const personal = /\b(?:anh|em|toi|minh|ban|may|tui|nha|cua toi|cua anh|cua em|nguoi yeu|meo cua|chung ta)\b/;
const gameFeed = /\b(?:game|tro choi)\b.*\b(?:moi ra|moi phat hanh|moi nhat|moi tren steam|moi gan day|nao moi|vua ra|vua phat hanh)\b/;

export function publicQuery(query: string) {
  return validQuery(query) && !blocked.test(fold(query)) && !/\b[a-z0-9_-]{24,}\b/i.test(query);
}

// Keep original Vietnamese spelling when stripping an accent-insensitive prefix.
function strip(input:string, pattern:RegExp) {
  const match = fold(input).match(pattern);
  return match ? input.split(' ').slice(match[0].trim().split(' ').length).join(' ') : input;
}

export function planSearch(input: string): Search | undefined {
  const original = input.normalize('NFC').trim().replace(/\s+/g,' ').replace(/[?!.…]+$/,'').trim();
  const words = fold(original);
  if (input.length>220 || /[\r\n@"“”:\/\\]/.test(input) || blocked.test(words) || refusesTopic(words)
    || /\b(?:dung|khong|ko|khoi|ngung|thoi|bo qua|offline|ngoai tuyen|chi lang nghe|khong can mang|khong can tra)\b/.test(words.replace(/ (?:khong|ko)$/,''))) return;
  if (/^(?:trà|tim anh|tim em|tim mình) /iu.test(original)) return;
  const explicit = request.test(words);
  if (gameFeed.test(words) && (explicit || /\b(?:co|nao|biet|gi|goi y)\b/.test(words) || input.includes('?'))) {
    return {provider:'steam',query:'Game mới trên Steam',reason:'recent'};
  }
  if (!explicit && !fact.test(words) && isWritingRequest(input)) return;
  const suffix = / (?:la (?:gi|ai)|nam o dau|o dau|ra doi khi nao|sinh nam nao|cao bao nhieu|la nhu the nao)(?: (?:vay|the|nhi|a|em|anh))*$/;
  const interest = /^(?:anh|minh|toi) (?:rat )?(?:thich|me|muon hoc) (?:tu |tap |choi |dan )*/;
  const stem = strip(original,/^(?:em oi|may oi|ban oi) /);
  const reason = explicit ? 'requested' : suffix.test(words) || fact.test(fold(stem)) ? 'fact'
    : interest.test(words) && !input.includes('?') ? 'interest' : undefined;
  if (!reason) {
    // A local draft gets the first attempt on open questions. Never send that draft,
    // the whole question or a model-generated query to a remote service.
    if (!/\b(?:vi sao|tai sao|khi nao|bao nhieu|the nao|bao lau|nam nao|o dau)\b/.test(words)
      || /\b(?:cua anh|cua em|cua toi|cua minh|chung ta|anh met|anh buon|dung tra|khong can)\b/.test(words)) return;
    const tokens = original.split(' ');
    const normalized = words.split(' ');
    for (const term of subjects) {
      const length=term.split(' ').length;
      const start=normalized.findIndex((_,i)=>normalized.slice(i,i+length).join(' ')===term);
      if (start<0) continue;
      const query=tokens.slice(start,start+length).join(' ');
      if (publicQuery(query)) return {provider:'wiki',query,reason:'uncertain'};
    }
    return;
  }
  let query = strip(stem,explicit ? request : reason==='interest' ? interest : fact);
  const polite = / (?:duoc khong|khong|ko|di|nhe|nha|nhi|voi|giup anh|giup minh|tren mang|tren wikipedia|tren internet)$/;
  for (const pattern of [polite,polite,suffix]) {
    const tail = fold(query).match(pattern)?.[0];
    if (tail) query = query.split(' ').slice(0,-tail.trim().split(' ').length).join(' ');
  }
  const q = fold(query);
  if (!publicQuery(query) || query.split(' ').length>12 || (personal.test(q) && !/^(?:nhat ban|may tinh|may bay)$/.test(q))
    || /^(?:gi|sao|ai|ten|khong|ko|cai nay|cai do|chuyen do|chuyen nay|the|lam gi|cach|co|giup|gi do|tin tuc|thong tin)$/.test(q)) return;
  // Suggestions are local and only about recognized public interests.
  if (reason==='interest' && !/^(?:piano|guitar|anime|co vua|nhac jazz|bong da|nhiep anh|thien van hoc)$/.test(q)) return;
  return {provider:'wiki',query,reason};
}

const subjects = 'piano;duong cam;guitar;co vua;anime;nhac jazz;sao hoa;mat trang;he mat troi;lo den;tri tue nhan tao;thien van hoc;quang hop;bong da;nhiep anh;minecraft;vietnam;viet nam;ha noi;nhat ban;tokyo;chopin;beethoven;mozart;chatgpt;ollama;photosynthesis;einstein;isaac newton;bach;tu truong;nhat thuc;nguyet thuc;trai dat;sao moc;mat troi;he ngan ha;everest;ma sat;hoa hoc;vat ly;may tinh;may bay;dong dat;song than;cau vong;thuy trieu;nuoc phap;paris;han quoc;seoul;hue;da nang;bitcoin;bluetooth;linux;youtube;sao kim;sao tho'.split(';');

export function uncertainAnswer(answer:string) {
  return /\b(?:khong (?:ro|biet|chac|nho ro|the xac minh|co (?:du )?thong tin)|chua (?:ro|biet|chac|xac minh)|thieu (?:du kien|thong tin)|can (?:tra cuu|kiem tra lai))\b/.test(fold(answer));
}

export function maySearchAutomatically(plan: Search) {
  if (plan.provider==='steam') return true;
  if (plan.reason==='interest') return false;
  // Unfamiliar names, long phrases and ambiguous topics need a preview.
  return subjects.includes(fold(plan.query));
}

export async function research(plan: Search, signal: AbortSignal): Promise<Evidence> {
  signal.throwIfAborted();
  try {
    const data = plan.provider==='steam' ? await releases(signal) : await lookup(plan.query,signal);
    signal.throwIfAborted();
    return {...plan,...data,status:data.articles.length?'live':'empty'};
  } catch {
    signal.throwIfAborted();
    return {...plan,status:'failed',articles:[],accessed:new Date().toISOString()};
  }
}

export function sourceReply(data: Evidence, voice: Voice) {
  const me = voice==='tsundere'?'Em':'Mình';
  const provider = data.provider==='steam'?'Steam':'Wikipedia';
  if (data.status==='failed') return me+' chưa kết nối được với '+provider+' nên chưa xác minh được. Thử tra lại sau nhé.';
  if (!data.articles.length) return me+' chưa tìm được trích đoạn phù hợp trên '+provider+'. Thử một tên cụ thể hơn nhé.';
  if (data.provider==='steam') return 'Trong mục game mới của Steam, '+me.toLowerCase()+' thấy '+
    data.articles.map((a,i)=>a.title+' ['+(i+1)+']').join(', ')+'.';
  return (data.status==='saved'?'Theo trích đoạn đã lưu':'Theo Wikipedia')+', '+data.articles[0]!.extract+' [1]';
}
