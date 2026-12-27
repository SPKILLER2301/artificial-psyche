import type { Plan } from './emotion.ts';
import type { Personality } from './personality.ts';
import { fold } from './voice.ts';
import { missingPitchRange } from './grounding.ts';
import { uncertainAnswer } from './research.ts';

// Contextual signals, not more persistent personality settings. Never send
// private notes or numerical scores to a search service.
export type Cognition = {
  intent: string;
  confidence: 'Không áp dụng'|'Chưa kiểm chứng'|'Thiếu căn cứ'|'Có trích đoạn'|'Có danh sách game'|'Tài liệu trên máy';
  review: 'Đối chiếu sở thích'|'Bản đầu'|'Đã viết lại'|'Đã lọc câu'|'Dự phòng'|'Trích nguồn'|'Chưa có nguồn'|'Đối chiếu dữ kiện';
  restraint?: 'Đã tạm ngừng trêu'|'Mức đùa thấp hoặc đã lưu yêu cầu ngừng trêu'|'Đang ưu tiên lắng nghe';
  signals: Record<'skepticism'|'humor'|'assertiveness'|'flirtation'|'mischief'|'jealousy'|'awareness'|'curiosity'|'confidence',number>;
};

export function deliberate(plan:Plan,p:Personality,text:string,allowFlirt:boolean,quiet:boolean,noJoke=quiet):Cognition {
  const {relationship:bond,motivation}=plan.psyche!;
  const words=fold(text);
  const serious=quiet || /\b(?:nghiem tuc|dung treu|hoi met|lo lang|anh buon)\b/.test(words);
  const focus=plan.character?.situation;
  const health=plan.dialogue?.claim==='health';
  const check=plan.dialogue?.stance==='check';
  const humor=serious || noJoke || health ? 0 : p.playfulness*(0.5+0.25*bond.comfort+0.25*p.sarcasm);
  const signals={
    skepticism:Math.min(1,(p.honesty+p.restraint+p.independence)/3+(check || health ? 0.12 : 0)),
    humor,
    assertiveness:0.45*p.independence+0.35*p.confidence+0.2*(1-p.agreeableness),
    flirtation:allowFlirt && focus==='Tán tỉnh nhẹ' ? humor*(0.6+0.4*bond.familiarity) : 0,
    mischief:humor*(0.45+0.3*p.sarcasm+0.25*bond.familiarity),
    jealousy:allowFlirt && plan.character?.feeling==='jealousy' && plan.dialogue?.playful
      ? Math.min(0.35,humor*bond.familiarity*p.expressiveness):0,
    awareness:serious ? 1 : (p.empathy+p.sensitivity+p.restraint)/3,
    curiosity:serious ? 0 : 0.65*p.curiosity+0.2*p.initiative+0.15*motivation.explore,
    confidence:check ? Math.min(p.confidence,0.45) : p.confidence,
  };
  // Small models may import a previous mood into an explicit correction.
  if (/\b(?:anh|minh|toi|tui) (?:khong|chang|ko) (?:he |con )?buon\b/.test(words)
    && /\b(?:chi |hoi |dang |rat )met\b/.test(words) && !words.includes('?')) {
    plan.instruction+=' Người nhắn đính chính là chỉ mệt. Chỉ đáp lại sự mệt mỏi trong một câu, không suy diễn tâm trạng từ chuyện cũ.';
  }
  if (focus==='Chia sẻ sở thích') {
    const angle = /\bguitar\b/.test(words) ? 'chuyển hợp âm hoặc điệu đệm'
      : /\bpiano\b/.test(words) ? 'giai điệu hoặc tập hai tay'
      : 'một chi tiết cụ thể của sở thích vừa kể';
    plan.instruction=(plan.ask
      ? 'Chỉ hỏi anh về '+angle+'.'
      : 'Chia sẻ một nhận xét cụ thể về '+angle+'. Không đặt câu hỏi.')
      +' Tối đa 24 từ. Chỉ biết anh thích hoạt động này. Chưa biết anh tập bao lâu hay giỏi đến đâu. Bỏ lời khen, không hứa nghe hay xem anh biểu diễn.';
    if (plan.character?.soloPractice) plan.instruction+=' Đã biết anh tự tập. Bỏ câu hỏi tập riêng hay cùng ai.';
    if (signals.mischief>0.4) plan.voiceStyle+=' Có thể đùa về độ khó của hoạt động, tránh đánh giá người tập.';
  }
  if (focus==='Hỏi về cảm xúc' && signals.jealousy>0.12) {
    plan.psyche!.behavior.tone='tinh nghịch';
    plan.voiceStyle='Xưng em, gọi anh. Đùa nhẹ bằng lời, không tả cử chỉ.';
    plan.instruction='Thừa nhận chút ghen đùa trong một câu nhẹ nhàng. Tôn trọng lựa chọn của anh, tuyệt đối không níu kéo hoặc trách móc.';
    plan.character!.expression='Ghen đùa có chừng mực';
  }
  if (plan.action==='Nêu quan điểm riêng' && signals.assertiveness>=0.6) {
    plan.instruction+=' Nêu lý do của riêng mình, tránh tán thành chỉ để làm vui lòng người hỏi.';
  }
  if (signals.flirtation>0.35) plan.voiceStyle+=' Chơi chữ tinh nghịch, tránh nói lời yêu chung chung.';
  if (signals.awareness===1 && !focus && plan.action==='Lắng nghe và chia sẻ') {
    plan.voiceStyle+=' Chừa khoảng lặng. Không tự trách hoặc đoán thêm chuyện.';
  }
  const restraint=plan.rapport?.pauseTeasing?'Đã tạm ngừng trêu'
    :p.playfulness<0.3?'Mức đùa thấp hoặc đã lưu yêu cầu ngừng trêu'
    :serious?'Đang ưu tiên lắng nghe':undefined;
  return {...(restraint && {restraint}),intent:focus??plan.action,confidence:'Không áp dụng',review:'Bản đầu',signals};
}

