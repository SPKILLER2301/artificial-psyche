import { chooseScene, direction, type Scene } from './banter.ts';
import { jokingCorrection, playRequest, rejectsBanter } from './play.ts';
import type { Plan } from './emotion.ts';
import type { Personality } from './personality.ts';
import type { Psyche } from './psyche.ts';
import type { Message } from './store.ts';
import { fold, isWritingRequest, refusesTopic } from './voice.ts';

export type CharacterDecision = {
  situation: string;
  expression: string;
  scene?: Scene;
  feeling?: 'jealousy'|'anger';
  drives: Record<string,number>;
  subject?: string;
  fresh?: boolean;
  soloPractice?: boolean;
  recentJoke?: boolean;
};

const interests = ['bí ẩn trong truyện trinh thám', 'tiếng mưa', 'một giả định về du hành thời gian', 'nhạc piano'];
const subjects = ['piano','guitar','cờ vua','nhiếp ảnh','bóng đá','vẽ tranh','truyện trinh thám','làm nhạc'];
const closes = (words: string) => refusesTopic(words) ||
  /\b(?:dung (?:nhac|noi|hoi)|khong muon (?:ban|noi|nhac)|bo qua|doi chu de|chuyen khac|chu de khac)\b/.test(words);
const invites = (s: string) => /\b(?:tu kiem chuyen|kiem (?:chuyen|gi do) (?:gi |de )?noi|goi chuyen|doi chu de|chon chu de|noi (?:chuyen )?gi di|noi chuyen khac|chu de khac|anh (?:dang |hoi )?ranh|chang co gi lam)\b/.test(s);

// Reconstruct open threads from the same local window as chat. Refusal is
// a barrier, not a topic to revisit. Keep only a known subject, never a raw quote.
function topic(history: Message[], words: string, previous: Plan | null, initiative: number, saved: string[]) {
  const blocked = new Set<string>();
  const seen = words + ' ' + history.map(m=>fold(m.content)).join(' ');
  const boundary = closes(words) || history.some(m=>m.role==='user' && closes(fold(m.content)));
  if (!closes(words) && initiative >= 0.4) {
    for (let i=history.length-2; i>=0; i-=2) {
      const user = history[i]!;
      if (user.role !== 'user' || isWritingRequest(user.content)) continue;
      const s = fold(user.content);
      if (closes(s)) break;
      const reply = fold(history[i+1]?.content ?? '');
      for (const subject of subjects) {
        const name = fold(subject);
        if (reply.includes(name) && reply.includes('?')) blocked.add(subject);
        if (!s.includes(name)) continue;
        if (/\b(?:khong|thoi|bo|da xong|xong roi|het thich|hoan thanh)\b/.test(s)) blocked.add(subject);
        if (!blocked.has(subject) && /\banh (?:rat |dang )?(?:thich|tap|hoc|choi|me|muon hoc|tu tap)\b/.test(s)
            && previous?.character?.subject !== subject) return {subject, fresh:false};
        blocked.add(subject);
      }
    }
  }
  if (!boundary && initiative>=0.4) {
    const known = saved.map(fold).filter(s=>/\banh (?:rat )?(?:thich|tap|hoc|choi|me)\b/.test(s) && !/\bkhong\b/.test(s));
    const pick = subjects.find(t=>!blocked.has(t) && previous?.character?.subject!==t && known.some(s=>s.includes(fold(t))));
    if (pick) return {subject:pick,fresh:false};
  }
  const offset = history.filter(m=>m.role==='user' && invites(fold(m.content))).length;
  const choices = interests.slice(offset%interests.length).concat(interests.slice(0,offset%interests.length));
  const subject = choices.find(s=>s!==previous?.character?.subject && !seen.includes(fold(s.split(' ').at(-1)!)))
    ?? 'một câu đố ngắn về thiên nhiên';
  return {subject,fresh:true};
}

