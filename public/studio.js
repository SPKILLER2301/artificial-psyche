const $=id=>document.getElementById(id);
const form=$('editor'), modal=$('transfer'), transfer=$('transferForm');
for(const id of ['metadata','importMeta']) $(id).append($('meta').content.cloneNode(true));
let visible=[],rows=[],current=null,dirty=false,busy=false,timer;
const tags=['emotion','style','bond'];
const splitName=s=>s==='train'?'Huấn luyện':'Kiểm thử';
const ready=r=>r.approved&&!r.issue;
const loss=()=>!busy && (!dirty||confirm('Bỏ phần chỉnh sửa chưa lưu?'));

async function api(data) {
  const response=await fetch('/api/studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok) throw Error(result.error||'Không thể xử lý dữ liệu.');
  return result;
}
function notify(text) {
  clearTimeout(timer);
  $('status').textContent=text;
  $('status').hidden=false;
  timer=setTimeout(()=>$('status').hidden=true,5000);
}
async function run(fn) {
  if(busy) return;
  busy=true;
  form.inert=transfer.inert=true;
  $('error').textContent='';
  try { await fn(); }
  catch(e) {
    if(modal.open) $('error').textContent=e.message;
    else notify(e.message);
  } finally {busy=false;form.inert=transfer.inert=false;}
}
function library() {
  const term=$('query').value.toLowerCase().trim(),filter=$('filter').value;
  $('summary').textContent=rows.length+' mẫu  ·  '+rows.filter(ready).length+' đã duyệt  ·  '+
    rows.filter(r=>ready(r)&&r.rejected).length+' đủ cặp DPO  ·  '+rows.filter(r=>r.split==='test').length+' thuộc tập kiểm thử';
  const box=$('library');
  box.replaceChildren();
  visible=[];
  for(const r of rows) {
    if(filter && filter!==r.split && filter!==(ready(r)?'ready':'draft')) continue;
    if(term && ![...r.messages.map(m=>m.content),r.source,r.rejected,...tags.map(k=>r[k])].some(s=>s.toLowerCase().includes(term))) continue;
    if(!r.approved&&!r.issue) visible.push(r);
    const button=document.createElement('button'),note=document.createElement('span');
    button.textContent=r.messages[0].content.slice(0,70);
    button.setAttribute('aria-current',String(current?.id===r.id));
    note.textContent=(r.issue?'Cần xem lại':ready(r)?'Đã duyệt':'Bản nháp')+' · '+splitName(r.split)+' · '+r.messages.length/2+' lượt';
    button.append(note);
    button.onclick=()=>{if(loss()) openRow(r,true);};
    box.append(button);
  }
  if(!box.children.length) {
    const p=document.createElement('p');
    p.textContent=rows.length?'Không có mẫu phù hợp.':'Tạo một cuộc trò chuyện hoặc nhập tệp JSONL để bắt đầu.';
    box.append(p);
  }
}
function renumber() {
  const pairs=$('pairs').children;
  [...pairs].forEach((el,i)=>{
    el.querySelector('small').textContent='LƯỢT '+(i+1);
    el.querySelector('button').hidden=pairs.length===1;
  });
  $('add').disabled=pairs.length>=12;
}
function pair(user='',assistant='') {
  const box=document.createElement('section');
  box.innerHTML='<div class="bar"><small></small><button type="button">Bỏ lượt</button></div>';
  for(const [name,value] of [['Người dùng',user],['Mây · Câu mong muốn',assistant]]) {
    const label=document.createElement('label'),area=document.createElement('textarea');
    label.textContent=name;
    area.value=value;area.rows=2;area.required=true;area.maxLength=1500;
    label.append(area);box.append(label);
  }
  box.querySelector('button').onclick=()=>{
    if([...box.querySelectorAll('textarea')].some(a=>a.value)&&!confirm('Bỏ cả hai tin trong lượt này?')) return;
    if(!box.nextElementSibling) $('rejected').value='';
    box.remove();renumber();dirty=true;
  };
  $('pairs').append(box);
  renumber();
}
function openRow(row,scroll=false) {
  current=row;dirty=false;
  const r=row??{messages:[{content:''},{content:''}],rejected:'',emotion:'Bình thản',style:'Tự nhiên',bond:'Mới quen',
    split:'train',source:'Tự viết',license:'Tự sở hữu',dark:0,adults:false};
  $('title').textContent=row?(ready(row)?'Mẫu đã duyệt':'Bản nháp'):'Mẫu mới';
  $('issue').textContent=r.issue||'';
  $('delete').hidden=!row;
  $('pairs').replaceChildren();
  for(let i=0;i<r.messages.length;i+=2) pair(r.messages[i].content,r.messages[i+1].content);
  for(const k of [...tags,'rejected']) $(k).value=r[k];
  for(const k of ['split','source','license','dark']) form.elements.namedItem(k).value=r[k];
  form.elements.namedItem('adults').checked=r.adults;
  library();
  if(scroll) form.scrollIntoView({block:'start'});
}
async function refresh(id) {
  $("training").hidden=true;
  rows=(await api({action:'list'})).rows;
  openRow(rows.find(r=>r.id===id)??null);
}
function metadata(el) {
  const values=Object.fromEntries(new FormData(el));
  return {...values,dark:Number(values.dark),adults:!!values.adults};
}
form.oninput=()=>{dirty=true;};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
$('query').oninput=$('filter').onchange=library;
$('new').onclick=()=>{if(loss()) openRow(null,true);};
$('add').onclick=()=>{
  if($('rejected').value&&!confirm('Thêm lượt sẽ xóa phương án cần tránh của câu cuối hiện tại. Tiếp tục?')) return;
  $('rejected').value='';pair();dirty=true;$('pairs').lastChild.querySelector('textarea').focus();
};
form.onsubmit=e=>{
  e.preventDefault();
  const action=e.submitter?.value||'save';
  if(action==='approve'&&!confirm('Anh đã kiểm tra mọi lượt, loại thông tin riêng tư và có quyền dùng mẫu này để huấn luyện hoặc kiểm thử?')) return;
  const messages=[...$('pairs').querySelectorAll('textarea')].map((a,i)=>({role:i%2?'assistant':'user',content:a.value}));
  const data={action,id:current?.id,revision:current?.revision,confirmed:action==='approve',messages,
    ...metadata(form),rejected:$('rejected').value.trim(),...Object.fromEntries(tags.map(k=>[k,$(k).value]))};
  run(async()=>{
    const result=await api(data);
    await refresh(result.id);
    notify(action==='approve'?'Đã duyệt mẫu.':'Đã lưu bản nháp.');
  });
};
$('delete').onclick=()=>{
  if(!current||!confirm('Xóa vĩnh viễn mẫu đang mở và mọi chỉnh sửa của mẫu này?')) return;
  run(async()=>{await api({action:'delete',id:current.id,revision:current.revision});await refresh();notify('Đã xóa mẫu.');});
};
function count() {
  const n=rows.filter(r=>ready(r)&&r.split===$('target').value&&($('format').value==='sft'||r.rejected)).length;
  $('count').textContent=n+' mẫu đủ điều kiện xuất.';
  $('transferAction').disabled=!n;
}
$('target').onchange=$('format').onchange=count;
function show(incoming) {
  if(busy || (incoming&&dirty)) {notify('Hãy lưu mẫu đang sửa trước khi nhập.');return;}
  transfer.reset();
  $('incoming').hidden=!incoming;$('outgoing').hidden=incoming;
  $('incoming').querySelectorAll('input,select').forEach(el=>el.disabled=!incoming);
  $('transferTitle').textContent=incoming?'Nhập ZIP / JSONL':'Xuất dữ liệu đã lưu';
  $('transferAction').textContent=incoming?'Nhập bản nháp':'Tải JSONL';
  $('transferAction').disabled=false;
  $('file').required=incoming;
  $('error').textContent='';
  if(!incoming) count();
  modal.showModal();
}
$('import').onclick=()=>show(true);
$('export').onclick=()=>show(false);
$('close').onclick=()=>modal.close();
modal.oncancel=e=>{if(busy)e.preventDefault();};
transfer.onsubmit=e=>{
  e.preventDefault();
  run(async()=>{
    if(!$('incoming').hidden) {
      const files=[...$('file').files];
      const zip=files.some(f=>/\.zip$/i.test(f.name));
      if(zip&&files.length!==1) throw Error('Mỗi lần chỉ chọn một ZIP.');
      if(files.reduce((n,f)=>n+f.size,0)>(zip?3000000:1000000)) throw Error('Vượt giới hạn dung lượng.');
      const data={action:'import',...metadata(transfer),partial:true};
      if(zip) {
        const bytes=new Uint8Array(await files[0].arrayBuffer());
        let binary='';
        for(let i=0;i<bytes.length;i+=32768) binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
        data.zip=btoa(binary);
      } else {
        const parts=await Promise.all(files.map(async f=>new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()).trim()));
        data.jsonl=parts.join('\n');
      }
      const result=await api(data);
      $('importResult').hidden=false;
      $('reportTitle').textContent=files[0].name+' · '+result.added+' nháp · '+result.skipped+' trùng · '+result.failures.length+' lỗi';
      $('errors').replaceChildren();
      for(const f of result.failures) part($('errors'),'p',(f.file||'JSONL ghép')+' · Dòng '+f.line+' · '+f.reason);
      $('importResult').open=!!result.failures.length;
      await refresh(result.id??current?.id);
      notify('Đã nhập '+result.added+' mẫu · Bỏ qua '+result.skipped+' mẫu trùng.');
    } else {
      const split=$('target').value,format=$('format').value;
      const {lines}=await api({action:'export',split,format});
      if(!lines.length) throw Error('Chưa có mẫu phù hợp.');
      download(lines,'may-'+format+'-'+split+'.jsonl');
      notify('Đã xuất '+lines.length+' mẫu.');
    }
    modal.close();
  });
};
run(()=>refresh());

