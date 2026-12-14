import { readConfig } from './config.ts';
import { chat } from './chat.ts';
import { Store } from './store.ts';

// Exercise both local calls without reading or writing the user's chat database.
const config = readConfig();
if (config.provider === 'jev') {
  console.log('Không dùng Jev cho bài thử này. Chuyển đánh giá sang Ollama cục bộ.');
  config.provider = 'ollama';
}
const store = new Store(':memory:');
try {
  const anhEm = process.argv.includes('--tsundere');
  if (anhEm) store.setVoice('tsundere');
  const started = Date.now();
  store.remember('Mèo của người dùng tên là Bắp.');
  const notice = await chat(store, config, anhEm
    ? 'Hôm nay anh rất vui. Em còn nhớ mèo của anh tên gì không?'
    : 'Hôm nay mình rất vui. Bạn có nhớ mèo của mình tên gì không?');
  const message = store.messages().at(-1);
  if (!message || message.role !== 'assistant') throw Error('Không nhận được phản hồi.');
  console.log(config.model, '·', (Date.now() - started) / 1000, 'giây');
  console.log('Mây:', message.content);
  const plan = store.latestPlan();
  if (plan) console.log('Dự định của Mây:', plan.mood, '·', plan.action, '·', plan.ask ? 'Hỏi thêm' : 'Không hỏi thêm');
  console.log('Cảm xúc:', store.emotions());
  if (notice) console.warn(notice);
  if (!message.content.normalize('NFC').toLowerCase().includes('bắp')) {
    console.warn('Model chưa nhắc đúng tên Bắp. Thử lại với model lớn hơn để so sánh.');
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : 'Lỗi trong lúc thử hội thoại.');
  process.exitCode = 1;
} finally {
  store.db.close();
}
