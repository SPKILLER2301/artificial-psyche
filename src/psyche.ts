import { continuity, guide } from './continuity.ts';
import { directExpression, expressionFor } from './expression.ts';
import { interpret } from './dialogue.ts';
import { deliberate } from './cognition.ts';
import { express } from './character.ts';
import type { Message } from './store.ts';
import type { Appraisal } from './decision.ts';
import type { Emotions, Plan } from './emotion.ts';
import type { Personality } from './personality.ts';
import { familiarity, fold, isWritingRequest, nextRapport, stylePlan, type Voice } from './voice.ts';

type Mood = { valence: number; energy: number; at: number };
type Relationship = { trust: number; comfort: number; familiarity: number };
type Motivation = 'care' | 'explore' | 'tease' | 'speakUp' | 'connect' | 'giveSpace';
export type Psyche = {
  mood: Mood;
  relationship: Relationship;
  motivation: Record<Motivation, number>;
  behavior: {
    intent: Plan['action'];
    tone: 'điềm đạm' | 'ấm áp' | 'phấn khởi' | 'nhẹ nhàng' | 'trầm lắng' | 'tinh nghịch' | 'thẳng thắn';
    length: 'một câu' | 'một hai câu' | 'theo yêu cầu';
    allowQuestion: boolean;
  };
};

const clamp = (x: number) => Math.min(1,Math.max(0,x));
const adverse = new Set(['concern','sadness','fear','anger','disappointment','frustration','guilt','disgust']);
const cheerful = new Set(['joy','affection','excitement','relief','pride']);

// Integrate new events only. Reapplying the whole decaying emotion vector
// every turn would let a long series of neutral replies amplify one event.
function advanceMood(old: Mood | undefined, event: Appraisal, p: Personality, at: number): Mood {
  const carry = old ? 2 ** (-Math.max(0,at-old.at) / 10_800_000) : 0;
  const strength = event.intensity / 4 * (event.uncertain ? 0.5 : 1) * (0.6 + 0.4*p.sensitivity);
  const weight = 0.08 + 0.32 * strength;
  const sign = cheerful.has(event.emotion) ? 1 : adverse.has(event.emotion) ? -1 : 0;
  const drive = ['excitement','surprise','curiosity','joy','anger','frustration'].includes(event.emotion)
    ? 1 : ['sadness','disappointment','concern','calm'].includes(event.emotion) ? -1 : 0;
  return {
    valence: (old?.valence ?? 0)*carry*(1-weight) + weight*sign*strength,
    energy: 0.5 + ((old?.energy ?? 0.5)-0.5)*carry*(1-weight) + weight*drive*strength*0.5,
    at,
  };
}

function relationship(previous: Plan | null, plan: Plan, words: string, distinct: boolean): Relationship {
  const old = previous?.psyche?.relationship;
  const level = familiarity(plan.rapport);
  const familiar = level === 'close' ? 1 : level === 'familiar' ? 0.55 : 0.15;
  let trust = old?.trust ?? 0.25;
  let comfort = old?.comfort ?? 0.35;
  if (distinct) {
    if (!/[?？]/.test(words) && /\b(?:anh tin em|minh tin ban|cam on (?:em|may|ban)|em hieu anh|dung y anh)\b/.test(words)) {
      trust += (1-trust)*0.18;
    }
    if (!/[?？]/.test(words) && /\b(?:em hieu sai|em nho sai|ban nho sai|may nham roi)\b/.test(words)) trust *= 0.85;
    if (plan.rapport?.pauseTeasing || /\b(?:khong thoai mai|nghiem tuc di)\b/.test(words)) {
      comfort = Math.min(comfort,0.25);
    } else if ((plan.rapport?.exchanges ?? 0) > (previous?.rapport?.exchanges ?? 0)
      || /\b(?:cu treu|thoai mai|noi chuyen tu nhien)\b/.test(words)) {
      comfort += (1-comfort)*0.2;
    }
  }
  return {trust,comfort,familiarity:familiar};
}

