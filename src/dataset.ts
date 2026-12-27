import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { mayInfer, type Policy } from './policy.ts';

type Sample = { key:string; revision:string; prompt:string; chosen:string; rejected:string; approved:number };
const normalize=(s:string)=>s.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
function valid(row:Sample,policy:Policy) {
  return [row.prompt,row.chosen,row.rejected].every(s=>s.trim() && s.length<=1500 && mayInfer(s,policy))
    && normalize(row.chosen)!==normalize(row.rejected);
}

export function dataset(db:DatabaseSync,policy:Policy,data:Record<string,unknown>) {
  const {action,key,revision}=data;
  const list=()=>db.prepare(`SELECT t.id||'-'||t.created AS key,s.revision,s.prompt,s.chosen,s.rejected,s.approved
    FROM samples s JOIN turns t ON t.id=s.turn_id ORDER BY t.id DESC`).all() as Sample[];
  if(action==='export') {
    if(data.format!=='sft' && data.format!=='dpo') return;
    const seen=new Set<string>();
    const lines=[];
    for(const row of list()) {
      if(!row.approved || !valid(row,policy) || seen.has(normalize(row.prompt))) continue;
      seen.add(normalize(row.prompt));
      const user={role:'user',content:row.prompt};
      const answer={role:'assistant',content:row.chosen};
      lines.push(JSON.stringify(data.format==='sft'?{messages:[user,answer]}:
        {prompt:[user],chosen:[answer],rejected:[{role:'assistant',content:row.rejected}]}));
    }
    return {lines};
  }
  if(action!=='list') {
    if(typeof key!=='string' || !/^\d{1,16}-\d{1,16}$/.test(key)) return;
    const [id,created]=key.split('-').map(Number);
    const turn=db.prepare('SELECT id FROM turns WHERE id=? AND created=?').get(id!,created!);
    if(!turn) return;
    const existing=db.prepare('SELECT revision FROM samples WHERE turn_id=?').get(id!);
    if((existing?.revision??null)!==revision) return;
    if(action==='delete' && existing) db.prepare('DELETE FROM samples WHERE turn_id=?').run(id!);
    else if(action==='save' || action==='approve') {
      const {prompt,chosen,rejected}=data;
      if(typeof prompt!=='string'||typeof chosen!=='string'||typeof rejected!=='string') return;
      const row={key,revision:randomUUID(),prompt:prompt.trim(),chosen:chosen.trim(),rejected:rejected.trim(),
        approved:Number(action==='approve')};
      if(row.approved && data.confirmed!==true) return;
      if(!valid(row,policy)) return {error:'Cần hai câu đáp khác nhau, đủ ba ô, mỗi ô tối đa 1.500 ký tự. Kiểm tra thông tin riêng và chủ đề bị bộ lọc loại.'};
      db.prepare('INSERT OR REPLACE INTO samples(turn_id,revision,prompt,chosen,rejected,approved) VALUES(?,?,?,?,?,?)')
        .run(id!,row.revision,row.prompt,row.chosen,row.rejected,row.approved);
    } else return;
  }
  const rows=list().map(row=>({...row,allowed:valid(row,policy)}));
  const ready=new Set(rows.filter(r=>r.approved && r.allowed).map(r=>normalize(r.prompt))).size;
  return {rows,ready};
}
