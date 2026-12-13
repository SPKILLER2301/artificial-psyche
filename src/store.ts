import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { decay, type Emotions } from './emotion.ts';

export type Message = { role: 'assistant' | 'user'; content: string };
export type Memory = { id: number; text: string };
export const databaseFile = 'data/psyche.sqlite';

export class Store {
  db: DatabaseSync;
  constructor(file = databaseFile) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(file);
    const version = this.db.prepare('PRAGMA user_version').get()!.user_version;
    if (version !== 0 && version !== 1) {
      this.db.close();
      throw Error('Phiên bản dữ liệu chưa được hỗ trợ. Hãy cập nhật ứng dụng.');
    }
    this.db.exec(`
      PRAGMA busy_timeout=3000;
      PRAGMA secure_delete=ON;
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
      PRAGMA user_version=1;
      COMMIT;
    `);
  }

  messages(): Message[] {
    return this.db.prepare('SELECT prompt,reply FROM turns ORDER BY id DESC LIMIT 50').all()
      .reverse().flatMap(row => [
        { role: 'user', content: String(row.prompt) },
        { role: 'assistant', content: String(row.reply) },
      ]);
  }

  emotions(at = Date.now()): Emotions {
    const row = this.db.prepare('SELECT created,emotions FROM turns ORDER BY id DESC LIMIT 1').get();
    return row ? decay(JSON.parse(String(row.emotions)), at - Number(row.created)) : decay();
  }

  save(prompt: string, reply: string, emotions: Emotions, at = Date.now()) {
    // A single insert commits both messages and the emotional transition, or none of them.
    this.db.prepare('INSERT INTO turns(created,prompt,reply,emotions) VALUES(?,?,?,?)')
      .run(at, prompt, reply, JSON.stringify(emotions));
  }

  memories(): Memory[] {
    return this.db.prepare('SELECT id,text FROM memories ORDER BY id DESC').all() as Memory[];
  }

  remember(text: string) {
    return this.db.prepare(`INSERT OR IGNORE INTO memories(text)
      SELECT ? WHERE (SELECT COUNT(*) FROM memories) < 8`).run(text).changes === 1;
  }

  forget(id: number) {
    this.db.prepare('DELETE FROM memories WHERE id=?').run(id);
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
