import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {DatabaseSync} from 'node:sqlite';
import type {Policy} from './policy.ts';
import {studio} from './studio.ts';

const project=fileURLToPath(new URL('../',import.meta.url));
const base=join(project,'data','trainer');
const validId=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export function launch(id:string,mode="trainer") {
  const args=["training/launch.sh",id,mode];
  return process.platform==='win32'
    ? spawn('wsl.exe',['-d','Ubuntu-24.04','--cd',resolve(project),'--exec','/bin/bash',...args],{cwd:project,windowsHide:true})
    : spawn('/bin/bash',args,{cwd:project});
}

export function localTrainer(db:DatabaseSync,policy:Policy,root=base,start=launch) {
  let active='',tail='';
  function history() {
    if(!existsSync(root)) return [];
    return readdirSync(root).filter(id=>validId.test(id)).map(id=>{
      const dir=join(root,id);
      const config=JSON.parse(readFileSync(join(dir,'run.json'),'utf8'));
      const status=join(dir,'status.json');
      const metrics=existsSync(status)?JSON.parse(readFileSync(status,'utf8')):{};
      return {id,created:config.created,mode:config.mode,metrics,
        resume:existsSync(join(dir,'checkpoint.pt'))&&metrics.stage!=='done',
        adapter:existsSync(join(dir,'adapter','adapter_model.safetensors'))};
    }).sort((a,b)=>b.created-a.created);
  }
  return (data:Record<string,unknown>)=>{
    if(data.action==='status') return {active,tail,runs:history()};
    if(data.action==='pause'&&active&&active===data.id) {
      writeFileSync(join(root,active,'pause'),'');
      return {ok:true};
    }
    if(active) return {error:'Đang chạy một phiên khác.'};
    if(data.confirmed!==true) return {error:'Cần xác nhận trước khi chạy.'};
    const resume=data.action==='resume';
    if(!resume&&!(data.action==='start'&&(data.mode==='pilot'||data.mode==='full'))) return {error:'Chọn chế độ chạy.'};
    const id=resume?history().find(r=>r.id===data.id&&r.resume)?.id:randomUUID();
    if(!id) return {error:'Không tìm thấy checkpoint phù hợp.'};
    const dir=join(root,id);
    const lab=studio(db,policy,{action:'lab'})!.report!;
    if(lab.snapshot!==data.snapshot) return {error:'Hãy phân tích lại thư viện.'};
    if(resume) {
      const config=JSON.parse(readFileSync(join(dir,'run.json'),'utf8'));
      if(config.snapshot!==lab.snapshot) return {error:'Dữ liệu đã duyệt đã đổi. Hãy tạo phiên mới.'};
      rmSync(join(dir,'pause'),{force:true});
    } else {
      if(!lab.counts.train||!lab.counts.validation) return {error:'Cần mẫu đã duyệt ở cả tập train và validation.'};
      const splits=['train','validation'].map(split=>studio(db,policy,{
        action:'lab',split,format:'sft',snapshot:lab.snapshot
      })!.lines!);
      mkdirSync(dir,{recursive:true,mode:0o700});
      writeFileSync(join(dir,'run.json'),JSON.stringify({mode:data.mode,created:Date.now(),snapshot:lab.snapshot}));
      for(const [i,name] of ['train','validation'].entries())
        writeFileSync(join(dir,name+'.jsonl'),splits[i]!.join('\n')+'\n',{mode:0o600});
    }
    active=id;
    tail='';
    const child=start(id);
    child.stdin.end();
    function append(chunk:string) { tail=(tail+chunk).slice(-2400); }
    for(const pipe of [child.stdout,child.stderr]) pipe.setEncoding('utf8').on('data',append);
    child.on('error',e=>append(e.message));
    child.once('close',code=>{
      if(code!==0) append('\nKhông hoàn tất. Kiểm tra WSL, môi trường Python và VRAM.');
      active='';
    });
    return {id};
  };
}
