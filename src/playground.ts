import {createInterface} from 'node:readline';
import {launch} from './trainer.ts';

export function validPrompt(messages:unknown) {
  return Array.isArray(messages) && messages.length<=23 && messages.length%2===1 &&
    messages.every((m,i)=>m?.role===(i%2?'assistant':'user') &&
      typeof m.content==='string' && m.content.trim() && m.content.length<=1500 &&
      !/<\||<\/?think>|\x00/i.test(m.content));
}

type Reply={error:string}|{base:string;tuned:string;tokens:number;dropped:number;truncated:boolean};
const failure={error:'Không nhận được kết quả. Kiểm tra WSL, GPU và adapter.'};

export function playground(start=launch,idleMs=180000) {
  let worker:ReturnType<typeof launch>|undefined, id='', idle:NodeJS.Timeout|undefined;
  let pending:((result:Reply)=>void)|undefined;
  function release() {
    clearTimeout(idle);
    worker?.stdin.end();
  }
  function compare(run:string,messages:unknown):Promise<Reply> {
    if(!validPrompt(messages)) return Promise.resolve({error:'Kiểm tra độ dài và nội dung lời thoại.'});
    if(pending || (worker && (worker.stdin.writableEnded || id!==run)))
      return Promise.resolve({error:'Hãy giải phóng GPU và chờ phiên trước đóng.'});
    clearTimeout(idle);
    if(!worker) {
      id=run;
      const child=worker=start(id,'playground');
      child.stderr.resume();
      child.stdin.on('error',()=>child.kill());
      child.on('error',()=>pending?.(failure));
      createInterface({input:child.stdout}).on('line',line=>{
        if(!line.startsWith('@@MAY@@') || child!==worker) return;
        try { pending?.(JSON.parse(line.slice(7))); }
        catch { pending?.(failure); }
      });
      child.on('close',()=>{
        if(child!==worker) return;
        worker=undefined;
        pending?.(failure);
        clearTimeout(idle);
      });
    }
    return new Promise(resolve=>{
      const timer=setTimeout(()=>{worker?.kill();pending?.(failure);},300000);
      pending=result=>{
        clearTimeout(timer);
        pending=undefined;
        if('error' in result) release();
        else idle=setTimeout(release,idleMs).unref();
        resolve(result);
      };
      worker!.stdin.write(JSON.stringify(messages)+'\n');
    });
  }
  return {compare,release,active:()=>worker?id:''};
}
