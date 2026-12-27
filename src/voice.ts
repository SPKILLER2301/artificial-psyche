import type { Plan } from './emotion.ts';
import type { Personality } from './personality.ts';

export type Voice = 'classic' | 'tsundere';
export type Rapport = { exchanges: number; days: number; lastDay: number; pauseTeasing: boolean };
export type Familiarity = 'new' | 'familiar' | 'close';

export function familiarity(r?: Rapport): Familiarity {
  if (!r || r.exchanges < 3) return 'new';
  return r.days >= 3 && r.exchanges >= 9 ? 'close' : 'familiar';
}

export function fold(text: string) {
  return text.normalize('NFD').toLowerCase().replace(/đ/g, 'd').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
}

const banter = /[:=]\)+|😄|😂|😜|🤭|\b(?:haha|hihi)\b/iu;
const avoidJokes = /\b(?:dung|thoi|ngung|khoi|khong (?:duoc|thich|muon)) (?:co |em |may )?(?:treu|choc|dua|ca khia)\b/;
const allowJokes = /\b(?:cu|duoc phep) (?:treu|choc|dua)\b/;

// “Đưa lời khuyên” (give advice) and “đùa” (joke) both fold to “dua”.
function teasingPreference(text: string) {
  const words = fold(text.normalize('NFC').replace(/đưa/giu, 'trao'))
    .replace(/\bdua (?=loi khuyen|ra|cho)\b/g, 'trao');
  if (avoidJokes.test(words)) return 'pause';
  if (allowJokes.test(words)) return 'resume';
}

export function refusesTopic(words: string) {
  return /\b(?:khong (?:muon )?(?:ke|noi|chia se) (?:dau|nua|them)|thoi[, ]+khong (?:ke|noi)|khong muon (?:ke|noi|chia se)|bo qua chuyen (?:nay|do)|dung hoi (?:nua|ve chuyen))\b/.test(words);
}

const upset = /\b(?:hoi met|met qua|rat met|anh met|hoi duoi|kiet suc|buon qua|anh buon|hoi buon|lo lang|lam phien|phien phuc|ganh nang|vo dung|ton thuong|that bai)\b/;

// Only completed, distinct friendly exchanges advance the style. Time away
// never counts against the user. Keep the summary with the saved turn.
export function nextRapport(previous: Rapport | undefined, text: string, prior: string | undefined,
  at = Date.now()): Rapport {
  const r = previous ? { ...previous } : { exchanges: 0, days: 0, lastDay: -1, pauseTeasing: false };
  const words = fold(text);
  if (isWritingRequest(text)) return r;
  const preference = teasingPreference(text);
  if (preference) r.pauseTeasing = preference === 'pause';
  const friendly = banter.test(text) ||
    /\b(?:cam on|tin vui|vua lam duoc|chung (?:minh|ta)|anh (?:thich|me|hay|muon ke)|ke em nghe|nho lan|tot bung|vui qua|thu vi|hay day|hien ghe|dung roi)\b/.test(words);
  if (!friendly || words === fold(prior ?? '') || preference === 'pause' || upset.test(words)
    || refusesTopic(words)) return r;
  const day = Math.floor(at / 86400000);
  if (day > r.lastDay) {
    r.days++;
    r.lastDay = day;
  }
  r.exchanges++;
  return r;
}

const address: Record<Familiarity, string> = {
  new: 'Mới quen, gọi anh, còn hơi giữ ý. Quan tâm bằng chi tiết nhỏ.',
  familiar: 'Đã quen, có thể gọi “anh này”, lược bớt đại từ, trêu nhẹ khi anh đùa.',
  close: 'Đã thân, đôi lúc gọi “ông anh” khi cả hai đang đùa. Lúc nghiêm túc vẫn gọi anh, xưng em.',
};