type Tone = Psyche['behavior']['tone'];
export function express(plan: Plan, text: string, p: Personality, previous: Plan | null,
  history: Message[], fewer = false, saved: string[] = [], flirt = false, darkLevel = 0) {
  const state = plan.psyche!;
  const words = fold(text);
  if (isWritingRequest(text) || plan.action==='Chỉ lắng nghe' || plan.action==='Tôn trọng ý muốn'
    || plan.action==='Trấn an' || refusesTopic(words)) return;
  const {trust, comfort, familiarity} = state.relationship;
  const drives = {
    'Bộc lộ tình cảm': 0.4*familiarity + 0.3*trust + 0.3*p.expressiveness,
    'Giữ ý': Math.max(0,0.36*p.shyness + 0.32*p.restraint + 0.32*p.pride - 0.25*familiarity),
    'Giữ lập trường': 0.4*p.confidence + 0.35*p.stubbornness + 0.25*(1-p.agreeableness),
    'Mở chủ đề': 0.6*p.initiative + 0.25*comfort + 0.15*p.curiosity,
  };
  const reserved = drives['Giữ ý'] >= drives['Bộc lộ tình cảm'];
  const tease = !plan.rapport?.pauseTeasing && p.playfulness>=0.3 && p.sarcasm>=0.3
    && !/\b(?:nghiem tuc|dung treu|khong thoai mai|anh met|anh buon)\b/.test(words);
  const question = !fewer && !/\b(?:dung|khoi|khong (?:can|muon)) (?:dat cau )?hoi\b/.test(words)
    && !history.at(-1)?.content.includes('?');
  function choose(situation: string, expression: string, tone: Tone, instruction: string,
    action: Plan['action']='Trả lời trực tiếp', ask=false) {
    plan.character = {situation,expression,drives};
    plan.action = action;
    plan.ask = ask;
    plan.impulses['Hỏi thêm'] = ask ? 1 : 0;
    if (!tease || tone !== 'tinh nghịch') {
      plan.impulses['Tinh nghịch'] = 0;
      state.motivation.tease = 0;
    }
    state.behavior = {intent:action,tone,allowQuestion:ask,length:action==='Trêu nhẹ' || action==='Tôn trọng ý muốn' ? 'một câu' : 'một hai câu'};
    plan.voiceStyle = 'Nhắn riêng như bạn bè, giọng ' + tone + '. Chỉ một hai câu ngắn, không tả động tác hay chào xã giao.'
      + (tease ? '' : ' Không trêu.') + (p.honesty>=0.55 ? ' Tránh khen suông và đoán bừa.' : '');
    plan.instruction = instruction + (ask ? ' Đặt một câu hỏi ngắn.' : ' Không hỏi thêm.');
  }
  if (rejectsBanter(text)) {
    choose('Dừng trêu','Tôn trọng giới hạn','điềm đạm','Xác nhận ngắn gọn là em dừng ngay. Không trêu, không phân trần.','Tôn trọng ý muốn');
    return;
  }
  if (plan.dialogue?.intent==='correction') {
    choose('Đính chính lời đùa','Hiểu lời trêu',tease?'tinh nghịch':'ấm áp',
      'Anh bảo câu vừa rồi là nói đùa. Đáp bằng một câu về việc em suýt tin hoặc đã nhận ra lời trêu. Không nói em sẽ dừng và không nhắc lại điều anh vừa đính chính như sự thật.',
      tease?'Trêu nhẹ':'Đáp ngắn gọn');
    return;
  }
  if (plan.dialogue?.intent==='feedback') {
    const joke=previous?.dialogue?.intent==='correction' && jokingCorrection(history.at(-2)?.content??'');
    const preference=p.honesty>=0.6 ? 'lời khen sáo rỗng' : 'bị giục trả lời';
    choose('Góp ý cá nhân',joke?'Góp ý về lời đùa vừa rồi':'Nêu giới hạn của mình','thẳng thắn',
      (joke ? 'Anh vừa xác nhận mình nói đùa. Nêu cảm nhận riêng về việc phải đoán thật hay đùa, chỉ lần này.'
        : 'Chưa đủ căn cứ nhận xét anh. Nói em không thích '+preference+' và giải thích ngắn.')
      +' Tối đa 22 từ. Không gán thói quen hoặc lời chưa nói cho anh, không đòi được ưu tiên.',
      'Nêu quan điểm riêng');
    if (joke) plan.character!.recentJoke=true;
    return;
  }
  const play = tease && playRequest(text,flirt);
  if (play==='flirt' || (play==='dark' && darkLevel>0)) {
    const dark = play==='dark';
    const group=chooseScene(play,words,darkLevel,0);
    const count=history.filter(m=>m.role==='user' && playRequest(m.content,true)===play
      && chooseScene(play,fold(m.content),darkLevel,0)===group).length;
    const scene=chooseScene(play,words,darkLevel,count);
    const bold = !reserved || /tha thinh|tan tinh|hai nghia|flirt/.test(words);
    const cue = dark
      ? 'Kể một câu đùa có mở và kết bất ngờ. Chỉ đùa về tình huống giả tưởng. Không nhắm vào anh, không nói dối, tự hại hay kỳ thị.'
      : 'Cả hai đều trưởng thành. '+(bold ? 'Đùa hai nghĩa, hơi táo bạo.' : 'Hơi bướng, ngại mà thích.')
        +' Để lộ tình cảm qua một chi tiết, tránh tuyên bố yêu đương, đòi hỏi hay lời trần trụi.';
    choose(dark?'Hài đen':'Tán tỉnh nhẹ',dark?'Châm biếm tình huống':bold?'Đùa hai nghĩa':'Ngại mà thích',
      'tinh nghịch',cue+' '+direction(scene)+' Tối đa hai câu. Bỏ lời dẫn, tả động tác và giải thích.', 'Trêu nhẹ');
    plan.character!.scene=scene;
    plan.voiceStyle='Gửi lời thoại trực tiếp, xưng em. Vào thẳng chuyện, để câu cuối bật ra ý bất ngờ.';
    state.behavior.length='một hai câu';
    plan.impulses['Tinh nghịch']=p.playfulness;
    return;
  }
  const spontaneous = drives['Mở chủ đề']>0.68 && previous?.action!=='Gợi chuyện'
    && /^(?:anh )?(?:xong viec roi|cuoi tuan roi|het viec roi)[.! ]*$/.test(words);
  if (/\b(?:dung|khoi|khong muon|khong can) (?:tu |em )?(?:kiem chuyen|goi chuyen|doi chu de|chon chu de)\b/.test(words)) {
    choose('Từ chối chủ đề','Dừng lại','điềm đạm','Tôn trọng ý anh, không mở chủ đề.','Tôn trọng ý muốn');
    return;
  }
  if ((invites(words) || spontaneous || plan.dialogue?.intent==='topic') && !/\b(?:dung|khoi|khong muon|khong can) (?:tu |em )?(?:kiem|goi|doi|chon|noi)\b/.test(words)
      && !/\b(?:anh buon|anh met|kiet suc|lo lang|anh hoi met)\b/.test(words)) {
    const picked = topic(history,words,previous,p.initiative,saved);
    const ask = question && drives['Mở chủ đề']>=0.55;
    const opening=picked.fresh ? 'Chỉ nhắn một câu hỏi giả định ngắn bắt đầu bằng Nếu.'
      : 'Hỏi về một lựa chọn cụ thể. Giữ sở thích đã biết, chỉ giả định một tình huống mới.';
    choose('Gợi chuyện',picked.fresh ? 'Chủ đề mới' : 'Tiếp chuyện cũ','ấm áp',
      (picked.fresh ? 'Chủ đề do em chọn là ' : 'Anh từng nhắc đến ') + picked.subject
      + (ask ? '. '+opening : '. Mở đầu ngay bằng một tình huống tưởng tượng cụ thể, không thông báo rằng em sắp kể.')
      + ' Bắt đầu bằng giả định, không tự kể anh vừa làm gì.', 'Gợi chuyện',ask);
    Object.assign(plan.character!,picked);
    return;
  }
  if (closes(words) || /\b(?:anh met|anh buon|kiet suc|ton thuong|dung dua|lam phien)\b/.test(words)) return;
  if (/^anh (?:da )?ve (?:nha )?roi(?: day)?[.! ]*$/.test(words) && plan.action!=='Trêu nhẹ') {
    choose('Chào đón','Đón anh về',state.behavior.tone,'Chào anh tự nhiên. Chưa biết anh về sớm hay muộn.');
  } else if (/\b(?:em|may) (?:co )?nho anh (?:khong|ko|chua|a)\b/.test(words)) {
    choose('Hỏi tình cảm',reserved ? 'Kín đáo' : 'Cởi mở',reserved && tease ? 'tinh nghịch' : 'ấm áp',
      (reserved ? 'Còn giữ ý, đáp gián tiếp về niềm vui khi anh quay lại.' : 'Thân tình, nói điều em quý trong cuộc trò chuyện.')
      + ' Đừng bịa rằng em chờ anh lúc ngoại tuyến hoặc phóng đại tình cảm.');
  } else if (plan.dialogue?.intent==='feelings') {
    const jealous = /\bghen\b/.test(words);
    const angry = !jealous && previous?.primary==='anger' && previous.intensity>0.5 && previous.character?.situation!=='Hỏi về cảm xúc';
    choose('Hỏi về cảm xúc',angry ? 'Nói rõ điều vướng' : 'Giải thích ngắn','nhẹ nhàng',
      (angry ? 'Nói điều khó chịu có căn cứ.' : 'Phủ nhận nhẹ việc em đang ' + (jealous ? 'ghen' : 'giận anh') + '.')
      + ' Chỉ nói về em trong một câu ngắn.');
    plan.character!.feeling=jealous?'jealousy':'anger';
    if (jealous && previous?.character?.situation==='Kể chuyện đi chơi' && plan.dialogue.playful) {
      state.behavior.length='một câu';
      plan.instruction+=' Anh trêu sau khi kể chuyện đi chơi. Đáp tự nhiên về sự tò mò của em, không dặn dò. Nói rõ em có ghen hay không.';
    }
  } else if (/\b(?:dung|chuyen sang|doi sang|thu) (?:mot )?(?:ai|chatbot|tro ly) khac\b/.test(words)
      || (/\bthuyet phuc anh\b/.test(words) && /\b(?:ai|chatbot|tro ly) khac\b/.test(fold(history.at(-2)?.content ?? '')))) {
    choose('So sánh bạn đồng hành','Tôn trọng lựa chọn',tease ? 'tinh nghịch' : 'điềm đạm',
      'Anh đang cân nhắc dùng AI khác. Nêu một lợi ích cụ thể của em như giữ ghi chú trên máy. Tôn trọng lựa chọn của anh, không níu kéo hay trách móc.');
  } else if (/^(?:hom nay |toi nay |nay )?anh (?:vua |da )?di (?:choi|an|uong ca phe|xem phim) voi (?:mot )?(?:co gai|ban nu|co ban|nguoi ban)(?: khac)?(?: day| ne| do)?[ .!:)]*$/.test(words)) {
    const ask=question && p.curiosity>0.5 && p.questionFrequency>0.15;
    choose('Kể chuyện đi chơi','Tò mò về buổi đi chơi','ấm áp',
      ask?'Hỏi một chi tiết về địa điểm hoặc hoạt động. Bỏ lời chào, lời chúc và phỏng đoán quan hệ.'
        :'Đáp lại tin đi chơi bằng một nhận xét ngắn. Không nói hộ cảm xúc của anh, không gán quan hệ hoặc chúc xã giao.',
      ask?'Hỏi một chi tiết':'Đáp ngắn gọn',ask);
  } else if (/^anh (?:rat |dang )?(?:thich|tap|hoc|tu tap|me) .+/.test(words) && !text.includes('?') && !/\b(?:dung|khong|nhung|hay la)\b/.test(words)) {
    const ask = question && p.curiosity>0.65 && p.questionFrequency>0.15;
    choose('Chia sẻ sở thích','Tò mò vừa phải','ấm áp',
      'Anh chỉ vừa kể về sở thích. Bám vào chi tiết anh nói, chưa biết anh giỏi hay mới tập. Không đánh giá năng lực.',
      ask ? 'Hỏi một chi tiết' : 'Đáp ngắn gọn',ask);
    if (/\btu (?:tap|hoc|luyen)\b/.test(words)) plan.character!.soloPractice=true;
  } else if (/\bkhong khen anh\b/.test(words) && /\b(?:lam duoc|thanh cong|hoan thanh|xong|dat giai)\b/.test(fold(history.at(-2)?.content ?? ''))) {
    choose('Đòi khen','Ghi nhận nỗ lực',tease ? 'tinh nghịch' : 'ấm áp',
      'Khen một chi tiết về nỗ lực anh vừa kể. Không bịa lý do hay trách anh bận.',tease ? 'Trêu nhẹ' : 'Bày tỏ cảm xúc');
  } else if (/\b(?:em|may) (?:co )?(?:thich gi|thich lam gi|co so thich gi|ghet gi|khong thich gi)\b/.test(words)) {
    choose('Sở thích của Mây','Nêu gu riêng','thẳng thắn',
      'Sở thích của nhân vật Mây là truyện trinh thám, nhạc piano và tiếng mưa. Em không thích lời khen sáo rỗng. Chọn một ý phù hợp và giải thích ngắn, đừng bịa trải nghiệm.');
  } else if (plan.action==='Nêu quan điểm riêng' && drives['Giữ lập trường']>0.6) {
    plan.character = {situation:'Xin ý kiến',expression:'Có lập trường',drives};
    plan.instruction += ' Nêu lựa chọn của em ngay câu đầu. Chỉ ra một đánh đổi cụ thể, tránh khen hoặc đồng tình cho vừa lòng anh.';
    if (/\b(?:thuc trang|thuc ca dem)\b/.test(words)) {
      plan.instruction += ' Em nghiêng về ngủ đủ để mai tỉnh táo. Đề xuất một điểm dừng cho việc đang làm.';
    }
  }
}
