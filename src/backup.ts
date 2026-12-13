import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { databaseFile } from './store.ts';

if (!existsSync(databaseFile)) throw Error('Chưa có dữ liệu. Hãy chạy ứng dụng trước.');
mkdirSync('backups', { recursive: true, mode: 0o700 });
const target = 'backups/psyche-' + new Date().toISOString().replaceAll(':', '-') + '.sqlite';
const source = new DatabaseSync(databaseFile, { readOnly: true });
try {
  await backup(source, target);
} finally {
  source.close();
}
const copy = new DatabaseSync(target, { readOnly: true });
try {
  if (copy.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok') {
    throw Error('Kiểm tra toàn vẹn thất bại. Hãy giữ lại dữ liệu gốc.');
  }
  console.log('Đã kiểm tra bản sao:', target, '· Dữ liệu chưa mã hóa, hãy giữ riêng tư.');
} finally {
  copy.close();
}
