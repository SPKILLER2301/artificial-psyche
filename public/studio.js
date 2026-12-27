const $=id=>document.getElementById(id);
const form=$('editor'), modal=$('transfer'), transfer=$('transferForm');
for(const id of ['metadata','importMeta']) $(id).append($('meta').content.cloneNode(true));
let rows=[],current=null,dirty=false,busy=false,timer;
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
  for(const r of rows) {
    if(filter && filter!==r.split && filter!==(ready(r)?'ready':'draft')) continue;
    if(term && ![...r.messages.map(m=>m.content),r.source,r.rejected,...tags.map(k=>r[k])].some(s=>s.toLowerCase().includes(term))) continue;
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
  $('transferTitle').textContent=incoming?'Nhập JSONL':'Xuất dữ liệu đã lưu';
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
      if(files.reduce((n,f)=>n+f.size,0)>1000000) throw Error('Tổng vượt 1 MB. Hãy chọn ít tệp hơn.');
      const parts=await Promise.all(files.map(async f=>new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()).trim()));
      const result=await api({action:'import',...metadata(transfer),jsonl:parts.join('\n')});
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
});

function download(lines,name) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'application/x-ndjson'}));
  link.download=name;
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
