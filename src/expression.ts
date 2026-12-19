import type { Emotions, Plan } from './emotion.ts';
import type { Personality } from './personality.ts';

// Local, renderer-independent snapshot. The three axes describe a simulated
// reaction, not the user's mood. Only the outward cue belongs in an avatar.
type PAD = { pleasure: number; arousal: number; dominance: number };
type Gesture = 'none' | 'soft-nod' | 'glance' | 'tilt';
type Strategy = 'focused' | 'listen' | 'reserved' | 'banter' | 'candid' | 'open';
export type Expression = {
  inner: PAD;
  strategy: Strategy;
  restraint: number;
  outward: { pad: PAD; gesture: Gesture };
};

// Approximate anchors, not a psychological measurement. Mix simultaneous
// reactions so a second feeling can soften the first without a hard switch.
const anchors: Record<keyof Emotions, [number,number,number]> = {
  joy:[0.85,0.45,0.35], sadness:[-0.65,-0.55,-0.45], anger:[-0.7,0.8,0.65],
  fear:[-0.8,0.7,-0.8], surprise:[0.12,0.9,-0.25], disgust:[-0.7,0.25,0.4],
  curiosity:[0.35,0.5,0.1], affection:[0.85,0.1,0], disappointment:[-0.55,-0.35,-0.2],
  pride:[0.7,0.4,0.85], guilt:[-0.5,0.2,-0.55], embarrassment:[0.05,0.6,-0.65],
  relief:[0.65,-0.4,0.2], excitement:[0.85,0.9,0.45], concern:[-0.35,0.35,-0.15],
  frustration:[-0.55,0.6,0.25], calm:[0.12,-0.55,0.05],
};
const clamp = (x:number) => Math.max(0,Math.min(1,x));
function pad(p:number,a:number,d:number): PAD {
  const axis=(x:number)=>Math.round(Math.max(-1,Math.min(1,x))*100)/100;
  return {pleasure:axis(p),arousal:axis(a),dominance:axis(d)};
}

export function expressionFor(plan:Plan, emotions:Emotions, traits:Personality, task=false):Expression {
  const {mood,relationship,behavior}=plan.psyche!;
  const signals=plan.cognition?.signals;
  let p=0, a=0, d=0, weight=0;
  for (const name of Object.keys(anchors) as (keyof Emotions)[]) {
    const [pleasure,arousal,dominance]=anchors[name];
    const w=emotions[name]**2;
    p+=w*pleasure;
    a+=w*arousal;
    d+=w*dominance;
    weight+=w;
  }
  const scale=0.75/Math.max(0.25,weight);
  const inner=pad(p*scale+0.25*mood.valence,a*scale+0.25*(2*mood.energy-1),
    d*scale+0.25*(2*traits.confidence-1));
  const guarded=plan.character?.drives['Giữ ý'] ?? traits.restraint;
  const restraint=Math.round(100*clamp(0.45*guarded+0.25*traits.shyness+0.2*traits.pride+
    0.1*(1-traits.expressiveness)-0.2*relationship.comfort-0.15*relationship.trust))/100;
  const show=(strategy:Strategy,gesture:Gesture,face:PAD):Expression=>
    ({inner,strategy,restraint,outward:{pad:face,gesture}});
  const {pleasure,arousal,dominance}=inner;
  const focus=plan.character?.situation;
  if (task || plan.dialogue?.stance==='correct' || plan.dialogue?.stance==='check')
    return show('focused','none',pad(0.05,-0.15,0.15));
  if (plan.action==='Tôn trọng ý muốn' || plan.dialogue?.intent==='boundary'
    || plan.action==='Lắng nghe và chia sẻ' || plan.cognition?.restraint==='Đang ưu tiên lắng nghe')
    return show('listen',plan.action==='Tôn trọng ý muốn'?'none':'soft-nod',pad(0.12,-0.45,-0.1));
  if (plan.action==='Nêu quan điểm riêng')
    return show('candid','none',pad(pleasure*0.5,arousal*0.5,signals?.assertiveness??traits.directness));
  const jealousy=(signals?.jealousy??0)>0.12;
  const playful=(signals?.humor??0)>0 && (jealousy || behavior.tone==='tinh nghịch' || plan.action==='Trêu nhẹ');
  if (playful && restraint>=0.4 && (jealousy || focus==='Hỏi tình cảm' || focus==='Tán tỉnh nhẹ')) {
    const leak=1-restraint;
    return show('reserved','glance',pad((0.35+0.45*pleasure)*leak,0.2+0.4*arousal,-0.5*restraint));
  }
  if (playful) return show('banter','tilt',pad(0.38+0.4*pleasure,0.3+0.4*arousal,dominance+0.15));
  const gain=0.4+0.6*traits.expressiveness;
  return show('open',plan.ask?'tilt':'none',pad(gain*pleasure,gain*arousal,gain*dominance));
}

// The model receives only a short direction consistent with the chosen action.
export function directExpression(plan:Plan) {
  const {strategy:style, outward}=plan.expression!;
  const focus=plan.character?.situation;
  if (style==='reserved') {
    plan.instruction+=plan.character?.feeling==='jealousy'
      ? ' Hơi ngượng, nói giảm đi rồi trêu lại một nhịp. Không chúc xã giao.'
      : ' Giữ ý, để lộ sự quan tâm qua một chi tiết nhỏ.';
  } else if (style==='banter' && !plan.character?.scene) {
    plan.instruction+=focus==='Đính chính lời đùa'
      ? ' Trêu lại chuyện suýt mắc lừa, bỏ lời xác nhận khách sáo.'
      : ' Đáp dí dỏm như bạn thân, bỏ lời dẫn.';
  } else if (style==='candid' && focus==='Góp ý cá nhân') {
    plan.instruction+=' Nói thật gu riêng, tránh khen mọi thứ ở anh.';
  } else if (style==='open' && !focus && plan.action==='Bày tỏ cảm xúc') {
    if (outward.pad.arousal>0.3 && outward.pad.pleasure>0.25) {
      plan.instruction+=' Để sự hào hứng bật ra ngay ở mấy từ đầu.';
    } else if (outward.pad.arousal<0) {
      plan.instruction+=' Chọn nhịp câu chậm, tránh cảm thán.';
    }
  } else if (style==='open' && plan.character?.expression==='Cởi mở') {
    plan.instruction+=' Nói thẳng điều em quý ở cuộc trò chuyện.';
  }
}
