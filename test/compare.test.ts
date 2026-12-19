import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { renderReport, summarize } from '../src/report.ts';
import { runTrials, trialConfig, type Report, type Result } from '../src/trials.ts';

const env = {
  CHAT_MODEL: 'chat-local', DECISION_PROVIDER: 'jev', JEV_API_KEY: 'never-expose',
  DECISION_MODEL: 'other-model', NUM_CTX:'4096', OLLAMA_URL:'http://127.0.0.1:11435',
};

function mock(t: TestContext, failOn = -1) {
  const decisions: string[] = [];
  const prompts: { seed:number; text:string }[] = [];
  const seen: string[] = [];
  const requests = t.mock.method(globalThis,'fetch',async (url: string, init: RequestInit) => {
    const data = JSON.parse(String(init.body));
    seen.push([url, JSON.stringify(init.headers),init.body].join(' '));
    if (url.endsWith('/api/show')) return Response.json({details:{}});
    if (url.endsWith('/v1/systemone')) {
      decisions.push(data.state);
      if (decisions.length === failOn) return Response.json({answers:{}});
      return Response.json({answers:{
        emotion:{ type:'choice',choice:'calm' },
        intensity:{ type:'score',score:0 },
        uncertain:{ type:'noul',noul:0.1 },
      }});
    }
    prompts.push({seed:data.options.seed, text: JSON.stringify(data.messages)});
    const content=data.messages.at(-1).content.includes('rảnh quá')
      ? 'Nếu được chọn một bản piano cho tối nay, anh chọn bản nào?' : 'Em nghe đây.';
    return Response.json({message:{content},done:true});
  });
  return {decisions,prompts,seen,requests};
}

test('paired evaluation uses fixed synthetic context, only local APIs and identical seeds', async t => {
  const { decisions, prompts, seen, requests } = mock(t);
  const config = trialConfig(env);
  const logs: string[] = [];
  const report = await runTrials(config,false, s => logs.push(s));
  assert.equal(report.rows.length,8);
  assert.equal(summarize(report).complete,8);
  assert.equal(decisions.length,9);
  assert.equal(prompts.length,17);
  assert.ok(decisions.some(d=>d.includes('previousUserMessageForContextOnly')));
  assert.ok(prompts.filter(p=>p.text.includes('Bắp')).length === 2);
  for (const [index,row] of report.rows.entries()) {
    const [left,right] = prompts.slice(1+2*index,3+2*index);
    assert.equal(left!.seed,2301+index);
    assert.equal(left!.seed,right!.seed);
    assert.equal(row.samePrompt,left!.text===right!.text);
    assert.ok(left!.text.includes(row.scenario.text));
    assert.ok(right!.text.includes(row.scenario.text));
  }
  for (const call of requests.mock.calls) {
    assert.ok(String(call.arguments[0]).startsWith(env.OLLAMA_URL+'/'));
  }
  assert.doesNotMatch(seen.join(' '),/never-expose|Authorization|other-model|api.typesafe/);
  assert.doesNotMatch(logs.join(' '),/Em nghe đây/);
  assert.doesNotMatch(JSON.stringify(report),/never-expose|Giọng Mây cho lượt này/);
});

test('failed Tev1 decision does not create a second rules reply or contaminate the medians', async t => {
  const {prompts} = mock(t,2);
  const report = await runTrials(trialConfig(env),false,()=>{});
  assert.ok('error' in report.rows[0]!.results.systemone!);
  assert.equal(report.rows[0]!.samePrompt,undefined);
  assert.equal(prompts.length,16);
  assert.equal(summarize(report).complete,7);
});

test('rules-only mode skips Tev1 altogether', async t => {
  const { decisions, prompts, seen } = mock(t);
  const report = await runTrials(trialConfig(env),true,()=>{});
  assert.equal(decisions.length,0);
  assert.equal(prompts.length,9);
  assert.doesNotMatch(seen.join(' '),/tev1|systemone/);
  assert.deepEqual(report.methods,['rules']);
  assert.equal(summarize(report).complete,8);
});

test('missing model stops before warm-up with the exact local pull command', async t => {
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit) =>
    String(init.body).includes('tev1:0.8b') ? new Response('', {status:404}) : Response.json({details:{}}));
  await assert.rejects(runTrials(trialConfig(env),false,()=>{}),/ollama pull tev1:0\.8b/);
});

test('report uses paired samples and safely encodes model output as text', () => {
  const injected = '</script><img src=x onerror=alert(1)>$&';
  const success = (totalMs:number,answer='A'):Result => ({
    event:{emotion:'joy',intensity:2,uncertain:false}, action:'Đáp ngắn gọn',ask:false,tone:'điềm đạm',length:'một hai câu',answer,notes:[],
    decisionMs:1,totalMs,
  });
  const scenario = {title:'Bài thử', text:'Tin nhắn', hint:'Gợi ý'};
  const report: Report = {model:'local', numCtx:4096, methods:['rules','systemone'],rows:[
    {scenario,results:{rules:success(1,injected),systemone:success(8)},samePrompt:true},
    {scenario,results:{rules:success(3),systemone:success(4)},samePrompt:false},
    {scenario,results:{rules:success(100),systemone:{error:'Lỗi'}}},
  ]};
  assert.deepEqual(summarize(report),{
    times:[{method:'rules',decision:1,total:2},{method:'systemone',decision:1,total:6}],
    complete:2,failed:1,changedEmotions:0,changedBehaviors:0,changedPrompts:1,changedAnswers:1,
  });
  const other = report.rows[1]!.results.systemone!;
  assert.ok('tone' in other);
  other.tone = 'ấm áp';
  assert.equal(summarize(report).changedBehaviors,1);
  const html = renderReport(report);
  assert.doesNotMatch(html,/<img src=x/);
  const data = html.match(/id="data">(.+?)<\/script>/)![1]!;
  assert.equal(JSON.parse(data).rows[0].results.rules.answer,injected);
  report.rows = report.rows.slice(-1);
  assert.equal(summarize(report).times[0]!.total,null);
});

test('Tev1 warm-up reports an unavailable API without falling back or rating a fake result', async t => {
  const { prompts, decisions } = mock(t,1);
  await assert.rejects(runTrials(trialConfig(env),false,()=>{}),/đánh giá hợp lệ/);
  assert.equal(decisions.length,1);
  assert.equal(prompts.length,0);
});
