const $=id=>document.getElementById(id);
const note=s=>$('playStatus').textContent=s;
let history=[],pair,score,waiting=false;
async function api(data,path='/api/playground'){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok) throw Error(result.error);
  return result;
}
function render(){
  $('score').textContent='Gốc '+score.base+'   ·   LoRA '+score.tuned+'   ·   Ngang nhau '+score.tie;
  $('run').disabled=$('refresh').disabled=waiting||!!pair||history.length>0;
  $('reset').disabled=waiting;
  $('ask').disabled=waiting||!$('run').value;
  $('short').disabled=waiting;
  $('text').disabled=waiting;
  $('compose').hidden=!!pair&&!pair.voted;
  $('pair').hidden=!pair;
  $('draft').hidden=!pair?.winner||!pair.base||!pair.tuned||pair.truncated||pair.saved;
  $('history').replaceChildren();
  for(const m of history.slice(0,pair?.voted?-2:undefined)){
    const p=document.createElement('p');
    p.textContent=(m.role==='user'?'Anh · ':'Mây · ')+m.content;
    $('history').append(p);
  }
  $('history').scrollTop=$('history').scrollHeight;
  if(!pair) return;
  $('question').textContent=pair.messages.at(-1).content;
  for(const [i,id] of ['a','b'].entries()){
    const key=pair.order[i],letter=id.toUpperCase();
    $(id).textContent=pair[key]||'Không có câu trả lời';
    $(i?'right':'left').textContent=letter+(pair.voted?' · '+(key==='base'?'GỐC':'LoRA')+(pair.chosen===key?' · DÙNG TIẾP':''):'');
    $('pick'+letter).disabled=pair.voted||!pair[key];
  }
  $('tie').disabled=pair.voted||!pair.base||!pair.tuned;
  $('skip').hidden=pair.voted;
}
function reset(){
  score={base:0,tuned:0,tie:0};
  history=[];pair=null;$('text').value='';$('license').value='';note('');render();
}
async function list(){
  waiting=true;render();
  try{
    const {runs,active,training}=await api({action:'list'});
    $('run').replaceChildren(...runs.map(r=>new Option((r.mode==='pilot'?'Thử':'Toàn tập')+' · '+new Date(r.created).toLocaleString('vi-VN')+' · '+r.id.slice(0,8),r.id)));
    if(active) $('run').value=active;
    $('gpu').textContent=training?'Đang huấn luyện':active?'Playground đang giữ GPU':'Playground chưa nạp model';
    note(runs.length?'':'Chưa có LoRA đã kiểm tra. Chạy thử trong Training Lab trước.');
  }catch(e){note(e.message);}
  finally{waiting=false;render();}
}
$('refresh').onclick=list;
$('reset').onclick=()=>{if(confirm('Xóa phiếu và hội thoại trong tab này?')){reset();list();}};
$('release').onclick=async()=>{
  try{await api({action:'release'});$('gpu').textContent='Đã yêu cầu nhả GPU sau lượt hiện tại';}
  catch(e){note(e.message);}
};
$('compose').onsubmit=async e=>{
  e.preventDefault();
  const content=$('text').value.trim();
  if(!content||waiting)return;
  const messages=[...history.slice(-22),{role:'user',content}];
  waiting=true;pair=null;render();note('Đang tạo hai câu trả lời trên cùng một GPU…');
  let tracking=true,polling=false;
  const poll=setInterval(async()=>{
    if(polling)return;
    polling=true;
    try{
      const {progress:p}=await api({action:'progress'});
      if(tracking&&p) note('Đang '+p.phase+' · '+p.count+' token ở bước này · Tổng '+p.seconds+' s · Gốc '+p.base+' s · LoRA '+p.tuned+' s');
    }catch{/* The comparison request reports its own errors. */}
    finally{polling=false;}
  },2000);
  try{
    const result=await api({action:'compare',id:$('run').value,messages,short:$('short').checked});
    const order=Math.random()<.5?['base','tuned']:['tuned','base'];
    pair={...result,order,messages:messages.slice(result.dropped*2)};
    $('gpu').textContent='Tự nhả GPU sau 3 phút chờ';
    const dropped=(history.length+1-pair.messages.length)/2;
    note(result.tokens+' token đầu vào'+(dropped?' · Đã bỏ '+dropped+' cặp cũ nhất':'')+(result.truncated?' · Có câu chạm giới hạn '+(result.limit??96)+' token, không lưu DPO.':''));
    $('text').value='';
  }catch(err){
    $('gpu').textContent='Lượt so sánh bị gián đoạn';
    note(err.message);
  }
  finally{tracking=false;clearInterval(poll);waiting=false;render();}
};
function vote(index){
  if(!pair||pair.voted)return;
  pair.voted=true;
  pair.chosen=pair.order[index??0];
  if(index!=null && pair.base!==pair.tuned) pair.winner=pair.chosen;
  score[pair.winner||'tie']++;
  history.push(pair.messages.at(-1),{role:'assistant',content:pair[pair.chosen]});
  render();
}
$('pickA').onclick=()=>vote(0);
$('pickB').onclick=()=>vote(1);
$('tie').onclick=()=>vote(null);
$('skip').onclick=()=>{ $('text').value=pair.messages.at(-1).content;pair=null;note('');render(); };
$('draft').onsubmit=async e=>{
  e.preventDefault();
  if(waiting||!pair?.winner||pair.saved)return;
  waiting=true;render();$('save').disabled=true;
  try{
    await api({action:'save',messages:[...pair.messages,history.at(-1)],
      rejected:pair[pair.winner==='base'?'tuned':'base'],source:'Playground · '+$('run').value+' · '+pair.winner,
      license:$('license').value},'/api/studio');
    pair.saved=true;note('Đã lưu bản nháp. Mở lại Studio để xem và duyệt.');
  }catch(err){note(err.message);}
  finally{waiting=false;$('save').disabled=false;render();}
};
reset();list();
