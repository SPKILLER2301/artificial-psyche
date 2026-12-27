import type { Plan } from './emotion.ts';
import { fold, type Voice } from './voice.ts';

// Only the user's own short disclosure can open this window. A reaction
// predicted for Mây (or an old note) is not evidence about the user.
export type Continuity = {
  mode: 'listen' | 'stay' | 'clarify' | 'retract' | 'taste';
  feeling?: 'buồn' | 'mệt' | 'cô đơn' | 'nản';
  since: number;
  depth: number;
};
const plain = (s:string) => fold(s).replace(/[^a-z0-9]+/g,' ').trim();
const clarification = /^(?:ha|la sao|y (?:em|may|ban) la (?:sao|gi)|(?:em |may |ban )?(?:dang )?noi gi|lien quan gi|nghia la sao)(?: the| vay| co| nhi| a)*$/;
const challenge = /^(?:(?:anh|minh|toi) (?:co )?(?:noi|bao|ke) (?:the |vay |vay hoi )?(?:bao gio|luc nao|hoi nao)|(?:sao |tai sao )?(?:em |may |ban )?(?:cu )?lap lai(?: mai)?(?: the| vay)?|em hieu sai roi)$/;
const disclosure = /^(?:(?:hom nay|luc nay|tu nhien|gio) )?(?:(?:anh|minh|toi|tui) )?(?:cam thay |thay |dang |hoi |rat |van |kha )*(buon|met|co don|nan)(?: qua| lam| that| ghe| ti| mot chut| thoi| a)*$/;
const vague = /^(?:(?:anh|minh|toi|tui) )?(?:cung |van |hoi |thay )?(?:chan|nan|the|vay|khong biet|chang biet|kho noi|uh|um|u|uk|haiz+)(?: qua| the| vay| lam| nua| nhi| a| thoi| ma)*$/;
const preference = /\b(?:anh|ban) (?:rat |cuc ky |cung |von |da |tung |co )*(?:thich|me|yeu thich)\b/;

export function continuity(text:string, previous:Plan|null, at:number, lastReply?:string):Continuity|undefined {
  const s=plain(text);
  if (asksMusicTaste(text)) return {mode:'taste',since:at,depth:0};
  const match = !/[?？]/.test(text) && disclosure.exec(s);
  if (match) {
    const feeling=({buon:'buồn',met:'mệt','co don':'cô đơn',nan:'nản'} as const)[match[1] as 'buon'|'met'|'co don'|'nan'];
    return {mode:'listen',feeling,since:at,depth:0};
  }
  const old=previous?.continuity;
  const active=old?.feeling && at>=old.since && at-old.since<15*60_000 && old.depth<2;
  if (active && vague.test(s)) return {...old,mode:'stay',depth:old.depth+1};
  const dispute=challenge.test(s);
  if (!dispute && !clarification.test(s)) return;
  const mode=dispute || (lastReply && preference.test(plain(lastReply)) && previous?.action==='Gợi chuyện')
    ? 'retract' : 'clarify';
  return active ? {...old,mode,depth:old.depth+1} : {mode,since:at,depth:0};
}

export function guide(c:Continuity,allowQuestion=false) {
  if (c.mode==='taste') return 'Chỉ nêu gu nghe nhạc đã được người nhắn xác nhận. Chơi nhạc cụ không cho biết gu nghe nhạc.';
  const reminder=c.feeling?'Người nhắn vừa nói thấy '+c.feeling+'. ':'';
  const action=c.mode==='retract'?'Nhận mình có thể đã hiểu sai hoặc nói lặp. Rút lại suy diễn, không bịa lời người nhắn.'
    : c.mode==='clarify'?'Giải nghĩa câu ngay trước của Mây bằng lời khác, dễ hiểu hơn. Nếu thiếu câu đó, nói rõ chưa biết người nhắn hỏi đoạn nào.'
    : c.mode==='stay'?'Tiếp tục lắng nghe. Đừng chỉ gọi tên cảm xúc lần nữa. Có thể họ vẫn thấy như trên hoặc chỉ đang chán. Đừng đoán chắc hay chuyển đề tài.'
    :'Thể hiện sự quan tâm bằng lời của mình. Đón nhận cảm giác đó thật tự nhiên, không nhắc lại nguyên câu hoặc đoán lý do.';
  return reminder+action+' Tối đa hai câu ngắn. '+(allowQuestion?'Có thể hỏi một lần xem người nhắn có muốn kể thêm không. ':'Không hỏi. ')+'Không khuyên, gợi hoạt động, gán sở thích hoặc thêm đuôi xã giao.';
}

// Token overlap catches omitted fillers and small edits without loading
// another model. Negation and explicit requests to repeat are significant.
export function nearCopy(a:string,b:string) {
  const tokens=(s:string)=>new Set(plain(s).replace(/(?: anh nhe| ban nhe| anh oi| nhe| nha)$/,'').split(' '));
  const x=tokens(a),y=tokens(b);
  if (['khong','chua','chang','dung'].some(w=>x.has(w)!==y.has(w))) return false;
  const overlap=[...x].filter(w=>y.has(w)).length;
  return overlap>=3 && 2*overlap/(x.size+y.size)>=0.8;
}

