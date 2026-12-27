import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chat} from './chat.ts';
import {readConfig} from './config.ts';
import {Store} from './store.ts';
import {continuityPrompts,standardPrompts} from './scenarios.ts';
import {breakdown,flags,sampling,summarize,renderInspection,type Probe,type Row} from './inspection.ts';

async function run() {
  const args=process.argv.slice(2);
  const names=args.filter(a=>a.startsWith('--models='));
  const models=(names[0]?.slice(9)??(process.env.CHAT_MODEL||'qwen3.5:4b')).split(',').map(m=>m.trim());
  if(names.length>1 || models.some(m=>!m) || new Set(models).size!==models.length) throw Error('Cần tên model khác nhau, cách nhau bằng dấu phẩy.');
  const options=sampling(args.filter(a=>!names.includes(a) && !['--standard','--rules-only','--continuity'].includes(a)));
  const prompts=args.includes('--standard')?standardPrompts:continuityPrompts;
  const rules=args.includes('--rules-only') || process.env.DECISION_PROVIDER==='jev';
  const configs=models.map(model=>readConfig({...process.env,CHAT_MODEL:model,JEV_API_KEY:'',DECISION_PROVIDER:rules?'rules':process.env.DECISION_PROVIDER}));
  const runs=[];
  console.log('Hội thoại mẫu trong RAM · seed 23 · tắt Jev, tra web và tán tỉnh',options);
  for(const config of configs) {
    const store=new Store(':memory:');
    const rows:Row[]=[];
    console.log('\n'+config.model,'·',config.provider);
    try {
      store.setVoice('tsundere');
      store.setAutomatic(true);
      for(const text of prompts) {
        const prior=store.messages().at(-1)?.content??'';
        const probe:Probe={drafts:[],sampling:options};
        const start=performance.now();
        const notice=await chat(store,config,text,{seed:23,probe});
        const ms=Math.round(performance.now()-start);
        const plan=store.latestPlan()!;
        const answer=store.messages().at(-1)!.content;
        const review=plan.cognition?.review??'Bản đầu';
        const {drafts}=probe;
        console.log('\nAnh ·',text);
        drafts.forEach((d,i)=>{
          console.log(i?'Viết lại ·':'Nháp gốc ·',JSON.stringify(d.raw));
          if(d.reason) console.log('Kiểm tra ·',d.reason);
        });
        console.log('Mây ·',answer,'·',review,'·',ms,'ms');
        if(notice) console.log(notice);
        console.log(breakdown(probe.times));
        rows.push({times:probe.times,text,answer,review,ms,drafts,notice,...flags(drafts,prior,plan.character?.situation==='Chia sẻ sở thích',text)});
      }
      runs.push({model:config.model,provider:config.provider,rows});
    } catch(e) {
      console.error(config.model,'·',e instanceof Error?e.message:'Lỗi khi chạy thử.');
      process.exitCode=1;
    } finally {store.db.close();}
  }
  if(!runs.length) return;
  console.table(runs.map(r=>summarize(r.model,r.rows)));
  mkdirSync('reports',{recursive:true});
  const file=resolve('reports','inspect-'+Date.now()+'.html');
  writeFileSync(file,renderInspection(runs,options),{flag:'wx',mode:0o600});
  console.log('Báo cáo cục bộ có bản nháp ·',pathToFileURL(file).href);
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
