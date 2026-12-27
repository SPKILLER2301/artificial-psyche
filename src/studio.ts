import {training} from './training.ts';
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { reviewSample, type Policy } from './policy.ts';
import { continuityPrompts, standardPrompts } from './scenarios.ts';

type Input=Record<string,unknown>;
type Turn={role:'user'|'assistant';content:string};
type Sample={
  messages:Turn[]; rejected:string; split:'train'|'test'; emotion:string; style:string;
  bond:string; source:string; license:string; adults:boolean; dark:number;
};
export type Entry=Sample & {id:string;revision:string;approved:boolean};
const normalize=(s:string)=>s.normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim();
const reserved=new Set([...continuityPrompts,...standardPrompts].map(normalize));
class Invalid extends Error {}
function field(value:unknown,max=1500) {
  if(typeof value!=='string'||!value.trim()||value.length>max||value.includes('\0'))
    throw new Invalid('Thiếu nội dung hoặc vượt '+max+' ký tự.');
  return value.trim();
}
function turn(value:unknown,index:number):Turn {
  const role=index%2?'assistant':'user';
  const obj=value as Input;
  if(obj?.role!==role) throw new Invalid('Cần xen kẽ user và assistant, bắt đầu từ user.');
  return {role,content:field(obj.content)};
}
function sample(data:Input):Sample {
  let raw=data.messages;
  let rejected=data.rejected;
  if(data.prompt!==undefined || data.chosen!==undefined) {
    if(raw!==undefined || !Array.isArray(data.prompt) || !Array.isArray(data.chosen)
      || data.chosen.length!==1 || !Array.isArray(rejected) || rejected.length!==1)
      throw new Invalid('DPO cần prompt và mỗi phương án gồm một tin của Mây.');
    raw=[...data.prompt,turn(data.chosen[0],1)];
    rejected=turn(rejected[0],1).content;
  }
  if(!Array.isArray(raw)||raw.length<2||raw.length>24||raw.length%2)
    throw new Invalid('Cần từ 1 đến 12 cặp tin nhắn.');
  const messages=raw.map(turn);
  const bad=rejected===undefined||rejected===''?'':field(rejected);
  if(bad && normalize(bad)===normalize(messages.at(-1)!.content))
    throw new Invalid('Hai câu trả lời cuối phải khác nhau.');
  const split=data.split??'train';
  if(split!=='train'&&split!=='test') throw new Invalid('Tập dữ liệu không hợp lệ.');
  const dark=data.dark??0;
  if(typeof dark!=='number'||!Number.isInteger(dark)||dark<0||dark>4) throw new Invalid('Kiểm tra mức hài đen.');
  return {messages,rejected:bad,split,emotion:field(data.emotion??'Bình thản',60),
    style:field(data.style??'Tự nhiên',60),bond:field(data.bond??'Mới quen',60),
    source:field(data.source,300),license:field(data.license,120),adults:data.adults===true,dark};
}

function problem(row:Sample,policy:Policy) {
  const lines=row.messages.map(m=>m.content);
  if(row.split==='train' && lines.some((s,i)=>i%2===0 && reserved.has(normalize(s))))
    return 'Có câu thuộc bộ Inspector. Chọn tập kiểm thử.';
  if(row.rejected) lines.push(row.rejected);
  for(const text of lines) {
    const result=reviewSample({text,source:row.source,license:row.license,rightsConfirmed:true,
      topics:row.adults?['adult_topics']:['daily_conversation'],adultsOnly:row.adults,
      consentConfirmed:row.adults,darkLevel:row.dark||undefined},policy);
    if('reason' in result) return result.reason==='consent'?'Cần xác nhận người lớn đồng thuận.'
      :result.reason==='darkLevel'?'Kiểm tra mức hài đen theo chính sách.'
      :'Kiểm tra dữ liệu riêng tư, độ tuổi hoặc chủ đề bị loại.';
  }
  return '';
}

function serialize(row:Sample,dpo:boolean) {
  if(!dpo) return JSON.stringify({messages:row.messages});
  return JSON.stringify({prompt:row.messages.slice(0,-1),chosen:row.messages.slice(-1),
    rejected:[{role:'assistant',content:row.rejected}]});
}

