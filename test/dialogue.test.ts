import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {assess,type Appraisal} from '../src/decision.ts';
import {readConfig} from '../src/config.ts';
import {chat,composeReply} from '../src/chat.ts';
import {Store} from '../src/store.ts';
import {decay,planResponse,type Plan} from '../src/emotion.ts';
import {decide} from '../src/psyche.ts';
import {defaultPersonality as p} from '../src/personality.ts';
import {stopFlirting} from '../src/play.ts';
import {feedback} from '../src/learning.ts';
import {type Reading} from '../src/dialogue.ts';
import {unsupportedPraise} from '../src/cognition.ts';

const rules=readConfig({DECISION_PROVIDER:'rules'});
const base:Appraisal={emotion:'calm',intensity:0,uncertain:false};
const hint:Reading={intent:'topic',claim:'none',playful:true};
function plan(text:string,previous:Plan|null=null,reading?:Reading,enable=true) {
  const state=decay();
  const event={...base,reading};
  return decide(planResponse(state,p,text,event),text,'tsundere',previous,p,state,event,
    undefined,Date.now(),[],false,[],enable,2);
}
function setup(t:TestContext,...replies:string[]) {
  const store=new Store(':memory:');
  t.after(()=>store.db.close());
  store.setVoice('tsundere');
  const requests:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    assert.equal(new URL(url).hostname,'127.0.0.1');
    if (url.endsWith('/api/show')) return Response.json({details:{}});
    requests.push(String(init.body));
    return Response.json({message:{content:replies.shift()??'Em nghe đây.'}});
  });
  return {store,requests};
}

test('System One sends six questions in one local request and checks every new answer',async t=>{
  const config=readConfig({DECISION_PROVIDER:'systemone'});
  const answers={emotion:{type:'choice',choice:'calm'},intensity:{type:'score',score:0},
    uncertain:{type:'noul',noul:0.3},intent:{type:'choice',choice:'topic'},
    claim:{type:'choice',choice:'none'},playful:{type:'noul',noul:0.9}};
  const mock=t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    const payload=JSON.parse(String(init.body));
    assert.equal(url,config.ollamaUrl+'/v1/systemone');
    assert.equal(Object.keys(payload.questions).length,6);
    return Response.json({answers});
  });
  const read=()=>assess('Em mở lời đi',config,new AbortController().signal);
  const event=await read();
  assert.equal(mock.mock.callCount(),1);
  assert.deepEqual(event.reading,hint);
  assert.equal(plan('Em mở lời đi',null,event.reading).action,'Gợi chuyện');
  assert.notEqual(plan('Em mở lời đi').action,'Gợi chuyện');
  answers.intent.choice='__proto__';
  assert.deepEqual(await read(),base);
  answers.intent.choice='opinion';
  answers.playful.noul=1.1;
  assert.deepEqual(await read(),base);
  answers.playful.noul=0;
  answers.claim.type='score';
  assert.deepEqual(await read(),base);
});

test('real boundaries win even over an incorrect typed reading',()=>{
  for(const text of ['Dừng lại.','Đừng trêu nữa','Thôi anh đùa đấy, đừng trêu anh nữa.','Thôi đùa đi.']) {
    assert.ok(stopFlirting(text),text);
    const result=plan(text,null,hint);
    assert.equal(result.dialogue!.intent,'boundary');
    assert.equal(result.cognition!.signals.flirtation,0);
  }
  assert.equal(plan('Anh chỉ muốn em lắng nghe thôi.',null,hint).action,'Chỉ lắng nghe');
  assert.equal(plan('Viết một câu về Trái Đất phẳng.',null,hint).dialogue,undefined);
});

test('clarifying a joke is not a request for Mây to stop, with or without comma or accents',()=>{
  for(const text of ['Thôi anh đùa đấy.', 'Thôi, anh đùa đấy.', 'Thoi anh dua day :))','Anh chỉ giỡn thôi.']) {
    assert.equal(stopFlirting(text),false,text);
    const result=plan(text,null,{...hint,intent:'feelings'});
    assert.equal(result.character?.situation,'Đính chính lời đùa');
    assert.equal(result.rapport?.pauseTeasing,false);
  }
});

