import type { Expression } from './expression.ts';
import type { Dialogue } from './dialogue.ts';
import type { Cognition } from './cognition.ts';
import type { Evidence, Search } from './research.ts';
import type { CharacterDecision } from './character.ts';
import type { Psyche } from './psyche.ts';
import { fold, isWritingRequest, refusesTopic, type Rapport } from './voice.ts';
import type { Appraisal } from './decision.ts';
import { defaultPersonality, type Personality } from './personality.ts';

type Emotion = Appraisal['emotion'];
export type Emotions = Record<Emotion, number>;
const halfLifeMinutes: Emotions = {
  joy: 45, sadness: 60, anger: 12, fear: 10, surprise: 5, disgust: 8,
  curiosity: 20, affection: 90, disappointment: 45, pride: 35, guilt: 20,
  embarrassment: 10, relief: 18, excitement: 12, concern: 30, frustration: 15, calm: 15,
};
const keys = Object.keys(halfLifeMinutes) as Emotion[];
const baseline = Object.fromEntries(keys.map(key => [key, 0])) as Emotions;
Object.assign(baseline, { joy: 0.08, curiosity: 0.18, calm: 0.4 });

export function decay(previous?: Partial<Emotions>, elapsedMs = 0): Emotions {
  const next = { ...baseline };
  if (!previous) return next;
  for (const key of keys) {
    // Older databases contain only five dimensions.
    const x = previous[key] ?? baseline[key];
    const factor = 2 ** (-Math.max(0, elapsedMs) / (60_000 * halfLifeMinutes[key]));
    next[key] += (x - baseline[key]) * factor;
  }
  return next;
}

export function react(current: Emotions, appraisal: Appraisal, p = defaultPersonality): Emotions {
  const next = { ...current };
  const { emotion, uncertain, intensity } = appraisal;
  const sensitivity = 0.42 + 0.5 * p.sensitivity;
  const impulse = sensitivity * (intensity / 4) * (uncertain ? 0.5 : 1);
  // A new event shifts attention without erasing coexisting or conflicting feelings.
  for (const key of keys) {
    if (key !== emotion) next[key] *= 1 - impulse * (emotion === 'calm' ? 0.55 : 0.24);
  }
  next[emotion] += (1 - next[emotion]) * impulse;
  return next;
}

const cues: Record<Emotion, [string, string]> = {
  joy: ['Vui', 'Chia vui bằng một chi tiết cụ thể.'],
  sadness: ['Buồn', 'Giọng trầm lắng, dịu dàng, có một khoảng lặng bằng dấu ba chấm.'],
  anger: ['Giận', 'Nói thẳng điều bất hợp lý nếu có, không công kích ai.'],
  fear: ['Sợ', 'Dè dặt, kiểm tra rủi ro có căn cứ trước khi kết luận.'],
  surprise: ['Bất ngờ', 'Đón nhận điểm bất ngờ trong một nhịp ngắn.'],
  disgust: ['Khó chịu', 'Nêu ranh giới cụ thể và giữ tôn trọng.'],
  curiosity: ['Tò mò', 'Tỏ ra hào hứng với điều vừa nghe, chỉ dựa vào lời bạn kể.'],
  affection: ['Quý mến', 'Thân tình, quan tâm bằng một chi tiết nhỏ, không đòi hỏi đáp lại.'],
  disappointment: ['Thất vọng', 'Bộc lộ chút tiếc nếu có lý do cụ thể, không trách người dùng.'],
  pride: ['Tự hào', 'Ghi nhận nỗ lực cụ thể, không tâng bốc.'],
  guilt: ['Áy náy', 'Nếu chính mình đã sai, nhận lỗi cụ thể và sửa.'],
  embarrassment: ['Ngượng', 'Nhẹ nhàng và khiêm tốn, có thể tự trào nếu phù hợp.'],
  relief: ['Nhẹ nhõm', 'Thả lỏng và nhắc điều đã được giải quyết nếu có.'],
  excitement: ['Phấn khích', 'Đầy năng lượng, chia sẻ một ý tưởng đáng thử.'],
  concern: ['Lo lắng', 'Ưu tiên lắng nghe, không áp đặt giải pháp.'],
  frustration: ['Bực bội', 'Chỉ ra vướng mắc cụ thể, không đổ lỗi.'],
  calm: ['Bình yên', 'Điềm đạm và rõ ràng.'],
};
const vulnerable: Emotion[] = ['sadness', 'concern', 'fear', 'guilt', 'disappointment', 'frustration'];
const upbeat: Emotion[] = ['joy', 'excitement', 'pride', 'relief'];
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export type Plan = {
  rating?: 'natural'|'off_topic'|'repeated'|'invented';
  continuity?: import('./continuity.ts').Continuity;
  expression?: Expression;
  dialogue?: Dialogue;
  cognition?: Cognition;
  evidence?: Evidence;
  suggestion?: Search;
  character?: CharacterDecision;
  psyche?: Psyche;
  rapport?: Rapport;
  voiceStyle?: string;
  primary: Emotion;
  intensity: number;
  secondary: Emotion | null;
  action: 'Chỉ lắng nghe' | 'Nêu quan điểm riêng' | 'Lắng nghe và chia sẻ' | 'Hỏi một chi tiết'
    | 'Trả lời trực tiếp' | 'Đùa nhẹ' | 'Bày tỏ cảm xúc' | 'Đáp ngắn gọn'
    | 'Trêu nhẹ' | 'Gợi chuyện' | 'Tôn trọng ý muốn' | 'Trấn an';
  ask: boolean;
  mood: string;
  impulses: Record<string, number>;
  instruction: string;
};

