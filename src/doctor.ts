import { releases, gogReleases, lookup, networkFailure } from './wiki.ts';
import { readConfig } from './config.ts';
import { checkLocal } from './chat.ts';

async function run() {
  if (process.argv.includes('--web')) {
    const signal=new AbortController().signal;
    const checks={Wikipedia:()=>lookup('piano',signal),Steam:()=>releases(signal),GOG:()=>gogReleases(signal)};
    for (const [name,check] of Object.entries(checks)) {
      const start=Date.now();
      try {
        const result=await check();
        console.log(name,'·',result.articles.length,'kết quả ·',Date.now()-start,'ms');
      } catch (error) {
        console.error(name,'·',networkFailure(error),'·',Date.now()-start,'ms');
        process.exitCode=1;
      }
    }
    return;
  }
  const config = readConfig();
  console.log('Node', process.version, '·', config.ollamaUrl);
  console.log('Đánh giá cảm xúc:', config.provider);
  if (config.provider === 'jev') console.log('Jev: tối đa', config.dailyLimit, 'lượt/ngày UTC. Không gọi API khi kiểm tra.');
  const models = new Set([config.model]);
  if (config.provider === 'ollama' || config.provider === 'systemone') models.add(config.decisionModel);
  if (config.provider === 'systemone') console.log('System One cục bộ cần Ollama 0.35.0 trở lên. Dùng npm run smoke để thử một lượt.');
  if (config.embeddingModel) models.add(config.embeddingModel);
  for (const model of models) {
    await checkLocal(config, model);
    console.log('Đã tìm thấy', model);
  }
  console.log('Đã kiểm tra danh sách model. Chạy npm start rồi mở http://127.0.0.1:' + config.port);
}

run().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