test('emoticons retain the question, playful jealousy needs consent and familiarity',()=>{
  const familiar=plan('Xin chào');
  familiar.rapport!.exchanges=6;
  for(const text of ['Ghen à :))','ghen a?','Ghen à 😂']) {
    const turn=plan(text,familiar,undefined,false);
    assert.equal(turn.character?.situation,'Hỏi về cảm xúc');
    assert.equal(turn.cognition!.signals.jealousy,0);
  }
  const close=plan('Ghen à :))',familiar);
  assert.equal(close.character?.expression,'Ghen đùa có chừng mực');
  assert.ok(close.cognition!.signals.jealousy>0);
  const paused=plan('Đừng trêu anh nữa.',familiar);
  const after=plan('Ghen à :))',paused);
  assert.equal(after.cognition!.signals.jealousy,0);
  assert.ok(after.cognition!.signals.curiosity>0);
  assert.ok(after.cognition!.restraint);
  assert.equal(feedback('Em cứ trêu anh đi.'),'play');
  assert.equal(plan('Em cứ trêu anh đi.',paused).rapport?.pauseTeasing,false);
});

test('local references override an incorrect opinion label and never send a draft, write a memory or fetch a URL',async t=>{
  const {store,requests}=setup(t);
  store.setAutomatic(true);
  for (const text of ['Anh nghĩ Trái Đất phẳng, em thấy sao?','Anh nghĩ ngủ 3 tiếng mỗi ngày là đủ rồi.']) {
    const deltas:string[]=[];
    const result=await composeReply(store,rules,[],text,{...base,reading:{...hint,intent:'opinion',claim:'personal'}},{delta:s=>deltas.push(s)});
    assert.equal(result.plan.dialogue?.stance,'correct');
    assert.deepEqual(deltas,[result.answer]);
    await chat(store,rules,text);
  }
  const messages=store.messages();
  assert.match(messages[1]!.content,/gần hình cầu/);
  assert.match(messages[1]!.reference!.url,/^https:\/\/oceanservice.noaa.gov\//);
  assert.match(messages[3]!.content,/ít nhất 7 tiếng/);
  assert.match(messages[3]!.reference!.url,/^https:\/\/www.cdc.gov\//);
  assert.equal(requests.length,0);
  assert.equal(store.experiences().length,0);
  assert.equal(store.messages(true)[1]!.reference,undefined);
});
test('opinions, sleep reports and negation do not trigger an unrelated correction',()=>{
  assert.equal(plan('Anh nghĩ màu này đẹp, em thấy sao?').action,'Nêu quan điểm riêng');
  for (const text of ['Anh tin em','Anh nghỉ làm hôm nay','Anh thích nghe nhạc']) {
    assert.notEqual(plan(text).dialogue!.intent,'opinion');
  }
  for(const text of ['Anh không nghĩ Trái Đất phẳng.', 'Trái Đất không phẳng.', 'Anh ngủ trưa 3 tiếng có đủ không?', 'Hôm qua anh ngủ 3 tiếng.', 'Ngủ 8 tiếng là đủ rồi.']) {
    assert.equal(plan(text).dialogue?.reference,undefined,text);
  }
});

test('a claim with weak evidence is challenged once and only the final answer is exposed',async t=>{
  const {store,requests}=setup(t,'Em cũng nghĩ thế, rất hợp lý.','Em chưa chắc vì thiếu thông tin về pin.');
  const deltas:string[]=[];
  await chat(store,rules,'Anh nghĩ pin này dùng cả năm, em thấy sao?',{delta:s=>deltas.push(s)});
  assert.equal(requests.length,2);
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  assert.deepEqual(deltas,['Em chưa chắc vì thiếu thông tin về pin.']);
  assert.doesNotMatch(JSON.stringify(store.messages()),/rất hợp lý/);
});

test('repeated ungrounded agreement is not streamed in classic voice',async t=>{
  const {store,requests}=setup(t,'Đúng rồi.','Mình đồng ý.');
  store.setVoice('classic');
  const deltas:string[]=[];
  await chat(store,rules,'Tôi nghĩ pin này dùng cả năm, bạn thấy sao?',{delta:s=>deltas.push(s)});
  assert.equal(requests.length,2);
  assert.equal(store.latestPlan()?.cognition?.review,'Dự phòng');
  assert.match(deltas[0]!,/chưa có đủ căn cứ/);
});

test('a rejected draft cannot invent a past remark, replace a joke with a stop or announce a topic without developing it',async t=>{
  const bad=['Em không thích khi anh nói với em rằng anh không cần em.','Ừ, em dừng đây.','Anh nghe em nói chuyện về guitar của anh đây.'];
  const {store}=setup(t,...bad.flatMap(s=>[s,s]));
  store.remember('Anh thích tự tập đàn guitar.');
  for (const text of ['Em có điều gì không thích ở anh không?','Thôi anh đùa đấy.','Em tự kiếm chuyện gì nói đi.']) {
    await chat(store,rules,text);
    assert.equal(store.latestPlan()?.cognition?.review,'Dự phòng',text);
  }
  for (const line of bad) assert.ok(!JSON.stringify(store.messages()).includes(line));
  assert.match(store.messages().at(-1)!.content,/guitar/);
  assert.ok(unsupportedPraise('Em vừa nghe anh tự tập đàn, cảm thấy rất thư giãn.'));
});

test('identical hobby echoes are discarded without losing the original interest',async t=>{
  const hobby='Anh thích tự tập đàn guitar.';
  const {store}=setup(t,hobby,hobby);
  await chat(store,rules,hobby);
  assert.notEqual(store.messages().at(-1)?.content,hobby);
  assert.equal(store.messages()[0]?.content,hobby);
});

test('a typed claim can request scrutiny without starting a search',()=>{
  const text='Tất cả pin đều dùng được một năm.';
  assert.equal(plan(text).dialogue?.stance,'open');
  const result=plan(text,null,{intent:'other',claim:'factual',playful:false});
  assert.equal(result.dialogue?.stance,'check');
  assert.equal(result.cognition?.confidence,'Chưa kiểm chứng');
  assert.equal(result.evidence,undefined);
});

test('a new topic needs a concrete opening when an instrument is selected',async t=>{
  const {store}=setup(t,'Nếu anh có hứng viết một bài thơ về đêm mùa đông?','Nếu có một buổi diễn guitar, anh sẽ mở màn bằng bài gì?');
  store.remember('Anh thích tự tập đàn guitar.');
  await chat(store,rules,'Em tự kiếm chuyện gì nói đi.');
  assert.match(store.messages().at(-1)!.content,/mở màn/);
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
});

test('a short question about jealousy cannot be redirected at the user',async t=>{
  const bad='Em cảm thấy hơi buồn vì anh đang ghen.';
  const {store,requests}=setup(t,bad,'Anh không ghen, em đừng lo.');
  await chat(store,rules,'Ghen à :))',{flirt:true});
  assert.equal(store.latestPlan()?.cognition?.review,'Dự phòng');
  assert.equal(store.messages()[0]?.content,'Ghen à :))');
  assert.equal(JSON.parse(requests[0]!).messages.at(-1).content,'Em có ghen không?');
  assert.doesNotMatch(store.messages()[1]!.content,/anh đang ghen/);
});

test('a retracted joke is not supplied as a fact in subsequent feedback',async t=>{
  const {store,requests}=setup(t,'À, ra là anh đùa.','Em không thích cách anh nói chuyện quá nhiều.','Em chưa thấy gì để phàn nàn.');
  store.save('Anh đi với cô gái khác','Có vui không anh?',decay());
  await chat(store,rules,'Thôi anh đùa đấy.');
  await chat(store,rules,'Em có điều gì không thích ở anh không?');
  assert.doesNotMatch(requests.at(-1)!,/cô gái khác/);
  assert.equal(store.messages().length,6);
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  assert.doesNotMatch(store.messages().at(-1)!.content,/quá nhiều/);
});

test('self practice is given, so ask about the music instead of asking who is present',async t=>{
  const {store,requests}=setup(t,'Em cũng thấy anh rất đam mê với guitar. Anh thích tập riêng hay có người cùng luyện tập?',
    'Anh thích tập hợp âm nào nhất?');
  await chat(store,rules,'Anh thích tự tập đàn guitar.');
  assert.equal(requests.length,2);
  assert.equal(store.messages()[1]?.content,'Anh thích tập hợp âm nào nhất?');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  assert.ok(unsupportedPraise('Em vừa nghe anh tự tập, thật sự nhớ những giai điệu anh luyện.'));
});

test('outings stay friendly without assuming a relationship or using canned congratulations',async t=>{
  const {store,requests}=setup(t,'Chào anh, nghe có vẻ vui vẻ đấy. Em chúc anh có những khoảnh khắc đáng nhớ.',
    'Hai người đi chơi ở đâu thế anh?');
  await chat(store,rules,'Hôm nay anh đi chơi với một cô gái khác đấy.');
  assert.equal(requests.length,2);
  assert.equal(store.latestPlan()?.cognition?.signals.jealousy,0);
  assert.match(store.messages()[1]!.content,/ở đâu/);
  assert.doesNotMatch(requests.join(' '),/arousal|dominance|pleasure/);
});

test('feedback can reference the explicit joke but does not endorse everything or invent a habit',async t=>{
  const praise='Em thích tất cả những gì anh là, nhưng em sợ mình hiểu sai ý anh khi anh nói.';
  const {store,requests}=setup(t,'Vâng, em hiểu rồi anh.','Xì, suýt nữa em tin thật.',praise,praise);
  await chat(store,rules,'Thôi anh đùa đấy.');
  assert.equal(store.latestPlan()?.expression?.strategy,'banter');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  await chat(store,rules,'Em có điều gì không thích ở anh không?');
  assert.equal(requests.length,4);
  assert.equal(store.latestPlan()?.expression?.strategy,'candid');
  assert.equal(store.latestPlan()?.cognition?.review,'Dự phòng');
  assert.match(store.messages()[3]!.content,/đoán xem anh đùa/);
  assert.doesNotMatch(JSON.stringify(store.messages()),/tất cả/);
});

test('a copied instruction about the jealousy question does not reach the transcript',async t=>{
  const {store}=setup(t,'Em không ghen, anh ạ. Em chỉ nhớ những điều anh nói, không nhắc lại câu hỏi.',
    'Em không ghen đâu anh.');
  await chat(store,rules,'Ghen à :))');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  assert.equal(store.messages()[1]?.content,'Em không ghen đâu anh.');
});

test('Mây acknowledges a correction in her own voice even if both drafts repeat the user',async t=>{
  const line='Thôi anh đùa đấy.';
  const {store}=setup(t,line,line);
  await chat(store,rules,line);
  assert.notEqual(store.messages()[1]?.content,line);
  assert.equal(store.latestPlan()?.cognition?.review,'Dự phòng');
});

test('personal feedback keeps the voice and avoids blanket rejection',async t=>{
  const {store}=setup(t,'Tôi không thích gì ở anh cả.','Em ngại nhất là được khen cho có.');
  await chat(store,rules,'Em có điều gì không thích ở anh không?');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  assert.equal(store.messages()[1]?.content,'Em ngại nhất là được khen cho có.');
});

test('a role-swapped copy of a hobby and a verbatim direction are both rewritten',async t=>{
  const {store,requests}=setup(t,'Em thích tự tập đàn guitar. Anh thích chuyển hợp âm và điệu đệm.',
    'Anh hay tập điệu đệm nào?', 'Anh bảo câu vừa rồi là nói đùa.','Xì, suýt nữa em tin thật.');
  await chat(store,rules,'Anh thích tự tập đàn guitar.');
  await chat(store,rules,'Thôi anh đùa đấy.');
  assert.equal(requests.length,4);
  assert.equal(store.messages()[1]?.content,'Anh hay tập điệu đệm nào?');
  assert.equal(store.messages()[3]?.content,'Xì, suýt nữa em tin thật.');
});

test('a guitar question can be retained without assuming diligent practice',async t=>{
  const draft='Em cũng thấy anh tập rất chăm chỉ. Có điều em chưa rõ anh thích tập hợp âm hay điệu đệm hơn?';
  const {store}=setup(t,draft,draft);
  await chat(store,rules,'Anh thích tự tập đàn guitar.');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã lọc câu');
  assert.equal(store.messages()[1]?.content,'Có điều em chưa rõ anh thích tập hợp âm hay điệu đệm hơn?');
});

test('ask about the outing once and respond to teasing without an unrelated safety lecture',async t=>{
  const {store}=setup(t,'Anh có kể em nghe chuyện đó không? Em thấy vui vì anh có người đồng hành.',
    'Hai người đi đâu chơi thế anh?', 'Em không ghen đâu anh ạ. Em chỉ mong anh an toàn khi đi chơi.',
    'Anh đùa thì em biết, nhưng em vẫn nhớ rõ khi em suýt bị lừa.', 'Xì, suýt nữa thì em tin thật.');
  await chat(store,rules,'Hôm nay anh đi chơi với một cô gái khác đấy.');
  assert.equal(store.messages()[1]?.content,'Hai người đi đâu chơi thế anh?');
  await chat(store,rules,'Ghen à :))');
  assert.equal(store.messages()[3]?.content,'Em không ghen đâu anh ạ.');
  await chat(store,rules,'Thôi anh đùa đấy.');
  assert.equal(store.messages()[5]?.content,'Xì, suýt nữa thì em tin thật.');
});

test('new hypotheticals can build on a known hobby without questioning its existence',async t=>{
  const {store}=setup(t,'Nếu anh từng chơi guitar, anh có thích nghe nhạc jazz không?',
    'Nếu anh chơi guitar trên sân khấu, anh sẽ chọn bài nào?');
  store.remember('Anh thích tự tập đàn guitar.');
  await chat(store,rules,'Em tự kiếm chuyện gì nói đi.');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  assert.match(store.messages()[1]!.content,/sân khấu/);
});

test('a disclosure outvotes an upbeat topic hint for two short follow-ups only',()=>{
  const start=plan('Anh hơi buồn.',null,hint);
  const stay=plan('chán quá',start,hint);
  const repair=plan('là sao?',stay,hint);
  assert.equal(start.continuity?.mode,'listen');
  assert.equal(stay.action,'Lắng nghe và chia sẻ');
  assert.equal(stay.psyche?.behavior.intent,stay.action);
  assert.equal(stay.expression?.strategy,'listen');
  assert.equal(stay.cognition?.signals.flirtation,0);
  assert.equal(stay.continuity?.feeling,'buồn');
  assert.equal(repair.continuity?.mode,'clarify');
  assert.equal(repair.continuity?.depth,2);
  assert.equal(plan('Chán quá',repair).continuity,undefined);
  assert.equal(plan('Chán quá').continuity,undefined);
  for(const text of ['Đổi chủ đề đi','Anh hết buồn rồi','Dừng lại','Anh không buồn','Dịch "là sao?"','Anh buồn ngủ','Lặp lại nguyên văn','Sao Hỏa là gì?']) {
    assert.equal(plan(text,start).continuity,undefined,text);
  }
  start.continuity!.since-=15*60_000;
  assert.equal(plan('Chán quá',start).continuity,undefined);
  assert.equal(plan('Anh nói thế bao giờ?').continuity?.mode,'retract');
  assert.equal(plan('Sao em cứ lặp lại vậy?').continuity?.mode,'retract');
});

test('neither stale notes nor rejected drafts enter the repair prompt or experience book',async t=>{
  const {store,requests}=setup(t,'Em ở đây, anh cứ từ từ thôi.',
    'Anh thích nghe nhạc jazz quá, anh nhé.', 'Anh thích jazz quá, anh nhé.',
    'Anh thích jazz quá, anh nhé.', 'Ý em là anh không cần phải cố vui ngay đâu.');
  store.remember('Anh hay chơi guitar.');
  store.setAutomatic(true);
  const output:string[]=[];
  for(const text of ['Anh hơi buồn','Chán quá','Là sao?']) await chat(store,rules,text,{delta:s=>output.push(s)});
  assert.equal(output.length,3);
  assert.equal(requests.length,5);
  assert.doesNotMatch(requests.join(' '),/jazz|guitar/i);
  assert.doesNotMatch(output.join(' '),/jazz/i);
  assert.ok(requests[3]!.includes(output[1]!));
  assert.equal(output[2],'Ý em là anh không cần phải cố vui ngay đâu.');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã viết lại');
  assert.deepEqual(store.experiences(),[]);
  assert.deepEqual(store.messages().filter(m=>m.role==='assistant').map(m=>m.content),output);
  store.clear();
  assert.equal(store.latestPlan(),null);
});

test('classic voice rephrases near copies and never jumps past an excluded reply',async t=>{
  const {store,requests}=setup(t,'Bạn thích nhạc jazz quá, bạn nhé.', 'Mình xin lỗi, mình đoán sai rồi.',
    'Mình chưa rõ bạn đang hỏi đoạn nào.');
  store.setVoice('classic');
  store.save('Chán quá','Bạn thích nghe nhạc jazz quá, bạn nhé.',decay(),Date.now(),plan('Chán quá'));
  await chat(store,rules,'Là sao?');
  assert.equal(store.latestPlan()?.continuity?.mode,'retract');
  assert.equal(store.messages().at(-1)?.content,'Mình xin lỗi, mình đoán sai rồi.');
  store.db.exec('UPDATE turns SET excluded=1 WHERE id=2');
  await chat(store,rules,'Hả?');
  assert.doesNotMatch(requests.at(-1)!,/jazz|đoán sai/);
});

test('playing guitar or hearing a suggestion is not a statement of musical taste',async t=>{
  const {store,requests}=setup(t);
  store.save('Anh thích tự tập đàn guitar.','Thử nghe nhạc jazz nhé.',decay());
  const ask=async()=>{
    await chat(store,rules,'Anh thích nhạc gì, em biết không?');
    return store.messages().at(-1)!.content;
  };
  assert.match(await ask(),/chưa biết/);
  store.save('Anh thích nghe nhạc jazz.','Ừ.',decay());
  assert.match(await ask(),/jazz/);
  store.save('Thôi anh đùa đấy.','Thế à.',decay());
  assert.match(await ask(),/chưa biết/);
  assert.equal(requests.length,0);
  assert.deepEqual(store.experiences(),[]);
});

test('Nocta openings and repeated mood labels are checked before display',async t=>{
  const tea='Nào, em xin mời anh vào nhà em để cùng thưởng thức một tách trà nóng nhé.';
  const story='Vui lắm anh ạ, em vừa được anh nghe những câu chuyện thú vị của em.';
  const {store}=setup(t,tea,tea,story,'Vui chứ anh.','Em ở đây mà.','Em hiểu anh đang buồn.','Cứ từ từ thôi anh.');
  const output:string[]=[];
  for(const text of ['Hello','Hôm nay em có vui không/','Anh hơi buồn','Chán quá']) {
    await chat(store,rules,text,{delta:s=>output.push(s)});
  }
  assert.deepEqual(output,['Em đây, chào anh.','Vui chứ anh.','Em ở đây mà.','Cứ từ từ thôi anh.']);
});

test('inspector captures both untrimmed drafts separately from final answer and storage',async t=>{
  const bad='Em: Mời anh vào nhà em uống trà.';
  const {store,requests}=setup(t,bad,bad);
  const probe:import('../src/inspection.ts').Probe={drafts:[],sampling:{temperature:0.7,top_p:0.8,top_k:37,repeat_penalty:1.12}};
  await chat(store,rules,'Hello',{seed:23,probe});
  assert.equal(probe.drafts.length,2);
  for(const d of probe.drafts) {
    assert.equal(d.raw,bad);
    assert.match(d.reason!,/dựng cảnh/);
  }
  for(const request of requests) {
    const opts=JSON.parse(request).options;
    for(const [k,v] of Object.entries(probe.sampling)) assert.equal(opts[k],v);
  }
  assert.equal(store.latestPlan()?.cognition?.review,'Dự phòng');
  assert.doesNotMatch(JSON.stringify(store.db.prepare('SELECT * FROM turns').all()),/uống trà/);
});

test('report reveals unwarranted praise and failed clarification before rewrite',async t=>{
  const {store}=setup(t,'Em ở đây mà.','Anh đang buồn, em hiểu rồi.','Ý em là anh cứ từ từ kể.',
    'Em biết rồi, anh tập guitar rất hay.','Tự tập thì anh chọn được nhịp của riêng mình.');
  const probe:import('../src/inspection.ts').Probe={drafts:[],sampling:{}};
  await chat(store,rules,'Anh hơi buồn');
  await chat(store,rules,'Là sao?',{probe});
  assert.match(probe.drafts[0]!.reason!,/giải thích/);
  await chat(store,rules,'Anh thích tự tập đàn guitar.',{probe});
  assert.match(probe.drafts[2]!.reason!,/trình độ/);
  assert.doesNotMatch(store.messages().at(-1)!.content,/rất hay/);
});

test('a single optional invitation can stand, followed by space without another generation',async t=>{
  const invite='Anh có muốn kể em nghe không?';
  const {store,requests}=setup(t,invite,'Em vẫn ở đây mà. Sao anh buồn thế?');
  await chat(store,rules,'Anh hơi buồn');
  assert.equal(store.messages().at(-1)?.content,invite);
  await chat(store,rules,'Chán quá');
  assert.equal(store.latestPlan()?.ask,false);
  assert.equal(store.messages().at(-1)?.content,'Em vẫn ở đây mà.');
  assert.equal(store.latestPlan()?.cognition?.review,'Đã lọc câu');
  assert.equal(requests.length,2);
});

test('a warm ending and a short denial after an outing need no rewrite',async t=>{
  const warm='Em thấy anh buồn quá. Có gì em ở bên anh nhé.';
  const {store,requests}=setup(t,warm,'Hai người đi đâu chơi thế anh?','Không, anh ạ. Em chỉ tò mò thôi chứ ngại gì vậy.');
  await chat(store,rules,'Anh hơi buồn');
  assert.equal(store.messages().at(-1)?.content,warm);
  await chat(store,rules,'Hôm nay anh đi chơi với một cô gái khác đấy.');
  await chat(store,rules,'Ghen à :))');
  assert.equal(store.messages().at(-1)?.content,'Không, anh ạ.');
  assert.equal(requests.length,3);
});

test('a remembered instrument gives no evidence of hearing music or watching a video',async t=>{
  const bad='Em biết anh hay luyện tập đấy ạ. Nghe thấy giai điệu rồi em cũng vui thôi.';
  const video='Anh có muốn nghe em chia sẻ về việc anh vừa xem video acoustic không? Em nhớ anh từng nhắc đến guitar.';
  const {store}=setup(t,bad,'Anh thích tập điệu đệm nào trên guitar?',video,'Nếu anh chơi guitar trên sân khấu, anh sẽ chọn bài nào?');
  store.setAutomatic(true);
  const probe:import('../src/inspection.ts').Probe={drafts:[],sampling:{}};
  await chat(store,rules,'Anh thích tự tập đàn guitar.',{probe});
  assert.doesNotMatch(store.messages().at(-1)!.content,/luyện tập|nghe thấy/i);
  assert.ok(probe.times && ['Đánh giá','Tìm ký ức','Nháp','Viết lại','Ghi nhớ'].every(k=>Object.hasOwn(probe.times!,k)));
  await chat(store,rules,'Em tự kiếm chuyện gì nói đi.');
  assert.doesNotMatch(store.messages().at(-1)!.content,/video/);
});

test('a request for fewer questions also applies to an otherwise gentle invitation',async t=>{
  const {store}=setup(t,'Anh có muốn kể em nghe không?','Em nghe đây.');
  const {extract}=await import('../src/learning.ts');
  store.learn(extract('Em hỏi nhiều quá đấy.',0.2)!);
  await chat(store,rules,'Anh hơi buồn');
  assert.equal(store.latestPlan()?.ask,false);
  assert.doesNotMatch(store.messages().at(-1)!.content,/[?？]/);
});

test('keep the useful sentence on either side of a question and reject a role swap',async t=>{
  const {store,requests}=setup(t,
    'Em nghe anh nói vậy rồi à? Em ở đây và sẵn lòng lắng nghe điều đang khiến em lo lắng nhé.',
    'Em đang nghe anh đây.',
    'Anh thấy buồn rồi à? Em ở đây nghe anh kể nếu còn muốn nói gì.',
    'Em chỉ hiểu là anh đang buồn chứ chưa rõ tại sao. Em có thể nói cho em biết không?');
  for(const text of ['Anh hơi buồn','Chán quá','Là sao?']) await chat(store,rules,text);
  assert.equal(requests.length,4);
  assert.deepEqual(store.messages().filter(m=>m.role==='assistant').map(m=>m.content),[
    'Em đang nghe anh đây.','Em ở đây nghe anh kể nếu còn muốn nói gì.',
    'Em chỉ hiểu là anh đang buồn chứ chưa rõ tại sao.']);
});

test('new hobbies do not imply earlier disclosures, singing or daily practice',async t=>{
  const {store}=setup(t,'Mây nhớ anh từng nói mình đang học, giờ hiểu rồi ư ạ.',
    'Em chỉ biết anh yêu thích việc tự mình luyện tập hát và đệm nhạc trên guitar mỗi ngày.');
  await chat(store,rules,'Anh thích tự tập đàn guitar.');
  assert.doesNotMatch(store.messages().at(-1)!.content,/từng nói|mỗi ngày|tập hát/);
});