function part(parent,tag,text) {
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}
$('hideLab').onclick=()=>{$('training').hidden=true;};
$('lab').onclick=()=>run(async()=>{
  const {report,preview}=await api({action:'lab'});
  const total=Object.values(preview.counts).reduce((a,b)=>a+b,0);
  const percent=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—';
  $('metrics').textContent=total+' mẫu hợp lệ kể cả nháp · '+preview.pairs+' cặp DPO · '+
    percent(preview.questions,total)+' đáp đầu có dấu hỏi · '+percent(preview.short,preview.replies)+' câu ngắn dưới 8 từ';
  $('flags').textContent=preview.warnings.length+' cảnh báo cần xem lại';
  $('inspectRows').replaceChildren();
  const byId=new Map(rows.map(r=>[r.id,r]));
  for(const w of preview.warnings) {
    const p=part($('inspectRows'),'p',w.reason+' ');
    for(const id of w.ids) {
      const row=byId.get(id);
      if(row) part(p,'button',row.messages[0].content.slice(0,55)).onclick=()=>{if(loss())openRow(row,true);};
    }
  }
  $('bias').replaceChildren();
  part($('bias'),'p',preview.terms.length?'Số câu có chứa cụm từ, gồm cả bản nháp. Chênh lệch chỉ là gợi ý để kiểm tra.':'Chưa có cụm từ chênh từ 3 câu trở lên.');
  for(const t of preview.terms) part($('bias'),'div',t.term+' · Chọn '+t.chosen+' / Loại '+t.rejected);
  $('splits').replaceChildren();
  for(const [split,title] of [['train','Huấn luyện'],['validation','Xác thực'],['test','Kiểm thử']]) {
    const box=part($('splits'),'div','');
    box.className='tools';
    part(box,'strong',title);
    for(const format of ['sft','dpo']) {
      const n=(format==='sft'?report.counts:report.dpo)[split];
      const button=part(box,'button',format.toUpperCase()+' ↓ '+n);
      button.disabled=!n;
      button.onclick=()=>run(async()=>{
        const {lines}=await api({action:'lab',snapshot:report.snapshot,format,split});
        download(lines,'may-'+format+'-'+split+'.jsonl');
        notify('Đã xuất '+lines.length+' mẫu.');
      });
    }
  }
  $('labNote').textContent=Object.values(report.counts).includes(0)?
    'Có tập SFT còn trống. Duyệt thêm mẫu trước khi dùng notebook.':
    'Dùng ba tệp SFT với training/may-qlora.ipynb. Mã lần phân tích '+report.snapshot.slice(0,10);
  $('training').hidden=false;
  snapshot=report.snapshot;
  canTrain=!!(report.counts.train&&report.counts.validation);
  await poll();
});