export function decide(base: Plan, text: string, voice: Voice, previous: Plan | null,
  p: Personality, emotions: Emotions, event: Appraisal, priorText: string | undefined, at: number, history: Message[] = [], fewer = false, saved: string[] = [], flirt = false, darkLevel = 0): Plan {
  const plan = stylePlan(base, text, voice, previous, p);
  if (voice === 'tsundere') plan.rapport = nextRapport(previous?.rapport,text,priorText,at);
  else if (previous?.rapport) plan.rapport = previous.rapport;
  const words = fold(text);
  const writing = isWritingRequest(text);
  const mood = advanceMood(previous?.psyche?.mood,event,p,at);
  const bond = relationship(previous,plan,words,!writing && words !== fold(priorText ?? ''));
  const {trust,comfort,familiarity:known} = bond;
  if (!writing) {
    const d=plan.dialogue=interpret(text,plan,event.reading);
    const thread=d.intent!=='boundary' && !d.reference && continuity(text,previous,at,history.at(-1)?.content);
    if (thread) {
      plan.continuity=thread;
      const repair=thread.mode==='clarify' || thread.mode==='retract';
      Object.assign(d,{intent:thread.mode==='taste'?'other':repair?'correction':'sharing',claim:'personal',playful:false,stance:'open'});
      plan.action=repair || thread.mode==='taste'?'Trả lời trực tiếp':'Lắng nghe và chia sẻ';
      plan.ask=(thread.mode==='listen'||thread.mode==='stay') && !fewer && p.questionFrequency>0
        && !/[?？]/.test(history.at(-1)?.content??'') && thread.feeling!=='mệt';
      if (!plan.ask) plan.impulses['Hỏi thêm']=0;
      plan.instruction=guide(thread,plan.ask);
    } else if (d.intent==='opinion' && plan.action!=='Nêu quan điểm riêng') {
      plan.action='Nêu quan điểm riêng';
      plan.ask=false;
      plan.impulses['Hỏi thêm']=0;
      plan.instruction='Đưa ra nhận định độc lập kèm lý do. Không hỏi thêm.';
    }
  }
  const quiet = ['Chỉ lắng nghe','Tôn trọng ý muốn'].includes(plan.action);
  const vulnerable = (!!plan.continuity && plan.continuity.mode!=='taste') || adverse.has(plan.primary) || ['Trấn an','Lắng nghe và chia sẻ'].includes(plan.action)
    || /\b(?:met|kiet suc|lo lang|khong thoai mai|nghiem tuc di)\b/.test(words);
  const cautious = event.uncertain || mood.valence < -0.18;
  const noJoke = !!plan.continuity || quiet || vulnerable || writing || !!plan.rapport?.pauseTeasing || p.playfulness < 0.3;
  const joy = Math.max(emotions.joy,emotions.affection,emotions.excitement);
  const motivation = {
    care: clamp(p.empathy*(0.2 + Math.max(emotions.concern,emotions.sadness,emotions.disappointment)
      + (vulnerable ? 0.38 : 0)) + 0.16*trust),
    explore: quiet || writing ? 0 : clamp(p.curiosity*(emotions.curiosity + 0.3*emotions.surprise + 0.15*mood.energy)),
    tease: noJoke ? 0 : clamp(p.playfulness*(0.28*joy + 0.32*comfort + 0.2*known + 0.2*mood.energy
      + 0.22*mood.valence + (plan.action === 'Trêu nhẹ' ? 0.5 : 0))),
    speakUp: plan.action === 'Nêu quan điểm riêng' ? clamp(0.5*p.independence + 0.25*p.directness + 0.25*trust) : 0,
    connect: quiet || writing ? 0 : clamp(0.3*known + 0.25*trust + 0.25*comfort + 0.2*mood.energy),
    giveSpace: quiet ? 1 : clamp(0.18 + (cautious ? 0.18 : 0) + (vulnerable ? 0.3 : 0) - 0.2*mood.valence),
  };
  const open = !writing && !plan.ask && ['Đáp ngắn gọn','Bày tỏ cảm xúc','Đùa nhẹ'].includes(plan.action)
    && !text.includes('?') && !/\b(?:dung|khoi|khong muon|ngung|tam biet|ngu ngon)\b/.test(words);
  // Only compete on open-ended turns. Explicit needs, questions and boundaries win.
  if (!writing && noJoke && ['Đùa nhẹ','Trêu nhẹ'].includes(plan.action)) {
    plan.action = 'Đáp ngắn gọn';
    plan.instruction = 'Đáp ngắn và nghiêm túc. Không trêu hoặc hỏi thêm.';
  } else if (open && vulnerable && motivation.care >= 0.6) {
    plan.action = 'Lắng nghe và chia sẻ';
    plan.instruction += ' Ghi nhận đúng điều vừa xảy ra, không vội khuyên.';
  } else if (open && !vulnerable && motivation.tease > 0.54 && previous?.action !== 'Trêu nhẹ'
    && /\b(?:anh ve roi|do em|anh gioi|khen anh|lai thang)\b/.test(words)) {
    plan.action = 'Trêu nhẹ';
    plan.instruction = 'Trêu thân tình về điều vừa nghe, chỉ một câu. Không hỏi thêm.';
  } else if (open && !vulnerable && motivation.connect > 0.57 && previous?.action !== 'Gợi chuyện'
    && mood.valence > -0.12 && /\b(?:het viec roi|xong viec roi|co chut thoi gian|cuoi tuan roi)\b/.test(words)) {
    plan.action = 'Gợi chuyện';
    plan.instruction = 'Chủ động nêu một gợi ý cụ thể cho lúc nghỉ. Không hỏi thêm.';
  }
  if (noJoke) plan.impulses['Tinh nghịch'] = 0;
  const brief = quiet || ['Trấn an','Trêu nhẹ'].includes(plan.action);
  const tone: Psyche['behavior']['tone'] = writing ? 'điềm đạm'
    : quiet || vulnerable ? (mood.valence < -0.16 ? 'trầm lắng' : 'nhẹ nhàng')
    : motivation.speakUp > 0.6 ? 'thẳng thắn'
    : ['Trêu nhẹ','Đùa nhẹ'].includes(plan.action) ? 'tinh nghịch'
    : mood.valence > 0.16 && mood.energy > 0.55 ? 'phấn khởi'
    : mood.valence < -0.16 && !cheerful.has(event.emotion) ? 'trầm lắng'
    : trust > 0.45 || joy > 0.32 ? 'ấm áp' : 'điềm đạm';
  const behavior: Psyche['behavior'] = { intent: plan.action, tone, allowQuestion: plan.ask,
    length: writing ? 'theo yêu cầu' : brief ? 'một câu' : 'một hai câu' };
  plan.psyche = { mood, relationship:bond, motivation, behavior };
  if (writing) {
    plan.expression=expressionFor(plan,emotions,p,true);
    return plan;
  }
  // Compile the decision into short instructions. No example dialogue or raw
  // psychological scores are passed to the language model.
  const nuance = quiet ? 'Chừa khoảng lặng.'
    : plan.action === 'Trấn an' ? (motivation.care >= 0.7 ? 'Dịu dàng gỡ nỗi lo cụ thể.' : 'Trấn an trực tiếp, không suy diễn.')
    : plan.action === 'Trêu nhẹ' ? (motivation.explore > 0.38 || event.emotion === 'curiosity' ? 'Để lộ chút tò mò nhưng dừng đúng lúc.' : 'Đáp vui, không đòi kể tiếp.')
    : plan.action === 'Gợi chuyện' ? 'Nêu đích danh một hoạt động hoặc tác phẩm có thật, tránh bịa trải nghiệm.'
    : plan.action === 'Nêu quan điểm riêng' ? (motivation.speakUp > 0.74 ? 'Vào thẳng lý do bất đồng nếu có.' : 'Giữ lập trường, nêu hệ quả cụ thể.')
    : motivation.giveSpace > 0.53 ? 'Giữ giọng chậm, tránh gán cảm xúc cho người nhắn.'
    : motivation.connect > 0.57 ? 'Có thể nhắc một chi tiết chung nếu liên quan.' : '';
  plan.voiceStyle = [plan.voiceStyle, 'Giọng ' + tone + ', ' + behavior.length + '.', nuance].filter(Boolean).join(' ');
  if (voice === 'tsundere' && !plan.continuity) express(plan,text,p,previous,history,fewer,saved,!noJoke && flirt,noJoke ? 0 : darkLevel);
  const d=plan.dialogue!;
  if(plan.character?.subject) d.intent='topic';
  if (d.stance==='check' && plan.action==='Nêu quan điểm riêng') {
    plan.instruction+=' Câu người dùng nói là giả thiết cần kiểm chứng. Nêu điểm chưa chắc. Không mặc nhiên đồng ý, không bịa nguồn hoặc nói đã tra.';
    if (d.claim==='health') plan.instruction+=' Không cổ vũ thói quen có hại hoặc giả vờ chính mình sẽ thử.';
  }
  if (d.playful && !noJoke && !plan.character && d.stance==='open') {
    plan.voiceStyle+=' Có thể đáp dí dỏm. Đừng suy diễn câu trêu thành sự thật.';
  }
  plan.cognition=deliberate(plan,p,text,voice==='tsundere' && !noJoke && flirt,quiet || vulnerable,noJoke);
  if (plan.continuity) plan.cognition.intent=({
    taste:'Nhớ gu nghe nhạc',listen:'Lắng nghe cảm xúc',stay:'Giữ mạch cảm xúc',clarify:'Giải thích câu vừa nói',retract:'Nhận và sửa hiểu lầm',
  })[plan.continuity.mode];
  if (d.stance==='check') plan.cognition.confidence='Chưa kiểm chứng';
  if (d.reference) {
    plan.cognition.confidence='Tài liệu trên máy';
    plan.cognition.review='Đối chiếu dữ kiện';
    plan.cognition.intent='Kiểm tra nhận định';
    plan.instruction='Dùng dữ kiện đã đối chiếu trên máy.';
  }
  plan.expression=expressionFor(plan,emotions,p);
  directExpression(plan);
  return plan;
}