// A topic starter gets a subject, not a record of recent events.
export function inventedEpisode(answer:string) {
  return /\banh (?:vua|moi|da tung|hom qua|moi day) (?:moi )?(?:xem|doc|nghe|gap|mua|di|choi|tap|gui|dang)\b/.test(fold(answer).replace(/\b(?:neu|gia su|tuong tuong|gia nhu) anh\b/g,''));
}

export function unsupportedHabit(answer:string,input:string) {
  const s=fold(answer),given=fold(input);
  if (/\b(?:em|may) (?:van )?nho anh (?:da |tung )?(?:ke|noi|bao)\b/.test(s)) return true;
  const frequency=/\b(?:moi ngay|hang ngay|moi toi|moi sang|hang tuan)\b/;
  return !/[?？]/.test(answer) && !/\b(?:neu|gia su)\b/.test(s)
    && ((frequency.test(s) && !frequency.test(given))
      || (/\b(?:luyen tap|tap|vua) hat\b/.test(s) && !/\bhat\b/.test(given)));
}

export function unsupportedPraise(answer:string) {
  const s=fold(answer);
  return /\b(?:nghe thay (?:giai dieu|tieng dan)|em (?:da |vua )?nghe duoc tieng|em biet anh (?:hay|thuong|luon)|van con dang (?:tim|tap|hoc))\b/.test(s)
    || /\b(?:em nho (?:luc|hoi|lan|khi|luc truoc|truoc day) anh|dac biet la khi anh|anh ay|tien bo|tu hao|hoan hao|em (?:da |tung )?(?:thay|xem) anh (?:tap|choi|dan))\b/.test(s)
    || /\b(?:anh|ban) (?:rat |that |qua |chac |luon |dung la |choi |dan |tap |da |hat |cung |qua la )*(?:gioi|tai nang|xuat sac|chuyen nghiep|sieu|dinh qua|co nang khieu|cham chi|sieng nang|kien tri)\b/.test(s)
    || /\b(?:gioi lam|gioi qua|tai that|that tai|thu thu|nghe anh (?:tu )?(?:choi|dan|hat|luyen tap|tap)|anh (?:choi|dan|hat|tap) (?:guitar |piano |dan guitar |dan piano )?(?:rat )?hay)\b/.test(s);
}

// A short or incomplete explanation can be overconfident even if there is no
// "I don't know". Only already-authorized public topics may cause a lookup.
export function needsVerification(question:string,answer:string,plan:Plan) {
  if (uncertainAnswer(answer) || missingPitchRange(question,answer)) return true;
  const s=fold(answer);
  if (/\b(?:em thich khi anh|anh gioi|em thich nghe anh|em da thay anh|em da nghe anh)\b/.test(s)) return true;
  if ((plan.cognition?.signals.skepticism??0)<0.55) return false;
  const ask=fold(question);
  if (/\b(?:nam nao|bao nhieu|bao lau)\b/.test(ask) && !/\d/.test(s)) return true;
  if (/\b(?:vi sao|tai sao)\b/.test(ask)) {
    const first=s.split(/[.!?]/)[0]!.trim();
    return first.split(' ').length<7 || !/\b(?:vi|do|de|nham|boi|giup|nen|khi|cang)\b/.test(first);
  }
  return false;
}