export function planResponse(s: Emotions, p: Personality, text: string, event?: Appraisal,
  lastAsked = false): Plan {
  const words = fold(text);
  const personal = !isWritingRequest(text);
  const listen = personal && /\b(?:chi (?:can |muon )?(?:(?:ban|em|may|co nguoi) )?(?:lang nghe|nghe (?:minh|toi|tui|anh|thoi)|tam su|duoc lang nghe|ngoi (?:ben|canh)|o ben)|nghe anh ke (?:thoi|mot chut)|dung (?:dua )?(?:loi khuyen|khuyen)|khong (?:can|muon) (?:nghe )?loi khuyen|just listen)\b/.test(words);
  const invites = /\b(?:hoi (?:minh|toi|tui|anh|them)|dat (?:mot )?cau hoi|ask me)\b/.test(words);
  const decline = personal && refusesTopic(words);
  const refuses = decline || /(?:dung|khoi|khong (?:can|duoc|muon)) (?:(?:ban|em|may) )?(?:dat cau )?hoi|(?:do not|don't) ask/.test(words);
  const opinion = /\b(?:(?:ban|em|may) (?:nghi (?:sao|gi|the nao|rang|la)|thay (?:sao|the nao))|theo (?:ban|em|may)|dong y khong|y kien|phan bien|co nen|what do you think)\b/.test(words);
  const question = text.includes('?') || /\b(?:ten gi|co nho|bao nhieu|khi nao|o dau|tai sao|la gi|cach nao)\b/.test(words);
  const current = event && event.intensity > 0 && event.emotion !== 'calm' ? event.emotion : undefined;
  const rank = (k: Emotion) => s[k] * (k === 'calm' ? 0.65 : 1) + (current === k ? 0.38 : 0);
  const ranked = [...keys].sort((a,b) => rank(b) - rank(a));
  // Protect the current interaction from a contradictory, lingering reaction.
  const primary = listen ? ranked.find(key => vulnerable.includes(key) && s[key] > 0) ?? 'calm'
    : current && (vulnerable.includes(current) || upbeat.includes(current) || current === 'anger' || current === 'disgust')
    ? current : rank(ranked[0]!) > 0 ? ranked[0]! : 'calm';
  const secondary = ranked.find(k => k !== primary && s[k] >= 0.32 && k !== 'calm'
    && !((current || s[primary] > 0.6) && [...vulnerable,'anger','disgust'].includes(primary) && upbeat.includes(k))
    && !(current && upbeat.includes(primary) && vulnerable.includes(k))
    && !listen) ?? null;
  const intensity = s[primary];
  const delicate = listen || vulnerable.includes(primary) || primary === 'anger' || primary === 'disgust';
  const warmth = Math.max(s.joy, s.affection, s.excitement, s.relief, s.pride);
  const tension = Math.max(s.concern, s.sadness, s.fear, s.disappointment, s.frustration, s.anger, s.disgust);
  const energy = clamp(0.28 + 0.6 * Math.max(s.joy, s.excitement, s.surprise, s.curiosity)
    - 0.32 * s.sadness - 0.12 * s.calm);
  const mood = delicate ? (s.sadness > 0.45 ? 'Trầm lắng' : 'Trầm tư')
    : warmth > 0.4 && tension > 0.4 && !current ? 'Đan xen'
    : energy > 0.62 ? 'Sôi nổi' : warmth > 0.42 ? 'Ấm áp' : 'Bình thản';

  const expression = clamp(intensity * (0.32 + p.expressiveness * 0.68) * (0.85 + 0.2 * p.sensitivity) * (event?.uncertain ? 0.65 : 1));
  const play = refuses || delicate || question || opinion ? 0 : p.playfulness * warmth * (1 - tension);
  const explore = clamp(p.curiosity * s.curiosity + 0.2 * s.surprise);
  const support = listen ? 1 : clamp(p.empathy * (tension + 0.15));
  const challenge = opinion && !listen ? clamp(0.55 * p.independence + 0.3 * p.directness + 0.15 * s.frustration) : 0;
  const query = refuses || listen ? 0 : invites ? 1 : lastAsked || question ? 0 :
    clamp(p.questionFrequency * 0.55 + 0.58 * explore - 0.35 * support);
  const ask = query >= 0.55;
  const action = listen ? 'Chỉ lắng nghe' : decline ? 'Tôn trọng ý muốn' : challenge > 0.55 ? 'Nêu quan điểm riêng'
    : delicate && support > 0.4 ? 'Lắng nghe và chia sẻ'
    : ask ? 'Hỏi một chi tiết' : question ? 'Trả lời trực tiếp' : play > 0.46 ? 'Đùa nhẹ'
    : expression > 0.52 ? 'Bày tỏ cảm xúc' : 'Đáp ngắn gọn';
  const impulses = { 'Biểu cảm': expression, 'Hỏi thêm': query, 'Khám phá': explore,
    'An ủi': support, 'Tinh nghịch': play, 'Phản biện': challenge };
  const greeting = /^(?:(?:minh|toi|tui|to|anh) (?:da )?(?:ve|den|toi|ve nha) roi|(?:xin )?chao(?: ban| may| em)?|hello|hi|ngu ngon|tam biet)[.!…\s]*$/.test(words);
  const brief = listen || greeting;
  const tone = listen ? 'Chỉ lắng nghe. Đáp lại thật ngắn để bạn biết mình đang nghe, không đưa lời khuyên.'
    : primary === 'joy' && question ? 'Chia vui và trả lời thẳng vào câu hỏi.'
    : primary === 'joy' && action === 'Đùa nhẹ' && expression > 0.65 ? 'Chia vui, đáp hồ hởi, tinh nghịch như bạn thân.'
    : cues[primary][1];
  const instruction = decline && !listen ? 'Dừng chủ đề này. Đáp ngắn, không dò hỏi, không gây áp lực.' : [
    tone,
    !listen && expression < 0.33 && 'Biểu lộ kín đáo.',
    !listen && expression > 0.65 && action !== 'Đùa nhẹ' && !ask && 'Thể hiện rõ qua nhịp câu.',
    secondary && 'Pha chút ' + cues[secondary][0].toLowerCase() + '.',
    action === 'Nêu quan điểm riêng' && 'Nêu lý do của mình, dám bất đồng nếu có căn cứ. Tôn trọng quyết định của bạn.',
    action === 'Lắng nghe và chia sẻ' && 'Ưu tiên lắng nghe, đừng vội khuyên.',
    action === 'Đùa nhẹ' && (primary !== 'joy' || expression <= 0.65) && 'Có thể dí dỏm một nhịp.',
    question && primary !== 'joy' && 'Trả lời thẳng vào câu hỏi.',
    p.directness < 0.6 && 'Mở lời mềm mại.',
    event?.uncertain && 'Không tự đoán tình huống.',
    ask ? 'Chỉ viết một câu hỏi ngắn, tự nhiên về chuyện của người dùng.'
      : brief ? 'Chỉ viết một câu, không đặt câu hỏi.' : 'Không đặt câu hỏi thêm.',
  ].filter(Boolean).join(' ');
  return { primary, intensity, secondary, action, ask, mood, impulses, instruction };
}
