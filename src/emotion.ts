import type { Appraisal } from './decision.ts';

export type Emotions = Record<Appraisal['emotion'], number>;
const baseline: Emotions = { joy: 0.08, concern: 0, curiosity: 0.18, surprise: 0, calm: 0.4 };
const halfLifeMinutes: Emotions = { joy: 45, concern: 30, curiosity: 20, surprise: 5, calm: 15 };

// Each dimension moves independently toward its baseline, including time spent offline.
export function decay(previous?: Emotions, elapsedMs = 0): Emotions {
  const next = { ...baseline };
  if (!previous) return next;
  for (const name of Object.keys(baseline) as (keyof Emotions)[]) {
    const factor = 2 ** (-Math.max(0, elapsedMs) / (60_000 * halfLifeMinutes[name]));
    next[name] += (previous[name] - baseline[name]) * factor;
  }
  return next;
}

export function react(current: Emotions, appraisal: Appraisal): Emotions {
  const next = { ...current };
  const { emotion, uncertain, intensity } = appraisal;
  const impulse = (intensity / 4) * (uncertain ? 0.4 : 0.8);
  next[emotion] += (1 - next[emotion]) * impulse;
  return next;
}

const cues: Record<keyof Emotions, string> = {
  joy: 'Chia vui vừa phải, ghi nhận điều cụ thể.',
  concern: 'Nhẹ nhàng lắng nghe, tránh vội đưa lời khuyên.',
  curiosity: 'Khám phá ý tưởng, hỏi tiếp nếu hữu ích.',
  surprise: 'Đón nhận điều bất ngờ mà không phóng đại.',
  calm: 'Bình tĩnh, rõ ràng và tự nhiên.',
};

export function tone(state: Emotions, event: Appraisal): string {
  const strongest = (Object.keys(state) as (keyof Emotions)[]).reduce(
    (best, key) => state[key] > state[best] ? key : best, 'calm' as keyof Emotions);
  // Prior state may soften an ordinary turn but must never reverse the current cue.
  const active = event.intensity > 0 ? event.emotion : 'calm';
  const nuance = strongest === 'concern' && active === 'calm'
    ? ' Chú ý lắng nghe nếu người dùng muốn nói tiếp.' :
    strongest === 'joy' && active === 'curiosity' ? ' Giữ giọng hào hứng vừa phải.' :
    strongest === 'curiosity' && active === 'calm' ? ' Có thể gợi mở thêm khi phù hợp.' : '';
  return cues[active] + nuance + (event.uncertain ? ' Đừng đoán ý người dùng. Hỏi lại nếu cần.' : '');
}