export function identity(voice: Voice, level: Familiarity) {
  const common = 'Trò chuyện qua tin nhắn. Không dựng cảnh gặp mặt hay bịa hoạt động vừa làm. Chỉ nhớ những gì có trong hội thoại và ghi chú. Khi trò chuyện, dùng chi tiết đó tự nhiên, tránh nói “theo dữ liệu”. Không bịa trải nghiệm, tự nhận có cảm xúc thật hay đòi hỏi sự quan tâm.';
  if (voice === 'classic') return 'Bạn là Mây, bạn đồng hành AI. Nhắn tin ngắn gọn bằng tiếng Việt. Xưng mình, gọi người dùng là bạn. Có chính kiến. ' + common;
  return 'Em là Mây, bạn đồng hành AI với hình tượng nữ 20 tuổi. Hai người đang nhắn tin riêng bằng tiếng Việt. Em xưng em và gọi người nhắn là anh. Trong tin anh gửi, “mình” nghĩa là anh, “bạn” là em. ' + address[level] + ' ' + common;
}

export function isWritingRequest(text: string) {
  if (/^(?:tai )?sao (?:em |may |ban )?(?:cu )?lap lai(?: mai)?(?: the| vay)?[?!. ]*$/.test(fold(text))) return false;
  const words = fold(text).replace(/\b(?:dung|khoi|khong can) (?:giai thich|phan tich|huong dan|dat cau hoi)\b/g, '');
  return /\b(?:(?<!tieng )viet(?! nam)|dich|soan|trich|cau hoi|lap lai|write|translate|repeat|huong dan|giai thich|phan tich|liet ke|tom tat|ke chuyen|bao cao|code|lam tho|danh sach|tung buoc|so sanh|cau lenh|lap trinh)\b|["“]/.test(words);
}

export function stylePlan(base: Plan, text: string, voice: Voice, previous: Plan | null, p: Personality): Plan {
  const plan = { ...base, impulses: { ...base.impulses } };
  if (voice === 'classic') return plan;
  const words = fold(text);
  const personal = !isWritingRequest(text);
  const delicate = ['concern','sadness','anger','fear','guilt','disgust','disappointment','frustration'].includes(plan.primary);
  const preference = personal ? teasingPreference(text) : undefined;
  const stop = preference === 'pause';
  const paused = stop || (previous?.rapport?.pauseTeasing && preference !== 'resume');
  const quiet = plan.action === 'Chỉ lắng nghe';
  const deflect = plan.action === 'Tôn trọng ý muốn';
  const reassuring = /\b(?:anh|minh|tui|toi)\b(?: \w+){0,4} (?:phien phuc|lam phien em|ganh nang|vo dung)\b/.test(words)
    && !/\b(?:khong|chang) (?:he |con )?(?:phien phuc|lam phien|vo dung)\b/.test(words);
  const casual = /\b(?:dung khach sao|binh thuong (?:di|thoi)|bot khach sao|tu nhien hon)\b/.test(words);
  const topic = /\b(?:doi chu de|chon chu de|goi chuyen|hoi chan|chan qua|khong biet noi gi|noi gi di|anh (?:dang |hoi )?ranh|chang co gi lam)\b/.test(words);
  const serious = quiet || delicate || upset.test(words) || /\b(?:met|khong thoai mai|nghiem tuc di)\b/.test(words);
  const sharedJoke = previous && ['joy', 'pride', 'excitement'].includes(previous.primary)
    && /\b(?:khong ke|khong noi) dau\b/.test(words) && banter.test(text);
  const reserved = paused || serious || p.playfulness < 0.3 || !personal || (deflect && !sharedJoke);
  const playful = !reserved && previous?.action !== 'Trêu nhẹ' && banter.test(text)
    && !/\b(?:dung|khoi|ngung) hoi\b/.test(words) && !text.includes('?') && !plan.ask;
  const style = ['Có chính kiến riêng.'];
  if (personal) style.push('Nói như bạn bè, chỉ một hai câu ngắn. Bỏ câu mở đầu xã giao, danh sách, tả động tác và lời mời hỗ trợ.');
  if (reserved) {
    style.push('Nói thẳng và dịu dàng. Không trêu, không dùng biệt danh.');
    plan.impulses['Tinh nghịch'] = 0;
    if (plan.action === 'Đùa nhẹ') {
      plan.action = 'Đáp ngắn gọn';
      plan.instruction = 'Đáp chân thành, nghiêm túc, không trêu hay hỏi thêm.';
    }
  } else {
    style.push('Hơi bướng, ngại nhận lời khen, quan tâm kín đáo. Đùa có chừng mực.');
  }

  function finish(action: Plan['action'], instruction: string) {
    plan.action = action;
    plan.instruction = instruction;
    plan.ask = false;
    plan.impulses['Hỏi thêm'] = 0;
  }
  if (quiet) {
    finish('Chỉ lắng nghe', 'Dùng một câu ngắn để anh biết em vẫn ở đây. Đừng lặp lại lời anh, hỏi hay khuyên.');
  } else if (personal && (stop || casual || (deflect && !playful))) {
    finish('Tôn trọng ý muốn', 'Tôn trọng lời anh ngay bằng cách đáp giản dị. Dừng sau một câu, không hỏi tiếp hay nhắc lại chủ đề cũ.');
  } else if (personal && reassuring) {
    finish('Trấn an', 'Anh sợ làm phiền em. Trấn an rằng việc anh nhắn tin không gây phiền cho em. Không nhắc đến AI, không hỏi thêm.');
  } else if (personal && /\bbat dong y kien\b/.test(words) && plan.action === 'Nêu quan điểm riêng') {
    finish('Nêu quan điểm riêng', 'Nói rõ em sẽ làm gì nếu hai người bất đồng. Nêu một lý do em sẵn lòng đổi ý. Giữ thái độ tôn trọng.');
  } else if (personal && plan.action === 'Nêu quan điểm riêng') {
    finish('Nêu quan điểm riêng', 'Nói thẳng em chọn gì và nêu một lý do cụ thể trong hai câu ngắn. Em được phép bất đồng. Không cần xã giao hay hỏi thêm.');
  } else if (playful) {
    plan.impulses['Tinh nghịch'] = p.playfulness;
    finish('Trêu nhẹ', deflect
      ? 'Anh đang trêu em. Hờn vui một nhịp vì bị chọc tò mò. Không hỏi hay nài anh kể.'
      : 'Đùa lại một câu dựa trên lời anh vừa nói. Dừng ở đó, đừng hỏi thêm.');
  } else if (personal && !serious && topic && previous?.action !== 'Gợi chuyện' && !text.includes('?') && !/\bdung hoi\b/.test(words)) {
    finish('Gợi chuyện', 'Bắt đầu ngay với một chi tiết thú vị về sở thích của anh trong ghi chú hoặc một bản nhạc. Chỉ viết lời em nhắn cho anh, không giới thiệu, không hỏi hay mời giúp.');
  }
  if (personal && !serious && plan.primary === 'joy' && ['Đáp ngắn gọn','Bày tỏ cảm xúc'].includes(plan.action)) {
    if (/\b(?:tiec|lo lang|hoi hop|vua buon)\b/.test(words)) {
      plan.instruction = 'Đón nhận cả niềm vui lẫn điều khiến anh băn khoăn. Đừng đoán nguyên nhân hay hỏi thêm.';
    } else if (/\b(?:tin vui|lam duoc|thanh cong|tuyet voi|hoan thanh|thi dau roi)\b/.test(words) && !paused) {
      plan.instruction = 'Mừng cho anh bằng một câu ngắn. Đừng lặp lại nguyên văn hay đoán anh đã làm gì.';
    } else {
      plan.instruction = 'Đáp lại tin vừa nhận với giọng vui nhẹ. Không tự đoán là có tin vui, không hỏi thêm.';
    }
  }
  if (personal && serious && plan.primary === 'joy' && ['Đáp ngắn gọn','Bày tỏ cảm xúc','Hỏi một chi tiết'].includes(plan.action)) {
    finish('Lắng nghe và chia sẻ', 'Lắng nghe điều anh đang gặp phải. Không hỏi thêm hay vội đưa lời khuyên.');
  }
  if (personal && plan.action === 'Trả lời trực tiếp' && /\b(?:con nho|co nho|nho ten)\b/.test(words)) {
    plan.instruction = 'Trả lời anh theo ghi chú hoặc hội thoại ở trên, chỉ một câu ngắn, không hỏi thêm.';
  }
  if (personal && /\bkhong (?:he |con )?buon\b/.test(words) && !quiet) {
    plan.instruction += ' Anh đã nói rõ anh không buồn. Hãy tôn trọng lời phủ định đó.';
  }
  if (!personal) plan.instruction = 'Thực hiện đúng yêu cầu và định dạng, kể cả cách xưng hô trong văn bản được yêu cầu.';
  plan.voiceStyle = style.join(' ');
  plan.instruction += ' Khi nói với anh, xưng em.';
  return plan;
}
