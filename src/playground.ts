import {createInterface} from 'node:readline';
import {launch} from './trainer.ts';

export function validPrompt(messages:unknown) {
  return Array.isArray(messages) && messages.length<=23 && messages.length%2===1 &&
    messages.every((m,i)=>m?.role===(i%2?'assistant':'user') &&
      typeof m.content==='string' && m.content.trim() && m.content.length<=1500 &&
      !/<\||<\/?think>|\x00/i.test(m.content));
}

type Reply={error:string}|{base:string;tuned:string;tokens:number;dropped:number;truncated:boolean};
const phases=new Map([
  ['load','nạp model và LoRA'],['prompt','chuẩn bị ngữ cảnh'],
  ['base','sinh câu gốc'],['tuned','sinh câu LoRA'],
]);

function hint(log:string) {
  if(/out of memory|OutOfMemoryError/i.test(log)) return 'Có báo lỗi thiếu bộ nhớ.';
  if(/segmentation fault/i.test(log)) return 'Tiến trình gặp lỗi truy cập bộ nhớ.';
  if(/CUDA error/i.test(log)) return 'Có báo lỗi CUDA.';
  return '';
}

export function playground(start=launch,idleMs=180000,timeoutMs=300000) {
  let worker:ReturnType<typeof launch>|undefined, id='', idle:NodeJS.Timeout|undefined;
  let pending:((result:Reply)=>void)|undefined;
  let phase='',log='',started=0;
  let step='',since=0,baseMs=0,count=0;
  let timer:NodeJS.Timeout|undefined;
  function status(){
    const now=Date.now();
    const base=step==='base'?now-since:baseMs;
    const tuned=step==='tuned'?now-since:0;
    return {phase,seconds:Math.round((now-started)/1000),base:Math.round(base/1000),
      tuned:Math.round(tuned/1000),count};
  }
  function arm(){
    clearTimeout(timer);
    timer=setTimeout(()=>{
      worker?.kill();
      pending?.(failure('Không có tiến triển trong '+timeoutMs/1000+' giây.'));
    },timeoutMs);
  }
  function failure(reason:string) {
    const {seconds,base,tuned}=status();
    return {error:[reason, 'Bước '+phase+' · '+count+' token. Tổng '+seconds+' giây · Gốc '+base+' giây · LoRA '+tuned+' giây.', hint(log),
      'Tin nhắn vẫn còn trong ô nhập.'].filter(Boolean).join(' ')};
  }
  function release() {
    clearTimeout(idle);
    worker?.stdin.end();
  }
  function compare(run:string,messages:unknown,short=false):Promise<Reply> {
    if(!validPrompt(messages)) return Promise.resolve({error:'Kiểm tra độ dài và nội dung lời thoại.'});
    if(pending || (worker && (worker.stdin.writableEnded || id!==run)))
      return Promise.resolve({error:'Hãy giải phóng GPU và chờ phiên trước đóng.'});
    clearTimeout(idle);
    started=since=Date.now();
    step='';baseMs=count=0;
    phase=worker?'chờ xử lý':'khởi động WSL/Python';
    log='';
    if(!worker) {
      id=run;
      const child=worker=start(id,'playground');
      // Classify diagnostics locally. Never send raw logs or prompts to the browser.
      child.stderr.setEncoding('utf8').on('data',chunk=>{
        if(child===worker) log=(log+chunk).slice(-4096);
      });
      child.stdin.on('error',()=>child.kill());
      child.on('error',(e:NodeJS.ErrnoException)=>{
        if(child===worker) pending?.(failure('Không chạy được tiến trình '+(e.code??'')+'.'));
      });
      createInterface({input:child.stdout}).on('line',line=>{
        if(child!==worker || !pending) return;
        if(line.startsWith('@@STEP@@')){
          const next=line.slice(8);
          if(!phases.has(next)||next===step) return;
          if(step==='base') baseMs=Date.now()-since;
          since=Date.now();step=next;count=0;
          phase=phases.get(next)!;
          arm();
          return;
        }
        if(line.startsWith('@@TOKEN@@')){
          const n=Number(line.slice(9));
          if(Number.isInteger(n)&&n>count&&n<=96){count=n;arm();}
          return;
        }
        if(!line.startsWith('@@MAY@@')) return;
        try { pending?.(JSON.parse(line.slice(7))); }
        catch { pending?.(failure('Phản hồi Python sai định dạng.')); }
      });
      child.on('close',(code,signal)=>{
        if(child!==worker) return;
        worker=undefined;
        pending?.(failure('Tiến trình đã dừng ('+(signal??'mã '+code)+').'));
        clearTimeout(idle);
      });
    }
    return new Promise(resolve=>{
      arm();
      const ceiling=setTimeout(()=>{
        worker?.kill();
        pending?.(failure('Quá thời gian tối đa 15 phút.'));
      },900000);
      pending=result=>{
        clearTimeout(ceiling);
        clearTimeout(timer);
        pending=undefined;
        if('error' in result) release();
        else if(!worker?.stdin.writableEnded) idle=setTimeout(release,idleMs).unref();
        resolve(result);
      };
      worker!.stdin.write(JSON.stringify(short?{messages,limit:48}:messages)+'\n');
    });
  }
  return {compare,release,progress:()=>pending?status():null,active:()=>worker?id:''};
}
