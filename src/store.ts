import { referenceFacts } from './dialogue.ts';
import type { Article, Evidence, Search } from './research.ts';
import { fold } from './voice.ts';
import { capacity, normalize, strength, type Candidate, type Experience } from './learning.ts';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { decay, type Emotions, type Plan } from './emotion.ts';
import type { Voice } from './voice.ts';

export type Message = { role: 'assistant' | 'user'; content: string; evidence?: Evidence; reference?: {label:string;url:string}; suggestion?: Search };
export type Reference = Article & {query:string; accessed:string};
export type Memory = { id: number; text: string };
export const databaseFile = 'data/psyche.sqlite';

export class Store {
  db: DatabaseSync;
  constructor(file = databaseFile) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(file);
    this.db.function('memory_key',{deterministic:true},value=>normalize(String(value)));
    const version = this.db.prepare('PRAGMA user_version').get()!.user_version;
    if (version !== 0 && version !== 1 && version !== 2 && version !== 3) {
      this.db.close();
      throw Error('Phiên bản dữ liệu chưa được hỗ trợ. Hãy cập nhật ứng dụng.');
    }
    this.db.exec(`
      PRAGMA busy_timeout=3000;
      PRAGMA secure_delete=ON;
      PRAGMA foreign_keys=ON;
      BEGIN;
      CREATE TABLE IF NOT EXISTS turns (
        id INTEGER PRIMARY KEY, created INTEGER NOT NULL,
        prompt TEXT NOT NULL, reply TEXT NOT NULL, emotions TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS memories (
        id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT UNIQUE NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS usage (
        day TEXT PRIMARY KEY, calls INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS preferences (
        id INTEGER PRIMARY KEY CHECK(id=1), voice TEXT NOT NULL CHECK(voice IN ('classic','tsundere'))
      ) STRICT;
      ${version === 2 || version === 3 ? '' : 'ALTER TABLE turns ADD COLUMN plan TEXT;'}
      ${version === 3 ? '' : 'ALTER TABLE turns ADD COLUMN excluded INTEGER NOT NULL DEFAULT 0;'}
      CREATE TABLE IF NOT EXISTS reference_notes (
        url TEXT PRIMARY KEY, title TEXT NOT NULL, extract TEXT NOT NULL, query TEXT NOT NULL, accessed TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS learning (
        id INTEGER PRIMARY KEY CHECK(id=1), automatic INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS experiences (
        id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, key TEXT UNIQUE NOT NULL,
        kind TEXT NOT NULL, source TEXT NOT NULL, auto INTEGER NOT NULL,
        importance REAL NOT NULL, impact REAL NOT NULL, confidence REAL NOT NULL,
        created INTEGER NOT NULL, touched INTEGER NOT NULL, mentions INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS vectors (
        id INTEGER PRIMARY KEY REFERENCES experiences(id) ON DELETE CASCADE,
        model TEXT NOT NULL, embedding TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS studio (id TEXT PRIMARY KEY, payload TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS samples (
        turn_id INTEGER PRIMARY KEY REFERENCES turns(id) ON DELETE CASCADE,
        revision TEXT NOT NULL, prompt TEXT NOT NULL, chosen TEXT NOT NULL,
        rejected TEXT NOT NULL, approved INTEGER NOT NULL CHECK(approved IN (0,1))
      ) STRICT;
      PRAGMA user_version=3;
      COMMIT;
    `);
  }

  messages(forModel = false, includeFlirt = false): Message[] {
    const filter = forModel ? 'WHERE excluded=0' : '';
    const now = Date.now();
    const dormant = new Set(forModel ? this.experiences().filter(m=>strength(m,now)<0.15).map(m=>normalize(m.text)) : []);
    const rows = this.db.prepare(`SELECT prompt,reply,plan FROM turns ${filter} ORDER BY id DESC LIMIT 50`).all();
    return rows.reverse().flatMap<Message>(row=>{
      const plan: Plan | null = row.plan ? JSON.parse(String(row.plan)) : null;
      if (forModel && (plan?.evidence || (!includeFlirt && plan?.character?.situation==='Tán tỉnh nhẹ')
        || dormant.has(normalize(String(row.prompt))) || dormant.has(normalize(String(row.reply))))) return [];
      const reply: Message = {role:'assistant',content:String(row.reply)};
      if (plan?.evidence) reply.evidence=plan.evidence;
      const key=plan?.dialogue?.reference;
      if (!forModel && key && Object.hasOwn(referenceFacts,key)) {
        const {label,url}=referenceFacts[key];
        reply.reference={label,url};
      }
      if (plan?.suggestion) reply.suggestion=plan.suggestion;
      return [{role:'user',content:String(row.prompt)},reply];
    });
  }

  references(): Reference[] {
    return this.db.prepare('SELECT * FROM reference_notes ORDER BY accessed DESC').all() as Reference[];
  }

  bookmark(url: string, remove: boolean, accessed?:string) {
    if (remove) return this.db.prepare('DELETE FROM reference_notes WHERE url=?').run(url).changes===1;
    // Never accept excerpts, links or titles supplied by the browser.
    for (const m of this.messages().reverse()) {
      const e=m.evidence;
      if (e?.provider!=='wiki' || e.status!=='live' || e.accessed!==accessed) continue;
      const article=e.articles.find(a=>a.url===url);
      if (article) return this.db.prepare(`INSERT OR REPLACE INTO reference_notes(url,title,extract,query,accessed)
        SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM reference_notes)<32 OR EXISTS (SELECT 1 FROM reference_notes WHERE url=?)`)
        .run(url,article.title,article.extract,e.articles[0]===article?e.query:article.title,e.accessed,url).changes===1;
    }
    return false;
  }

  referenceFor(search: Search): Evidence | undefined {
    if (search.provider!=='wiki' || !['fact','uncertain'].includes(search.reason)) return;
    const saved = this.references().find(a=>[a.title,a.query].some(k=>fold(k)===fold(search.query)));
    if (!saved) return;
    const {accessed,query,...article}=saved;
    return {...search,accessed,articles:[article],status:'saved'};
  }

  emotions(at = Date.now()): Emotions {
    const row = this.db.prepare('SELECT created,emotions FROM turns ORDER BY id DESC LIMIT 1').get();
    return row ? decay(JSON.parse(String(row.emotions)), at - Number(row.created)) : decay();
  }

  // Same order as the 50 displayed pairs. Keep metadata out of messages.
  reviews() {
    return this.db.prepare("SELECT id,created,plan IS NOT NULL AS available,json_extract(plan,'$.rating') AS rating FROM turns ORDER BY id DESC LIMIT 50")
      .all().reverse().map(row=>row.available?{key:row.id+'-'+row.created,rating:row.rating}:null);
  }

  // Bind the rating to the displayed turn, including its timestamp because
  // SQLite can reuse rowids after the user clears the conversation.
  rate(key:string,rating:Plan['rating']|null) {
    const [id,created]=key.split('-').map(Number);
    const update=rating===null ? "json_remove(plan,'$.rating')" : "json_set(plan,'$.rating',?)";
    return this.db.prepare('UPDATE turns SET plan='+update+' WHERE id=? AND created=? AND plan IS NOT NULL')
      .run(...(rating ? [rating] : []),id!,created!).changes===1;
  }

  visibleLatest(history:Message[]) {
    const last=this.db.prepare('SELECT prompt,reply,excluded FROM turns ORDER BY id DESC LIMIT 1').get();
    return !!last && !last.excluded && last.prompt===history.at(-2)?.content && last.reply===history.at(-1)?.content;
  }

  latestPlan(): Plan | null {
    const value = this.db.prepare('SELECT plan FROM turns ORDER BY id DESC LIMIT 1').get()?.plan;
    return value ? JSON.parse(String(value)) : null;
  }

  voice(): Voice {
    return this.db.prepare('SELECT voice FROM preferences WHERE id=1').get()?.voice === 'tsundere'
      ? 'tsundere' : 'classic';
  }

  setVoice(voice: Voice) {
    this.db.prepare('INSERT INTO preferences VALUES(1,?) ON CONFLICT(id) DO UPDATE SET voice=excluded.voice').run(voice);
  }

  // One related, user-authored episode at most. Require two distinct content words.
  // No generated reply is treated as a fact or recycled as a memory.
  recall(text: string) {
    const stop = new Set('anh em mây mình bạn không đang được một ngày này hôm nay muốn chuyện nhắc nhớ lại từng những trong tại chính cảm thấy biết rồi cũng rất phải nhỉ chưa từng cho chúng ta cùng the and you with'.split(' '));
    const tokens = (s: string) => new Set((s.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])
      .filter(word => !stop.has(word)));
    const search = tokens(text);
    if (search.size < 2) return;
    let best: { prompt: string; plan: Plan; score: number } | undefined;
    const rows = this.db.prepare('SELECT prompt,plan FROM turns WHERE excluded=0 ORDER BY id DESC LIMIT 200 OFFSET 6').all();
    const managed = new Set(this.experiences().map(m=>normalize(m.text)));
    for (const row of rows) {
      if (!row.plan || managed.has(normalize(String(row.prompt)))) continue;
      const plan: Plan = JSON.parse(String(row.plan));
      if (plan.evidence || plan.character?.situation==='Tán tỉnh nhẹ') continue;
      const prompt = String(row.prompt).slice(0, 240);
      const overlap = [...tokens(prompt)].filter(word => search.has(word)).length;
      const score = overlap + plan.intensity * 0.5;
      if (overlap >= 2 && (!best || score > best.score)) best = { prompt, plan, score };
    }
    return best;
  }

  private transaction<T>(write: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = write();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  save(prompt: string, reply: string, emotions: Emotions, at = Date.now(), plan?: Plan, entry?: Candidate) {
    return this.transaction(()=>{
      this.db.prepare('INSERT INTO turns(created,prompt,reply,emotions,plan) VALUES(?,?,?,?,?)')
        .run(at, prompt, reply, JSON.stringify(emotions), plan ? JSON.stringify(plan) : null);
      return entry ? this.learn(entry, at) : false;
    });
  }

  automatic() {
    return this.db.prepare('SELECT automatic FROM learning WHERE id=1').get()?.automatic === 1;
  }

  setAutomatic(enable: boolean) {
    this.db.prepare('INSERT OR REPLACE INTO learning VALUES(1,?)').run(Number(enable));
  }

  experiences(): Experience[] {
    const rows = this.db.prepare('SELECT id,text,kind,source,auto,importance,impact,confidence,created,touched,mentions FROM experiences ORDER BY touched DESC,id DESC').all();
    return rows.map(row=>({...row,auto:!!row.auto})) as Experience[];
  }

  learn(item: Candidate, at = Date.now()) {
    if (this.memories().some(m=>normalize(m.text) === normalize(item.text))) return false;
    const key = normalize(item.text);
    const updated = this.db.prepare('UPDATE experiences SET touched=?, mentions=mentions+1,impact=max(impact,?) WHERE key=? AND source=?')
      .run(at,item.impact,key,item.source);
    if (updated.changes) return true;
    return this.db.prepare(`INSERT OR IGNORE INTO experiences(text,key,kind,source,auto,importance,impact,confidence,created,touched,mentions)
      SELECT ?,?,?,?,?,?,?,?,?,?,1 WHERE (SELECT count(*) FROM experiences) < ?`)
      .run(item.text,key,item.kind,item.source,Number(item.auto),item.importance,item.impact,item.confidence,at,at,capacity).changes === 1;
  }

  // Preserve the visible transcript, but never reinsert a replaced source turn
  // through short-term history or the older keyword search.
  change(id: number, library: boolean, text?: string) {
    const table = library ? 'experiences' : 'memories';
    return this.transaction(()=>{
      const row = this.db.prepare(`SELECT text FROM ${table} WHERE id=?`).get(id);
      if (!row) return false;
      const old = String(row.text);
      if (text === old) return true;
      if (text && [...this.memories(),...this.experiences()].some(m=>m.text!==old && normalize(m.text)===normalize(text))) return false;
      if (!text) this.db.prepare(`DELETE FROM ${table} WHERE id=?`).run(id);
      else if (library) {
        this.db.prepare('UPDATE experiences SET text=?,key=?,auto=0,touched=?,mentions=1,confidence=1 WHERE id=?')
          .run(text,normalize(text),Date.now(),id);
        this.db.prepare('DELETE FROM vectors WHERE id=?').run(id);
      } else this.db.prepare('UPDATE memories SET text=? WHERE id=?').run(text,id);
      this.db.prepare('UPDATE turns SET excluded=1 WHERE memory_key(prompt)=? OR memory_key(reply)=?').run(normalize(old),normalize(old));
      return true;
    });
  }

  vectors(model: string) {
    const records = this.db.prepare('SELECT id,embedding FROM vectors WHERE model=?').all(model);
    return new Map(records.map(row=>[Number(row.id), JSON.parse(String(row.embedding)) as number[]]));
  }

  cacheVectors(model: string, entries: Experience[], values: number[][]) {
    this.transaction(()=>{
      const insert = this.db.prepare('INSERT OR REPLACE INTO vectors SELECT id,?,? FROM experiences WHERE id=? AND text=?');
      entries.forEach((m,i)=>insert.run(model,JSON.stringify(values[i]),m.id,m.text));
    });
  }

  memories(): Memory[] {
    return this.db.prepare('SELECT id,text FROM memories ORDER BY id DESC').all() as Memory[];
  }

  remember(text: string) {
    if ([...this.memories(),...this.experiences()].some(m=>normalize(m.text)===normalize(text))) return false;
    return this.db.prepare(`INSERT OR IGNORE INTO memories(text)
      SELECT ? WHERE (SELECT COUNT(*) FROM memories) < 8`).run(text).changes === 1;
  }

  forget(id: number) {
    this.change(id,false);
  }

  clear() {
    this.db.exec('DELETE FROM turns');
  }

  // Reserve before contacting TypeSafe. A failed connection still consumes a slot.
  reserve(limit: number, date = new Date()) {
    if (!limit) return false;
    return this.db.prepare(`INSERT INTO usage(day,calls) VALUES(?,1)
      ON CONFLICT(day) DO UPDATE SET calls=calls+1 WHERE calls < ?`)
      .run(date.toISOString().slice(0, 10), limit).changes === 1;
  }
}
