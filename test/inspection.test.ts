import {once} from 'node:events';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampling,renderInspection,summarize,flags,type Row} from '../src/inspection.ts';

test('sampling options are bounded and do not accept arbitrary Ollama settings',()=>{
  assert.deepEqual(sampling([]),{temperature:0.4});
  assert.deepEqual(sampling(['--temperature=0','--top-p=0.8','--top-k=3','--repeat-penalty=1.05']),
    {temperature:0,top_k:3,top_p:0.8,repeat_penalty:1.05});
  for(const arg of ['--top-k=1.5','--temperature=3','--repeat-penalty=0','--top-p=1.4','--num-ctx=6000','--constructor=5']) {
    assert.throws(()=>sampling([arg]));
  }
});

test('comparison escapes drafts, counts only generated turns for draft flags and excludes first generation from median',()=>{
  const bad='<script>Hi</script>';
  const drafts=[{raw:'Anh tập guitar rất hay.',truncated:false},{raw:bad,truncated:false}];
  const row:Row={drafts,notice:'',answer:'Ừ.',text:'Guitar',review:'Dự phòng',ms:900,...flags(drafts,'Anh tập guitar rất hay.',true,'Guitar')};
  const rows=[row,{...row,ms:20},{...row,ms:40},{...row,drafts:[],review:'Đối chiếu sở thích',ms:1}];
  const stats=summarize('local',rows);
  assert.equal(stats['Trung vị sau lượt đầu (ms)'],30);
  assert.equal(stats['Nghi thiếu căn cứ'],'3/3 (100%)');
  assert.equal(stats['Lặp (nháp đầu)'],'3/3 (100%)');
  assert.equal(stats['Dự phòng'],'3/4 (75%)');
  const html=renderInspection(['one','two'].map(model=>({model,rows,provider:'rules'})),sampling([]));
  assert.doesNotMatch(html,/<script>/);
  assert.match(html,/&lt;script&gt;/);
  assert.equal(html.match(/<article>/g)?.length,8);
});

test('inspect CLI compares two local models in separate histories and writes only a static report',async t=>{
  const {createServer}=await import('node:http');
  const {mkdtempSync,rmSync,readdirSync,readFileSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join,resolve}=await import('node:path');
  const {execFile}=await import('node:child_process');
  const {promisify}=await import('node:util');
  const cwd=mkdtempSync(join(tmpdir(),'may-inspect-'));
  const models=new Set();
  const stub=createServer(async(req,res)=>{
    let raw='';
    for await(const part of req) raw+=part;
    const body=JSON.parse(raw);
    if(req.url==='/api/show') return res.end(JSON.stringify({details:{}}));
    if(req.url!=='/api/chat' || body.options.top_k!==17 || body.options.seed!==23 || body.stream) {
      res.writeHead(400);res.end();return;
    }
    models.add(body.model);
    res.end(JSON.stringify({message:{content:'Em đây, chào anh.'}}));
  }).listen(0,'127.0.0.1');
  t.after(()=>{stub.close();rmSync(cwd,{recursive:true,force:true});});
  await once(stub,'listening');
  const addr=stub.address();
  assert.ok(addr && typeof addr!=='string');
  await promisify(execFile)(process.execPath,[resolve('src/inspect.ts'),'--models=first,second','--top-k=17'],{cwd,
    env:{...process.env,DECISION_PROVIDER:'jev',JEV_API_KEY:'secret',OLLAMA_URL:'http://127.0.0.1:'+addr.port,EMBEDDING_MODEL:'',MEMORY_EXTRACTOR:'rules'}});
  assert.deepEqual([...models],['first','second']);
  assert.deepEqual(readdirSync(cwd),['reports']);
  const dir=join(cwd,'reports');
  const html=readFileSync(join(dir,readdirSync(dir)[0]!),'utf8');
  assert.equal(html.match(/<article>/g)?.length,16);
  assert.match(html,/Đánh giá \d+ ms.*Nháp \d+ ms.*Ghi nhớ \d+ ms/);
  assert.doesNotMatch(html,/secret/);
});

test('flags invented recent activities separately from imagined situations',()=>{
  const warning=(raw:string)=>flags([{raw,truncated:false}],'',false,'Gợi chuyện').unsupported;
  assert.ok(warning('Em nghe nói anh vừa xem video acoustic.'));
  assert.equal(warning('Nếu anh vừa xem video acoustic, anh sẽ chọn bài nào?'),false);
});
