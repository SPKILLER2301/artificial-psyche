import { inventedEpisode } from './cognition.ts';
import type { Plan } from './emotion.ts';
import { fold, type Voice } from './voice.ts';
import { jokingCorrection } from './play.ts';
import { referenceFacts } from './dialogue.ts';

// These two narrow, stable corrections are grounded in bundled notes. A model
// cannot invent extra details, and the browser never prefetches a citation.
export function correction(plan:Plan,voice:Voice) {
  const key=plan.dialogue?.reference;
  if (!key) return;
  const note=referenceFacts[key];
  const opener=key==='sleep'
    ? (voice==='tsundere'?'Ít quá anh ạ. ':'Ngủ từng ấy mỗi ngày là quá ít. ')
    : (voice==='tsundere' && (plan.cognition?.signals.humor??0)>0.3?'Chỗ này em không theo phe anh đâu. ':'Trái Đất không phẳng đâu. ');
  return opener+note.fact;
}

type Retry = {instruction:string; backup:string};
export function replyIssue(answer:string,plan:Plan,voice:Voice): Retry|undefined {
  const s=fold(answer);
  const focus=plan.character?.situation;
  const me=voice==='classic'?'Mình':'Em';
  if (plan.dialogue?.intent==='opinion' && plan.action==='Nêu quan điểm riêng') {
    const agrees=/\b(?:dong y|dung roi|dung vay|anh dung|ban dung|rat hop ly|qua hop ly|cung nghi|chinh xac|anh noi dung|ban noi dung)\b/.test(s.replace(/\b(?:khong|chua|chang) (?:the )?(?:dong y|chinh xac|hoan toan dong y)\b/g,''));
    const unverified=plan.dialogue.stance==='check';
    if ((agrees && (unverified || !/\b(?:vi|boi|do|neu|khi|nhung|giup)\b/.test(s)))
      || (unverified && /\b(?:da tra|da kiem chung|se thu|da kiem tra|cu lam theo)\b/.test(s))) {
      return {instruction:'Không tán thành theo quán tính. Nói rõ căn cứ còn thiếu hoặc đưa một lý do độc lập. Đừng nhận đã tra cứu.',
        backup:me+' chưa có đủ căn cứ để đồng ý với nhận định đó.'};
    }
  }
  if (plan.character?.soloPractice && /[?？]/.test(s)
    && /\b(?:tap rieng|tap mot minh|tu tap hay|tap chung|tap cung|cung (?:tap|luyen)|co (?:ai|nguoi) (?:cung|tap))\b/.test(s)) {
    return {instruction:'Anh đã nói tự tập. Chỉ hỏi về chi tiết anh thích tập nhất.',
      backup:plan.ask?'Lúc tự tập, đoạn nào khiến anh cứ muốn thử lại nhất?':'Tự tập thì thích nhất là được chọn nhịp riêng.'};
  }
  if (focus==='Kể chuyện đi chơi' && (/\b(?:can nhac lai|chao anh|chuc anh|hanh phuc|khoanh khac dang nho|hen ho|nguoi yeu|ghen|em nho khong|cam anh|chi duoc)\b/.test(s)
    || /\banh (?:da |co |tung )?(?:noi|ke) (?:cho )?em (?:nghe )?(?:chuyen |viec )?(?:do|nay|ay) (?:chua|khong)\b/.test(s)
    || plan.ask!==/[?？]/.test(s))) {
    return {instruction:'Chỉ nói về buổi đi chơi, bỏ lời chúc và suy đoán quan hệ.',
      backup:plan.ask?'Hai người chọn chỗ nào đi chơi thế anh?':'À, hôm nay anh có bạn đi cùng rồi.'};
  }
  if (focus==='Đính chính lời đùa' && plan.expression?.strategy==='banter'
    && /^(?:vang|da|u|um|em)[, ]+(?:em )?(?:da )?hieu roi(?: anh)?[!. ]*$/.test(s)) {
    return {instruction:'Đáp lại lời trêu bằng một câu vui về việc suýt tin anh.',backup:'Xì, suýt nữa thì em tin thật.'};
  }
  if (focus==='Đính chính lời đùa' && (s.split(' ').length>22 || jokingCorrection(answer) || fold(plan.instruction).startsWith(s)
    || /\b(?:dung|ngung|nghiem tuc|xin loi|se khong|chuc anh|co ay|co gai do|em van nho ro khi|em nho lan truoc)\b/.test(s)
    || !/\b(?:dua|gion|treu|choc|mac lua|tin that|biet ngay|tuong that|hieu roi|ra the|het hon|ghe that)\b/.test(s))) {
    return {instruction:'Anh vừa nói mình đùa. Đáp lại lời đùa, đừng xác nhận dừng.',
      backup:plan.action==='Trêu nhẹ'?'Xì, suýt nữa em tin thật đấy.':'À, ra là anh đùa.'};
  }
  if (focus==='Góp ý cá nhân' && (/^toi\b|\bkhong thich (?:gi|dieu gi) o anh ca\b/.test(s)
    || /(?<!khong )\b(?:thich|yeu|quy) (?:tat ca|moi (?:thu|dieu))\b|\banh (?:rat |that |qua )*(?:hoan hao|khong co khuyet diem)\b/.test(s)
    || /[?？]/.test(s) || /\b(?:anh (?:tung |da |cu |luc nao cung |noi |khong |hay |thuong |lam em|khien em)|nhu thuong le|tin tuong nhat|chi can em|chi yeu em|nhat tren doi|bo em|co ay|co gai do|anh co thich|anh bao em|anh khong can)\b/.test(s)
    || s.split(' ').length>28)) {
    return {instruction:'Chỉ nêu giới hạn của chính em. Không bịa lời anh từng nói hoặc đòi độc quyền.',
      backup:plan.character?.recentJoke?'Vụ vừa rồi ấy, em hơi ngại phải đoán xem anh đùa hay nói thật.':'Em chưa thấy điều gì rõ đến mức phải phàn nàn với anh cả.'};
  }
  if (focus==='Hỏi về cảm xúc' && plan.character?.feeling==='jealousy'
    && (!/\bghen\b/.test(s) && !/^khong[, ]+(?:anh a|dau|co dau)[.!… ]*$/.test(s) || s.split(' ').length>28 || /\banh (?:khong |chang |dau co |dang |co |lai |hoi |rat )*ghen\b/.test(s)
      || /\b(?:loi hua|that hua|chuc anh|khong nhac lai cau hoi|noi ve chinh em|anh luon hanh phuc|dung gap|cam anh|chi duoc|chi yeu|phai chon|khong duoc gap|khong duoc di)\b/.test(s))) {
    return {instruction:'Trả lời đúng câu hỏi về ghen trong một câu. Đừng chúc xã giao, trách móc hoặc kiểm soát anh.',
      backup:plan.character?.expression==='Ghen đùa có chừng mực'?'Ghen một tí thôi, anh đừng vội đắc ý.':'Em không ghen đâu.'};
  }
  const subject=plan.character?.subject;
  const missedInstrument=subject && ['guitar','piano'].includes(subject)
    && !s.includes(subject) && !/\b(?:dan|phim|hop am|giai dieu|bai hat|ban nhac|nhip)\b/.test(s);
  const premise=s.match(/\bneu anh (?:da |tung )?(?:thich|choi|hoc|tu tap|tap) (?:dan )?([^,?.!]+)/)?.[1]?.trim();
  const doubtsInterest=subject && !plan.character?.fresh && premise===fold(subject);
  if (subject && (inventedEpisode(answer) || missedInstrument || doubtsInterest || /\b(?:nghe em noi chuyen|em (?:se |muon )?(?:ke|noi) (?:cho anh |chuyen )?ve|chung ta (?:hay |se )?noi ve|bat dau cau chuyen|chu de (?:la|ve))\b/.test(s)
    || s.split(' ').length<5 || (!plan.ask && /[?？]/.test(s)))) {
    const topic=subject;
    const music=topic==='guitar'||topic==='piano';
    const backup=music
      ? (plan.ask?'Nếu chỉ được chơi một bài '+topic+' suốt một năm, anh chọn bài nào?'
        :'Em vừa nghĩ ra một thử thách cho '+topic+' đấy. Thử biến nhạc chuông điện thoại thành một bản tình ca xem.')
      : (plan.ask?'Nếu được quay về một khoảnh khắc trong hôm nay, anh sẽ chọn lúc nào?'
        :'Em vừa nghĩ ra một vụ án. Dấu chân trên cát dừng ngay giữa bãi biển, mà chẳng có dấu chân quay về.');
    return {instruction:'Mở thẳng bằng một giả định cụ thể về '+topic+'. Bỏ câu giới thiệu chủ đề.',backup};
  }
}