function download(lines,name) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'application/x-ndjson'}));
  link.download=name;
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

let offset=0;
function batchPage(page) {
  offset=page;
  const box=$('candidates');
  box.replaceChildren();
  for(const r of visible.slice(page,page+25)) {
    const item=part(box,'article','');
    part(item,'strong',r.source+' · '+r.license+' · '+splitName(r.split));
    part(item,'p',[r.emotion,r.style,r.bond,r.adults?'18+':'',r.dark?'Hài đen '+r.dark:''].filter(Boolean).join(' · '));
    for(const m of r.messages) part(item,'p',(m.role==='user'?'Anh · ':'Mây · ')+m.content);
    if(r.rejected) part(item,'p','Cần tránh · '+r.rejected).className='negative';
    const label=part(item,'label','');
    const input=part(label,'input','');
    input.type='checkbox';input.value=r.id;
    label.append(' Đã kiểm tra mẫu này');
  }
  $('prev').disabled=!page;
  $('next').disabled=page+25>=visible.length;
  box.scrollTop=0;
}
$('review').onclick=()=>{
  if(dirty||busy) return notify('Lưu mẫu đang sửa trước.');
  if(!visible.length) return notify('Không có bản nháp hợp lệ trong bộ lọc.');
  batchPage(0);
  $('batch').showModal();
};
$('prev').onclick=()=>batchPage(offset-25);
$('next').onclick=()=>batchPage(offset+25);
$('dismiss').onclick=()=>$('batch').close();
$('accept').onclick=()=>{
  const selected=[...$('candidates').querySelectorAll(':checked')].map(el=>{
    const {id,revision}=visible.find(r=>r.id===el.value);
    return {id,revision};
  });
  if(!selected.length||!confirm('Đã xem nội dung, loại dữ liệu riêng tư và xác nhận quyền dùng '+selected.length+' mẫu được chọn?')) return;
  $('batch').close();
  run(async()=>{
    await api({action:'batch',selected,confirmed:true});
    await refresh(current?.id);
    notify('Đã duyệt '+selected.length+' mẫu.');
  });
};

