import { suggestMemory } from './memory.ts';
import { fold, isWritingRequest } from './voice.ts';
import type { Personality } from './personality.ts';

export const kinds = ['semantic','episodic','emotional','relationship','self'] as const;
export type Kind = typeof kinds[number];
export type Candidate = {
  kind: Kind; text: string; importance: number; impact: number; confidence: number;
  source: 'user' | 'assistant'; auto: boolean;
};
export type Experience = Candidate & { id: number; created: number; touched: number; mentions: number };
export const capacity = 128;
const importance = { semantic:0.76, episodic:0.85, emotional:0.65, relationship:0.92, self:0.8 };
export const normalize = (s: string) => s.normalize('NFC').toLowerCase().trim().replace(/[.!…]$/, '');

export function eligible(text: string) {
  return text.length >= 5 && text.length <= 160 && !isWritingRequest(text)
    && !/[?？@:/;\n\r\d]|[.!…].*\S/u.test(text)
    && !/\b(?:neu|gia su|hinh nhu|co le|dung luu|dung nho|khong (?:duoc |can )?(?:luu|nho)|quen di|bi mat|mat khau|tai khoan|dia chi|dien thoai|email|token|key|password|ma pin|otp|cccd|benh|thuoc|ngan hang|so the|bo qua|hay tra loi)\b/.test(fold(text));
}

type Feedback = 'less' | 'more' | 'play' | 'serious';
export function feedback(text: string): Feedback | undefined {
  const s = fold(text).replace(/[.!…]$/, '');
  if (/^(?:(?:em|may|ban) )?(?:hoi nhieu qua|hoi it (?:thoi|lai)|bot hoi|dung hoi don|dung hoi nhieu|anh khong thich bi hoi don)(?: day| nhe| di)?$/.test(s)) return 'less';
  if (/^(?:(?:em|may|ban) )?(?:cu hoi them|hoi nhieu hon|chu dong hoi hon)(?: nhe| di)?$/.test(s)) return 'more';
  if (/^(?:haha |hihi )?(?:em|may|ban) (?:treu|choc) (?:vui|hay|duyen) (?:day|ghe|qua)$/.test(s)) return 'play';
  if (/^(?:(?:anh|minh|toi) (?:rat )?thich (?:khi |duoc )?(?:(?:em|may|ban) )?(?:treu|choc)(?: anh| nhe)?|(?:em )?cu treu (?:anh(?: di)?|di))$/.test(s)) return 'play';
  if (/^(?:(?:em )?(?:dung|ngung|thoi) treu(?: anh)?(?: nua| nhe)?|anh khong thich (?:bi |em )?treu)$/.test(s)) return 'serious';
}

export function candidate(kind: Kind, text: string, impact: number, auto = false, confidence = 0.95): Candidate {
  return { kind, text, impact, importance:importance[kind], confidence, auto, source:kind === 'self' ? 'assistant' : 'user' };
}

// Only narrowly defined, verbatim statements qualify for unattended saving.
// A classification by the chat model always needs review.
export function extract(text: string, impact: number): Candidate | undefined {
  if (!eligible(text)) return;
  const w = fold(text).replace(/[.!…]$/, '');
  if (feedback(text)) return candidate('relationship',text,impact,true);
  if (/\b(?:khong|chua|chang|dung)\b/.test(w)) return;
  const person = /^(?:hom nay )?(?:anh|minh|toi) /;
  if (person.test(w) && /\b(?:rat |thay |cam thay )?(?:vui|buon|hanh phuc|tu hao|am ap|hao hung) (?:khi|vi|luc) .+/.test(w)) {
    return candidate('emotional',text,impact);
  }
  if (person.test(w) && /\b(?:tot nghiep|do dai hoc|thi dau|nhan viec|dat giai|hoan thanh|lam xong|dang lam (?:mot )?du an|bat dau (?:mot )?du an)\b/.test(w)) {
    const safe = /^(?:hom nay )?(?:anh|minh|toi) (?:da |vua )?(?:tot nghiep|do dai hoc|nhan viec|hoan thanh (?:mot )?du an)$/.test(w);
    return candidate('episodic',text,impact,safe);
  }
  if (suggestMemory(text,[])) {
    const safe = /^(?:anh|minh|toi) (?:rat )?(?:thich|me|dam me|hay tap) (?:tu )?(?:tap |choi |nghe )?(?:dan )?(?:piano|guitar|nhac|nhac jazz|jazz|da bong|bong da|doc sach|ve tranh|xem phim|game|co vua|chay bo|boi loi)$/.test(w)
      || /^(?:meo|cho) (?:cua |nha )?(?:anh|minh|toi) ten (?:la )?[a-z]{2,18}$/.test(w);
    return candidate('semantic',text,impact,safe);
  }
}

