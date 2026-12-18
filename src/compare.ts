import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderReport, summarize } from './report.ts';
import { runTrials, trialConfig } from './trials.ts';

async function run() {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--rules-only')) throw Error('Dùng npm run compare hoặc npm run compare -- --rules-only.');
  const rulesOnly = args.includes('--rules-only');
  const config = trialConfig(process.env);
  console.log('Mây · Anh / em · ' + config.model + ' · ' + (rulesOnly ? 'Quy tắc' : 'Quy tắc và Tev1'));
  console.log('Chỉ dùng dữ liệu mẫu trên máy. Nhấn Ctrl+C để dừng.');
  // Avoid displaying answers in the terminal before the blind comparison.
  const report = await runTrials(config, rulesOnly, console.log);
  const summary = summarize(report);
  mkdirSync('reports', {recursive: true, mode: 0o700});
  const file = resolve('reports', 'may-' + new Date().toISOString().replaceAll(':','-') + '.html');
  writeFileSync(file, renderReport(report), { flag:'wx', mode:0o600 });
  console.log('Đã hoàn tất ' + summary.complete + '/' + report.rows.length + ' tình huống.');
  console.log('Mở báo cáo trong trình duyệt\n' + pathToFileURL(file).href);
  if (summary.failed) {
    console.error('Có tình huống gặp lỗi. Xem chi tiết trong báo cáo.');
    process.exitCode = 1;
  }
}

run().catch(err => {
  console.error(err instanceof Error ? err.message : 'Không chạy được phép thử.');
  process.exitCode = 1;
});
