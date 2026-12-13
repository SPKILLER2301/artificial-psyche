import { readConfig } from './config.ts';
import { Store } from './store.ts';
import { createApp } from './server.ts';

const config = readConfig();
const store = new Store();
const app = createApp(config, store);
app.on('error', e => {
  console.error('Không thể mở cổng', config.port, e.message);
  store.db.close();
  process.exitCode = 1;
});
app.listen(config.port, '127.0.0.1', () => {
  console.log('Mây · http://127.0.0.1:' + config.port + ' · ' + config.model);
  if (config.provider === 'jev') console.log('Jev đang bật. Tin nhắn mới có thể được gửi đến TypeSafe.');
});