let snapshot,canTrain,activeId,pollTimer;
async function trainer(data) {
  const res=await fetch('/api/trainer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await res.json();
  if(!res.ok) throw Error(result.error);
  return result;
}
const stages={loading:'Nạp model',training:'Đang học',validation:'Đo loss xác thực',paused:'Đã tạm dừng',failed:'Lỗi',done:'Hoàn tất'};
async function poll() {
  clearTimeout(pollTimer);
  const {active,tail,runs}=await trainer({action:'status'});
  activeId=active;
  $('pilot').disabled=$('full').disabled=!!active||!canTrain;
  $('pause').hidden=!active;
  $('jobNote').textContent=active?'Giữ máy và máy chủ Mây hoạt động.':!canTrain?
    'Cần bản đã duyệt ở cả train và validation.':'Sẵn sàng. Giải phóng GPU của Ollama trước khi chạy.';
  $('runLog').textContent=tail;
  $('jobs').replaceChildren();
  for(const r of runs) {
    const m=r.metrics;
    const box=part($('jobs'),'article','');
    const stage=r.id===active?(stages[m.stage]||'Khởi động'):
      (['paused','failed','done'].includes(m.stage)?stages[m.stage]:'Gián đoạn');
    part(box,'strong',stage+' · '+(r.mode==='pilot'?'Thử':'Toàn tập')+' · '+new Date(r.created).toLocaleString('vi'));
    if(m.gpu) part(box,'p',m.gpu+' · VRAM '+m.totalVRAM+' GiB · RAM '+m.ram+' GiB');
    if(m.total) {
      const progress=part(box,'progress','');
      progress.max=m.total;progress.value=m.step;
      part(box,'p',m.step+' / '+m.total+' bước · '+m.examples+' lượt trả lời');
    }
    if(m.speed) part(box,'p','Loss '+m.loss+' · '+m.speed+' token/s · Đỉnh PyTorch '+m.peak+' GiB · Trống '+m.free+' GiB'+
      (r.id===active&&m.stage==='training'?' · Còn khoảng '+Math.ceil(m.eta/60)+' phút':''));
    if(m.before!=null) part(box,'p','Loss xác thực trước '+m.before.toFixed(3)+' · Sau '+(m.after?.toFixed(3)??'—'));
    if(m.error) part(box,'p',m.error).className='negative';
    if(!active&&r.resume) part(box,'button','Tiếp tục checkpoint').onclick=()=>launch({action:'resume',id:r.id});
    if(r.adapter&&m.checked) part(box,'p','LoRA đã kiểm tra · data/trainer/'+r.id+'/adapter');
  }
  if(active&&!$('training').hidden) pollTimer=setTimeout(()=>poll().catch(e=>notify(e.message)),3000);
}
function launch(data) {
  if(busy||dirty) return notify('Lưu thay đổi trước khi chạy.');
  if(!confirm('Chạy SFT trên GPU qua Ubuntu? Phiên sẽ lưu bản sao SFT cục bộ và có thể tải model từ Hugging Face.')) return;
  run(async()=>{await trainer({...data,snapshot,confirmed:true});await poll();});
}
$('pilot').onclick=()=>launch({action:'start',mode:'pilot'});
$('full').onclick=()=>launch({action:'start',mode:'full'});
$('pause').onclick=()=>run(async()=>{
  await trainer({action:'pause',id:activeId});
  notify('Đã yêu cầu tạm dừng tại mốc lưu tiếp theo.');
});

$('bundle').onclick=()=>run(async()=>{
  if(!canTrain||dirty) return notify('Lưu thay đổi và kiểm tra lại hai tập train, validation.');
  const pack={schema:'may-sft-1',snapshot};
  for(const split of ['train','validation']){
    const {lines}=await api({action:'lab',snapshot,format:'sft',split});
    pack[split]=lines.map(line=>JSON.parse(line));
  }
  download([JSON.stringify(pack)],'may-input.json');
});

$('bench').onchange=()=>run(async()=>{
  const box=$('rating');
  box.replaceChildren();
  for(const file of $('bench').files){
    if(file.size>2000000)throw Error('Báo cáo vượt 2 MB.');
    const {schema,id,pairs}=JSON.parse(await file.text());
    if(schema!=='may-bench-1'||typeof id!=='string'||!Array.isArray(pairs)||pairs.length!==40||
       pairs.some((p,i)=>!p||p.mode!==(i<20?'raw':'may')||!['base','tuned','context'].every(k=>typeof p[k]==='string')))
      throw Error('Cần benchmark.json gồm 20 cặp mỗi chế độ.');
    const section=part(box,'section','');
    part(section,'h3',id);
    const scores={raw:[0,0,0],may:[0,0,0]},votes=[];
    const info=part(section,'p',''), panel=part(section,'div','');
    function draw(){
      const i=votes.length,p=pairs[i];
      info.textContent='Đã chấm '+i+'/40 · '+(i<20?'Không prompt':'Có prompt Mây');
      panel.replaceChildren();
      if(!p){
        for(const [key,title] of [['raw','Không prompt'],['may','Có prompt Mây']]){
          const [base,tuned,tie]=scores[key];
          part(panel,'p',title+' · Gốc '+base+' · LoRA '+tuned+' · Hòa '+tie);
        }
        part(panel,'button','Tải phiếu').onclick=()=>download([JSON.stringify({id,scores,votes})],'may-votes.json');
        return;
      }
      part(panel,'pre',p.context);
      if(p.truncated) part(panel,'p','Có câu chạm giới hạn 96 token.');
      const order=Math.random()<0.5?['base','tuned']:['tuned','base'];
      function vote(k){
        if(p.base===p.tuned)k='tie';
        scores[p.mode][['base','tuned','tie'].indexOf(k)]++;
        votes.push({index:i,choice:k});draw();
      }
      order.forEach((k,j)=>{
        part(panel,'p',(j?'B · ':'A · ')+(p[k]||'∅'));
        part(panel,'button',j?'Chọn B':'Chọn A').onclick=()=>vote(k);
      });
      part(panel,'button','Ngang nhau').onclick=()=>vote('tie');
    }
    draw();
  }
});