export function studio(db:DatabaseSync,policy:Policy,data:Input) {
  const list=()=>db.prepare('SELECT payload FROM studio ORDER BY rowid DESC').all()
    .map(r=>JSON.parse(String(r.payload)) as Entry);
  if(data.action==='list') return {rows:list().map(r=>({...r,issue:problem(r,policy)}))};
  if(data.action==='lab') {
    const valid=list().filter(r=>!problem(r,policy));
    const rows=valid.filter(r=>r.approved);
    const {splits,report}=training(rows);
    if(data.format===undefined) {
      const preview=valid.length===rows.length?report:training(valid).report;
      return {report,preview};
    }
    if(data.snapshot!==report.snapshot) return {error:'Thư viện đã đổi. Hãy phân tích lại trước khi tải.'};
    if(!['train','validation','test'].includes(String(data.split)) ||
      (data.format!=='sft'&&data.format!=='dpo')) return;
    const dpo=data.format==='dpo';
    return {lines:rows.filter((r,i)=>splits[i]===data.split&&(!dpo||r.rejected)).map(r=>serialize(r,dpo))};
  }
  if(data.action==='export') {
    if(!['train','test'].includes(String(data.split)) || (data.format!=='sft'&&data.format!=='dpo')) return;
    const dpo=data.format==='dpo';
    return {lines:list().filter(r=>r.approved && r.split===data.split && (!dpo||r.rejected) && !problem(r,policy))
      .map(r=>serialize(r,dpo))};
  }
  if(!['save','approve','delete','import'].includes(String(data.action))) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    const rows=list();
    const old=rows.find(r=>r.id===data.id);
    const importing=data.action==='import';
    if(!importing && (data.id!=null || data.action==='delete') && (!old || old.revision!==data.revision))
      throw new Invalid('Mẫu đã thay đổi. Tải lại trang để xem bản mới.');
    let id:string|undefined;
    let skipped=0,added=0;
    if(data.action==='delete') {
      db.prepare('DELETE FROM studio WHERE id=?').run(old!.id);
    } else {
      const approve=data.action==='approve';
      if(approve && data.confirmed!==true) throw new Invalid('Cần xác nhận quyền sử dụng và kiểm tra nội dung.');
      const prompts=new Set<string>();
      const groups=new Map<string,string>();
      function register(row:Sample) {
        const users=row.messages.filter(m=>m.role==='user').map(m=>normalize(m.content));
        const key=JSON.stringify(users);
        if(prompts.has(key)) return false;
        const group=users[0]!;
        if(groups.has(group)&&groups.get(group)!==row.split)
          throw new Invalid('Các mẫu cùng lời mở đầu phải ở cùng tập để tránh rò rỉ dữ liệu.');
        groups.set(group,row.split);
        prompts.add(key);
        return true;
      }
      for(const r of rows) if(importing||r!==old) register(r);
      const lines=importing?field(data.jsonl,1000000).replace(/^\uFEFF/,'').split(/\r?\n/):[''];
      if(lines.length>1000) throw new Invalid('Tối đa 1.000 dòng mỗi lần.');
      const write=db.prepare('INSERT INTO studio(id,payload) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload');
      for(const [i,line] of lines.entries()) {
        if(importing && !line.trim()) continue;
        try {
          const raw=importing?JSON.parse(line):data;
          if(!raw||typeof raw!=='object'||Array.isArray(raw)) throw new Invalid('Cần một đối tượng JSON.');
          const row=sample(importing?{...raw,source:data.source,license:data.license,split:data.split,
            adults:data.adults,dark:data.dark}:raw);
          const issue=problem(row,policy);
          if(issue) throw new Invalid(issue);
          if(!register(row)) {
            if(!importing) throw new Invalid('Trùng chuỗi tin người dùng với một mẫu đã có.');
            skipped++;continue;
          }
          id=importing?randomUUID():old?.id??randomUUID();
          write.run(id,JSON.stringify({...row,id,revision:randomUUID(),approved:approve}));
          added++;
        } catch(e) {
          if(!importing || !(e instanceof SyntaxError || e instanceof Invalid)) throw e;
          throw new Invalid('Dòng '+(i+1)+' · '+(e instanceof Invalid?e.message:'JSON không hợp lệ.'));
        }
      }
    }
    db.exec('COMMIT');
    return {id,added,skipped};
  } catch(e) {
    db.exec('ROLLBACK');
    if(e instanceof Invalid) return {error:e.message};
    throw e;
  }
}
