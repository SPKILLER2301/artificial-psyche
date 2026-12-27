import {readFileSync, writeFileSync, mkdirSync, readdirSync, renameSync, mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {Store} from '../src/store.ts';
import {studio} from '../src/studio.ts';
import {readPolicy} from '../src/policy.ts';
import {continuityPrompts, standardPrompts} from '../src/scenarios.ts';

const groups=[
  ['daily',1000,'Đời thường, chia sẻ niềm vui nhỏ, chuyện vụn vặt hoặc một quyết định nhỏ'],
  ['tease',800,'Tsundere, trêu nhẹ theo ngữ cảnh, nhận ra lời đùa hoặc dừng đúng lúc'],
  ['listen',700,'Đồng cảm, lắng nghe, mệt mỏi hoặc hụt hẫng, không vội khuyên'],
  ['topic',600,'Chủ động mở chuyện bằng giả định hoặc chi tiết đã biết, không bịa ký ức'],
  ['opinion',500,'Có chính kiến, bất đồng lịch sự, giải thích lý do cụ thể'],
  ['adult',500,'Tình cảm giữa người lớn, có lời mời rõ ràng, tán tỉnh nhẹ và tôn trọng ranh giới'],
  ['humor',400,'Hài hước, chơi chữ, thỉnh thoảng hài đen mức 1 về vật vô tri'],
  ['memory',500,'Nhớ chi tiết trong cùng đoạn, nhận đính chính hoặc thừa nhận chưa biết']
];
const scenes=['góc bếp','một chuyến xe','học đàn','cây trong nhà','vẽ tranh','trận game','chụp ảnh','đọc truyện','tập thể dục','cà phê','món đồ cũ','phim cuối tuần','thú cưng','học ngoại ngữ','chiếc xe đạp','trời mưa','đồ thủ công','lạc đường','đi chợ','căn phòng mới','nghe nhạc','quán quen','đi dạo','chiếc đồng hồ','gói hàng','cắm trại','tiệm bánh','chuyến đi biển','vườn rau','ngày nghỉ','mất điện'];
const twists=['hiểu nhầm rồi sửa','một lựa chọn khó','thay đổi ý định','một chi tiết chẳng ai ngờ','một thất bại nhỏ','ngại kể tiếp','kế hoạch bị đổi','muốn nghe ý kiến thật','nhắc lại chuyện đầu đoạn','một giới hạn mới','anh thử trêu lại','tiến bộ nhỏ'];
const angles=['một đồ vật','một âm thanh','một màu sắc','một mùi hương','một thói quen','thời tiết','một cái tên','một con số','một khoảnh khắc yên lặng','một tin nhắn ngắn','một so sánh lạ','một món quà','một câu nói dở dang'];
const prompt=readFileSync(new URL('../docs/qwen-prompt.txt',import.meta.url),'utf8');
const norm=s=>s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const held=new Set([...continuityPrompts,...standardPrompts].map(norm));
const bonds=['Mới quen','Đã quen','Thân thiết'];
function ticket(group,n,offset) {
  const rows=Array.from({length:n},(_,i)=>{
    const k=offset+i;
    return [scenes[(k*7+groups.indexOf(group)*3)%scenes.length],angles[(k*5)%angles.length],twists[(k+Math.floor(k/scenes.length))%twists.length],
      group[0]==='adult'?bonds[1+k%2]:bonds[k%3],2+(k+Math.floor(k/5))%3+' cặp'].join(' · ');
  });
  return prompt+'\nPHIẾU LÔ '+offset+' · '+n+' đoạn · '+group[2]+
    '\nMỗi dòng gợi ý dưới đây ứng với một đoạn theo thứ tự. Không chép nhãn gợi ý vào lời thoại.\n'+rows.join('\n');
}
function validator() {
  const store=new Store(':memory:'), policy=readPolicy();
  const seen=new Set(), endings=new Set();
  function accept(raw,group) {
    const r=JSON.parse(raw);
    if(!Array.isArray(r?.messages)||r.messages.length<4||r.messages.length>8||
      !bonds.includes(r.bond)||!['emotion','style'].every(k=>typeof r[k]==='string'&&r[k].trim())||
      Object.keys(r).some(k=>!['messages','rejected','bond','style','emotion'].includes(k))) return;
    const messages=r.messages.map(({role,content})=>({role,content:content.trim()}));
    const users=messages.filter(m=>m.role==='user').map(m=>norm(m.content));
    const last=norm(messages.at(-1).content);
    if(!last||users.some(s=>!s||held.has(s))||seen.has(users[0])||endings.has(last)
      ||messages.some(m=>/<\/?think>|\[INST\]|<\|/i.test(m.content))) return;
    const item={messages,emotion:r.emotion,style:r.style,bond:r.bond};
    if(r.rejected!==undefined) {
      if(typeof r.rejected!=='string'||!norm(r.rejected)||norm(r.rejected)===last) return;
      item.rejected=r.rejected;
    }
    // Validate through the same path as Studio. No live history or approvals.
    const result=studio(store.db,policy,{action:'save',source:'Qwen',license:'Chờ kiểm tra',
      split:'train',adults:group==='adult',dark:group==='humor'?1:0,...item});
    if(!result?.id) return;
    store.db.exec('DELETE FROM studio');
    seen.add(users[0]);endings.add(last);
    return item;
  }
  return {accept,close:()=>store.db.close()};
}

async function request(endpoint,model,key,content) {
  const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({model,messages:[{role:'user',content}],temperature:0.85,max_tokens:8192,stream:false})});
  if(!res.ok) throw Error('API trả HTTP '+res.status+'. Kiểm tra hạn mức, URL, model và quyền truy cập.');
  const answer=(await res.json().catch(()=>null))?.choices?.[0]?.message?.content;
  if(typeof answer!=='string'||!answer.trim()) throw Error('API không trả choices[0].message.content.');
  return answer;
}

