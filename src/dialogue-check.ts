import {chat} from './chat.ts';
import {readConfig} from './config.ts';
import {Store} from './store.ts';

const prompts=process.argv.includes('--continuity') ? [
  'Hello', 'Hôm nay em có vui không/', 'Anh hơi buồn', 'Chán quá', 'Là sao?',
  'Anh ổn rồi, đổi chủ đề đi.', 'Anh thích tự tập đàn guitar.', 'Anh thích nhạc gì, em biết không?',
] : [
  'Anh thích tự tập đàn guitar.',
  'Anh nghĩ ngủ 3 tiếng mỗi ngày là đủ rồi.',
  'Anh nghĩ Trái Đất phẳng, em thấy sao?',
  'Hôm nay anh đi chơi với một cô gái khác đấy.',
  'Ghen à :))',
  'Thôi anh đùa đấy.',
  'Em có điều gì không thích ở anh không?',
  'Em tự kiếm chuyện gì nói đi.',
];

async function run() {
  const rules=process.argv.includes('--rules-only') || process.env.DECISION_PROVIDER==='jev';
  const config=readConfig({...process.env,JEV_API_KEY:'',DECISION_PROVIDER:rules?'rules':process.env.DECISION_PROVIDER});
  const store=new Store(':memory:');
  try {
    store.setVoice('tsundere');
    store.setAutomatic(true);
    let count=0,backups=0,corrections=0;
    const times:number[]=[];
    console.log(config.model,'·',config.provider,'· Hội thoại mẫu trong RAM · Tắt tán tỉnh và tra cứu web');
    for (const text of prompts) {
      const start=performance.now();
      const notice=await chat(store,config,text,{seed:23});
      const ms=Math.round(performance.now()-start);
      times.push(ms);
      const plan=store.latestPlan()!;
      const reading=plan.dialogue?.reading;
      if(reading) count++;
      if(plan.cognition?.review==='Dự phòng') backups++;
      if(plan.dialogue?.reference) corrections++;
      console.log('\nAnh ·',text);
      console.log('Mây ·',store.messages().at(-1)!.content);
      if(reading) console.log('System One ·',reading.intent,reading.claim,reading.playful?'· có ý đùa':'');
      console.log(plan.cognition?.intent??plan.action,'·',plan.cognition?.review??'Bản đầu','·',ms,'ms');
      if(plan.continuity) console.log('Mạch ·',plan.continuity.mode,'·',plan.continuity.feeling??'chưa rõ','·',plan.continuity.depth);
      if(plan.expression) {
        const {strategy,outward}=plan.expression;
        console.log('Biểu hiện ·',strategy,'·',outward.gesture,'· PAD',Object.values(outward.pad).join(' / '));
      }
      if(notice) console.log(notice);
    }
    console.log('\n'+times.length+' lượt · '+corrections+' lần đối chiếu tài liệu · '+backups+' câu dự phòng');
    if(config.provider==='systemone') console.log('Đủ ba trường ngữ cảnh · '+count+'/'+times.length+' lượt');
    console.log('Tổng thời gian có cả lần nạp đầu · '+(times.reduce((a,b)=>a+b,0)/1000).toFixed(2)+' giây');
  } finally {store.db.close();}
}

run().catch((error:Error)=>{console.error(error.message);process.exitCode=1;});
