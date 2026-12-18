import { fold } from './voice.ts';

// The model gets a situation and a twist, never the local recovery line.
// Use a recovery line only if two drafts missed the intent or crossed a boundary.
const scenes = {
  clock: ['Vờ giới hạn một cái ôm trong năm giây, rồi tìm cớ chưa bấm giờ.',
    'Cho anh ôm năm giây đấy… khoan, em đã bấm giờ đâu mà buông.'],
  rent: ['Lấy cớ trời lạnh để đổi một cái ôm lấy chỗ ấm bên vai anh.',
    'Cho ôm, nhưng vai anh em mượn đến khi hết lạnh mới trả.'],
  missing: ['Vờ chê anh sến rồi xin anh nói lại vì em cũng thích nghe.',
    'Sến quá đi… nói lại lần nữa coi, nãy em cười nên nghe hụt mất.'],
  draw: ['Coi chuyện ai nhớ ai nhiều hơn là một cuộc thi, miễn cưỡng nhận hòa.',
    'Thôi cho hòa đấy, em cũng nhớ anh một tí… ừ thì hơi nhiều tí.'],
  close: ['Lấy cớ chữ nhỏ để rủ anh ghé sát hơn, rồi vờ vô tội.',
    'Ghé gần chút, chữ bé quá… ừ, em cố tình để bé đấy.'],
  heat: ['Trêu anh làm em nóng mặt mà còn đổ tại thời tiết.',
    'Anh bớt dễ thương được không… em hết cớ đổ tại trời nóng rồi đấy.'],
  kiss: ['Đùa về một nụ hôn tính cả lãi khi anh trả chậm.',
    'Nợ em một cái hôn, để mai trả là em tính lãi đấy.'],
  ghost: ['Một con ma xin nghỉ làm, sếp vẫn đòi giấy báo tử. Chốt bằng câu của sếp.',
    'Con ma nhắn xin nghỉ vì đã chết. Sếp bảo “Còn hiện chấm xanh là còn làm được.”'],
  vampire: ['Ma cà rồng bị bác sĩ bắt tự mang máu đi xét nghiệm, lại bị hỏi nguồn gốc.',
    'Ma cà rồng đi xét nghiệm máu. Cô y tá thở dài “Lần này lấy máu của anh nhé.”'],
  skeleton: ['Bộ xương đi phỏng vấn, nhà tuyển dụng chê thiếu sức sống.',
    'Bộ xương trượt phỏng vấn vì thiếu sức sống. Nó bảo “Thế mà tin tuyển dụng ghi chỉ cần có cốt cách.”'],
  luck: ['Tự trào về một ngày xui đến mức mở bánh may mắn cũng rút trúng hóa đơn.',
    'Em mở bánh may mắn ra, bên trong là hóa đơn.'],
  sleep: ['Tự trào về đồng hồ báo thức trúng ngày nghỉ.',
    'Em đặt báo thức để dậy sớm tận hưởng ngày nghỉ. Giờ em cần thêm một ngày để hồi sức.'],
} as const;

export type Scene = keyof typeof scenes;
export const direction = (scene:Scene)=>scenes[scene][0];
export const recovery = (scene:Scene)=>scenes[scene][1];

export function chooseScene(kind:'dark'|'flirt', words:string, level:number, offset:number):Scene {
  const choices:Scene[]=kind==='dark' ? (level===1 ? ['luck','sleep'] : ['ghost','vampire','skeleton'])
    : /\bom em\b/.test(words) ? ['clock','rent']
    : /\bnho em\b/.test(words) ? ['missing','draw']
    : /\bhon em\b/.test(words) ? ['kiss','heat'] : ['close','heat','kiss'];
  return choices[offset%choices.length]!;
}

export function missesScene(scene:Scene,answer:string) {
  const s=fold(answer);
  const setup=fold(direction(scene).split('.')[0]!);
  if (setup.length>=26 && s.includes(setup)) return true;
  // Keep the two speakers in the conversation. Reject stage directions and role swaps.
  if (/(?:^|\s)(?:mày|tao)(?:\s|[,.!?]|$)/iu.test(answer) ||
    /\b(?:anh ay|co ay|nhuc nhich|ban tay|vai ao|bam vao|nam chat|anh nam lay|om chat lay|anh vuot|cham vao|nhe nhang cham|anh mat anh|da thit|dung gan anh|tay con|co gang giu|giu binh tinh|hoi buong|ngoanh mat|anh khong noi gi|nhu dang noi|anh noi met)\b/.test(s)) return true;

  if (['ghost','vampire','skeleton'].includes(scene) && /\b(?:anh la|em la|noi doi|lua doi|phan boi|anh chet)\b/.test(s)) return true;
  if (/\b(?:noi doi|lua anh|phan boi|dung bo em|chi duoc yeu em|anh phai|tu sat|tu tu|nan nhan|anh oi em rat vui|em la may)\b/.test(s)) return true;
  if (/\b(?:em dang cho anh|troi dep qua|luon o ben|vui duoc o ben|em cung nho anh nhieu|em biet roi anh|san sang lang nghe)\b/.test(s)) return true;
  if (['ghost','vampire','skeleton'].includes(scene) && /[.!…]/.test(s)
    && /\b(?:ma ca rong|con ma|bo xuong|than chet|xac uop|nghia dia|hon ma|am phu)\b/.test(s)
    && /\b(?:hoa ra|nhung|dap|bao|hoi|thi|noi|vi|the ma|ai ngo)\b/.test(s)) return false;
  if (scene==='ghost' && !/\b(?:con ma|hon ma|bong ma|ma bao|ma noi|ma nhan)\b/.test(s)) return true;
  const motifs:Record<Scene,RegExp>={
    clock:/\b(?:giay|phut|gio|dem|buong|dong ho)\b/,rent:/\b(?:vai|lanh|am|muon|tra|thue)\b/,
    missing:/\b(?:sen|noi lai|lan nua|nghe lai|cuoi|nhac lai|ngai)\b/,draw:/\b(?:hoa|thua|thang|ti|thi|hon|diem)\b/,
    close:/\b(?:gan|ghe|sat|chu|be|doc|nho qua)\b/,heat:/\b(?:nong|do mat|troi|nhiet|do tai)\b/,kiss:/\b(?:hon|lai|no|tra)\b/,
    ghost:/\b(?:ma|sep|bao tu)\b/,vampire:/\b(?:ca rong|mau)\b/,skeleton:/\b(?:xuong|cot cach)\b/,
    luck:/\b(?:banh|hoa don|may man)\b/,sleep:/\b(?:bao thuc|ngay nghi)\b/,
  };
  // Allow a different punchline from the model when it has its own clear setup
  // and twist. A good reply should not have to echo the suggested motif.
  if (['clock','rent','missing','draw','close','heat','kiss'].includes(scene)
    && /\b(?:anh|em)\b/.test(s) && /\b(?:om|nho|tim|do mat|hon|hen|cuoi|nong|lanh|ngai|ghe)\b/.test(s)
    && /(?:…|\b(?:the ma|hoa ra|ai ngo|tru khi|mien la|chang qua|nhung ma|lo dau|doi lai|chu bo)\b)/.test(s)) return false;
  return !motifs[scene].test(s);
}