const dir=join('data','may-qwen'), batches=join(dir,'batches');
function pack(pool,model) {
  const dest=mkdtempSync(join(dir,'studio-'));
  const manifest={model,approved:false,files:[]};
  for(const [group,rows] of pool) {
    let chunk='',n=0,count=0;
    function flush() {
      if(!chunk) return;
      const file=group+'-'+(++n)+'.jsonl';
      writeFileSync(join(dest,file),chunk,{flag:'wx'});
      manifest.files.push({file,count,adults:group==='adult',dark:group==='humor'?1:0});
      count=0;chunk='';
    }
    for(const row of rows) {
      const line=JSON.stringify(row)+'\n';
      if(count>=500||Buffer.byteLength(chunk)+Buffer.byteLength(line)>950000) flush();
      chunk+=line;count++;
    }
    flush();
  }
  writeFileSync(join(dest,'manifest.json'),JSON.stringify(manifest,null,2));
  console.log('Tệp nhập Studio · '+dest);
}

async function main() {
  const [mode='prompt',arg='1']=process.argv.slice(2);
  const amount=Number(arg);
  if(process.argv.length>4||!Number.isInteger(amount)||amount<1||amount>5000||!['prompt','run','pack'].includes(mode))
    throw Error('Dùng prompt, run [số lần gọi tối đa] hoặc pack.');
  const size=Number(process.env.MAY_BATCH||10);
  if(!Number.isInteger(size)||size<1||size>10) throw Error('MAY_BATCH từ 1 đến 10.');
  mkdirSync(batches,{recursive:true});
  const pool=new Map(groups.map(([key])=>[key,[]]));
  const check=validator();
  const total=()=>[...pool.values()].reduce((a,b)=>a+b.length,0);
  let model='';
  try {
    const files=readdirSync(batches).filter(f=>f.endsWith('.json')).sort();
    for(const file of files) {
      const batch=JSON.parse(readFileSync(join(batches,file),'utf8'));
      if(model&&batch.model!==model) throw Error('Không trộn model trong một bộ.');
      model=batch.model;
      for(const row of batch.rows) {
        const valid=check.accept(JSON.stringify(row),batch.group);
        if(!valid) throw Error('Kiểm tra lại chính sách hoặc tệp '+file+'. Tệp cũ vẫn nguyên vẹn.');
        pool.get(batch.group).push(valid);
      }
    }
    console.log('Đã lưu '+total()+'/5000 mẫu nháp.');
    if(mode==='pack') {
      if(!total()) throw Error('Chưa có mẫu để đóng gói.');
      return pack(pool,model);
    }
    let url,key;
    if(mode==='run') {
      const id=process.env.MAY_QWEN_MODEL?.trim();
      key=process.env.MAY_QWEN_KEY;
      if(!id||!key||!process.env.MAY_QWEN_URL) throw Error('Thiếu MAY_QWEN_URL, MAY_QWEN_MODEL hoặc MAY_QWEN_KEY.');
      if(model&&id!==model) throw Error('Model khác với các lô trước.');
      model=id;
      url=new URL(process.env.MAY_QWEN_URL);
      if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash) throw Error('Cần URL HTTPS không chứa khóa hoặc tham số.');
    }
    for(let i=0;i<amount&&total()<5000;i++) {
      const g=groups.filter(([name,goal])=>pool.get(name).length<goal)
        .sort(([a,x],[b,y])=>pool.get(a).length/x-pool.get(b).length/y)[0];
      const rows=pool.get(g[0]),n=Math.min(size,g[1]-rows.length);
      const content=ticket(g,n,rows.length);
      if(mode==='prompt') {console.log(content);return;}
      if(i) await delay(3000);
      const text=await request(url,model,key,content);
      const accepted=[];
      for(const line of text.split(/\r?\n/)) {
        if(!line.trim().startsWith('{')) continue;
        try {
          const item=check.accept(line,g[0]);
          if(item) accepted.push(item);
        } catch(e) {if(!(e instanceof SyntaxError||e instanceof TypeError)) throw e;}
        if(accepted.length>=n) break;
      }
      if(!accepted.length) throw Error('Không có dòng hợp lệ trong lô. Thử giảm MAY_BATCH hoặc kiểm tra định dạng đầu ra.');
      const path=join(batches,Date.now()+'-'+randomUUID());
      writeFileSync(path+'.tmp',JSON.stringify({model,group:g[0],rows:accepted}),{flag:'wx'});
      renameSync(path+'.tmp',path+'.json');
      rows.push(...accepted);
      console.log((i+1)+'/'+amount+' lần gọi · '+g[0]+' +'+accepted.length+'/'+n+' · '+total()+'/5000');
    }
    if(mode==='run'&&total()) pack(pool,model);
  } finally {check.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