export function continuityIssue(c:Continuity,answer:string,prior:string,allowQuestion=false) {
  const s=plain(answer);
  if (c.mode==='clarify' && /^(?:anh|ban) (?:dang |hoi )?(?:buon|met|co don|nan|chan) (?:em|minh) (?:hieu|biet)(?: roi)?$/.test(s)) return 'Chưa giải thích lời vừa nói.';
  if ((c.mode==='stay'||c.mode==='clarify') && /^(?:em|minh) (?:hieu|thay|biet|nghe)(?: roi)? (?:anh|ban) (?:dang |hoi |con )?(?:buon|met|co don|nan|chan)(?: roi| lam)*$/.test(s)) return 'Chỉ nhắc lại cảm xúc.';
  if (!s || s.split(' ').length>44) return 'Câu rỗng hoặc quá 44 từ.';
  if (/[?？]/.test(answer)) {
    const invitation=/(?:^|[.!…,])\s*(?:anh|ban) (?:co )?muon (?:ke|noi|tam su|chia se)(?: them)?(?: (?:cho |voi )?(?:em|minh)(?: nghe)?)?(?: mot chut)? (?:khong|ko)\s*[?？]$/.test(fold(answer).trim());
    if (!allowQuestion || !invitation || /[?？].*[?？]/s.test(answer)) return 'Hỏi thêm khi đang lắng nghe.';
  }
  if (nearCopy(answer,prior) || s===plain(prior)) return 'Lặp câu trả lời trước.';
  if (/\b(?:khien em lo lang|em co the noi cho em|nghe cho vui|chao anh|chao ban)\b/.test(s)) return 'Lời chào hoặc đùa lệch mạch.';
  if (preference.test(s) || /\b(?:anh|ban) (?:da |tung |vua )?(?:bao|ke|noi) (?:la |rang )?(?:anh |ban )?(?:rat )?thich\b/.test(s)) return 'Gán sở thích khi thiếu căn cứ.';
  if (c.mode==='retract') return /\b(?:nham|xin loi|sai|doan|suy dien|voi vang|lap|lac de|qua loi|rut lai|khong chac)\b/.test(s)?undefined:'Chưa nhận khả năng hiểu sai.';
  if (/\b(?:ho tro|san sang giup|bat ke dieu gi|chi viet loi thoai|nguoi nhan)\b/.test(s)) return 'Lời hỗ trợ chung chung hoặc nhắc chỉ dẫn.';
  if (c.mode!=='clarify' && /\b(?:xin loi|lam anh lo|loi cua em|em cung met|neu can|neu anh can|anh noi met|em chi lang nghe)\b/.test(s)) return 'Xin lỗi hoặc tự suy diễn khi đang nghe.';
  if (c.feeling && /\b(?:hay thu|nen|hay la|di choi|nghe nhac|choi game|xem phim|ke chuyen|doi chu de|vui len|dung buon)\b/.test(s)) return 'Khuyên hoặc đổi chủ đề quá sớm.';
}

export function backup(c:Continuity,voice:Voice,prior:string) {
  const [me,you]=voice==='tsundere'?['Em','anh']:['Mình','bạn'];
  if (c.mode==='retract') return me+' xin lỗi, có lẽ '+me.toLowerCase()+' hiểu sai ý '+you+' rồi.';
  if (c.mode==='clarify') return c.feeling? 'Ý '+me.toLowerCase()+' là '+you+' cứ kể theo nhịp của mình, không cần vội.'
    : me+' chưa rõ '+you+' muốn hỏi lại đoạn nào.';
  const first=me+' đang nghe '+you+' đây.';
  const next='Cứ từ từ thôi, '+me.toLowerCase()+' vẫn ở đây mà.';
  return (c.mode==='stay' && !nearCopy(next,prior)) || nearCopy(first,prior) ? next : first;
}

// Playing an instrument, an assistant suggestion and a listening preference
// are different facts. Only accept an explicit, short, first-person statement.
export function asksMusicTaste(text:string) {
  return /^(?:(?:em|may|ban) (?:co |con )?(?:biet|nho) )?(?:anh|minh|toi) (?:rat )?thich (?:nghe )?(?:the loai |loai |dong )?nhac (?:gi|nao)(?: nhat)?(?: (?:em|ban|may) (?:co |con )?(?:biet|nho))?(?: khong| ko| a)?$/.test(plain(text));
}

export function musicTaste(history:readonly {role:string;content:string}[],saved:string[],voice:Voice) {
  const [me,you]=voice==='tsundere'?['Em','anh']:['Mình','bạn'];
  const unknown=me+' chưa biết gu nghe nhạc của '+you+' đâu.';
  const statements=[...history.filter(m=>m.role==='user').map(m=>m.content).reverse(),...saved];
  for (const text of statements) {
    const s=plain(text);
    if (/\b(?:dua day|dua thoi|gion thoi|khong con thich|het thich|khong thich nhac|dung nho|quen di)\b/.test(s)) return unknown;
    if (/[?？"“\n]/.test(text) || asksMusicTaste(text)) continue;
    const words=text.normalize('NFC').replace(/[.!…]+$/,'').trim().split(/\s+/);
    const parts=/^(?:anh|minh|toi) (?:rat )?(?:thich|me) (?:nghe )?nhac (.+)$/.exec(s);
    if (!parts || !/^[a-z0-9]+(?: [a-z0-9]+){0,2}$/.test(parts[1]!)
      || /\b(?:khong|hay|gi|nao|cua|anh|em|ma|lam|nhe|cho|vi|nhung|neu|giup|va|thi|hon)\b/.test(parts[1]!)) continue;
    const genre=words.slice(-parts[1]!.split(' ').length).join(' ');
    if (/^[\p{L}0-9 ]{1,36}$/u.test(genre)) return me+' nhớ '+you+' từng nói thích nhạc '+genre+'.';
  }
  return unknown;
}
