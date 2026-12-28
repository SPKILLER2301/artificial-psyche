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
  function failure(reason:string) {
    const seconds=Math.round((Date.now()-started)/1000);
    return {error:[reason, 'Bước '+phase+' · '+seconds+' giây.', hint(log),
      'Tin nhắn vẫn còn trong ô nhập.'].filter(Boolean).join(' ')};
  }
  function release() {
    clearTimeout(idle);
    worker?.stdin.end();
  }
  function compare(run:string,messages:unknown):Promise<Reply> {
    if(!validPrompt(messages)) return Promise.resolve({error:'Kiểm tra độ dài và nội dung lời thoại.'});
    if(pending || (worker && (worker.stdin.writableEnded || id!==run)))
      return Promise.resolve({error:'Hãy giải phóng GPU và chờ phiên trước đóng.'});
    clearTimeout(idle);
    started=Date.now();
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
          phase=phases.get(line.slice(8))??phase;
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
      const timer=setTimeout(()=>{
        worker?.kill();
        pending?.(failure('Quá thời gian chờ phản hồi.'));
      },timeoutMs);
      pending=result=>{
        clearTimeout(timer);
        pending=undefined;
        if('error' in result) release();
        else if(!worker?.stdin.writableEnded) idle=setTimeout(release,idleMs).unref();
        resolve(result);
      };
      worker!.stdin.write(JSON.stringify(messages)+'\n');
    });
  }
  return {compare,release,active:()=>worker?id:''};
}