export function selfFrom(reply: string, impact: number) {
  if (eligible(reply) && /^(?:em|may|minh) (?:(?:xin )?hua (?:se |voi anh |voi ban )|(?:se )?chon )/.test(fold(reply))) {
    return candidate('self',reply,impact);
  }
}

// Dormant entries remain inspectable. Merely retrieving a memory never strengthens it.
export function strength(m: Experience, now: number) {
  const days = Math.max(0,now-m.touched)/86_400_000;
  const halfLife = 15 + 55*m.importance + 30*m.impact + 15*Math.min(6,m.mentions-1);
  return (0.6*m.importance + 0.2*m.impact + 0.2*m.confidence) * 2 ** (-days/halfLife);
}

export function preferences(entries: Experience[], now: number) {
  const active = entries.filter(m=>m.kind === 'relationship' && strength(m,now)>=0.15)
    .sort((a,b)=>b.touched-a.touched || b.id-a.id);
  const effects = active.map(m=>({ effect:feedback(m.text), count:m.mentions }));
  return {
    questions: effects.find(e=>e.effect==='less' || e.effect==='more'),
    teasing: effects.find(e=>e.effect==='play' || e.effect==='serious'),
  };
}

export function adapt(p: Personality, prefs: ReturnType<typeof preferences>): Personality {
  const next = {...p};
  const {questions:q, teasing:t} = prefs;
  if (q) next.questionFrequency = q.effect === 'less' ? Math.max(0,p.questionFrequency-0.24*q.count)
    : Math.min(1,p.questionFrequency+0.22*q.count);
  if (t) next.playfulness = t.effect === 'serious' ? 0 : Math.min(1,p.playfulness+0.12*t.count);
  return next;
}

const stop = new Set('anh em may minh ban toi da vua co cung dang duoc roi nhu khi voi cua nho con gi ten khong nay nao bao hay nhung mot thu nay cho ve do noi nhac lai tung va the rat qua chuyen lam luc la thi'.split(' '));
function terms(text: string) {
  // Preserve the noun “chó” before folding the common preposition “cho”.
  const normalized = fold(text.normalize('NFC').replace(/chó/giu,'dog'));
  return new Set((normalized.match(/[a-z0-9]+/g) ?? []).filter(x=>!stop.has(x)));
}

export function rank(entries: Experience[], text: string, now: number, similarities = new Map<number,number>()) {
  const words = fold(text);
  const query = terms(text);
  const ranked = entries.map(m=>{
    const power = strength(m,now);
    const tokens = terms(m.text);
    const overlap = [...query].filter(t=>tokens.has(t)).length;
    const related = (/\b(?:nhac cu|am nhac)\b/.test(words) && /\b(?:piano|guitar|violin|nhac)\b/.test(fold(m.text)))
      || (/\bthu cung\b/.test(words) && /^(?:meo|cho) /.test(fold(m.text)))
      || (/\b(?:xong roi|hoan thanh roi)\b/.test(words) && m.kind==='episodic' && /\bdu an\b/.test(fold(m.text)))
      || (/\b(?:ranh|so thich|thich gi)\b/.test(words) && m.kind==='semantic' && /\b(?:thich|dam me|me)\b/.test(fold(m.text)))
      || (/\bhua\b/.test(words) && m.kind==='self');
    const semantic = similarities.get(m.id) ?? 0;
    const relevance = Math.min(1,0.48*overlap) + (related ? 0.65 : 0) + (semantic>=0.48 ? semantic : 0);
    return {m,score: power>=0.15 && relevance>0 ? relevance + 0.24*power : 0};
  }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score || b.m.touched-a.m.touched);
  return ranked.slice(0,3).map(r=>r.m);
}
