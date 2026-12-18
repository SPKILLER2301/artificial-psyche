import test from 'node:test';
import assert from 'node:assert/strict';
import {selectArticles} from '../src/research.ts';
import {explanatoryGap,groundedSummary} from '../src/grounding.ts';
import {unsupportedPraise} from '../src/cognition.ts';
import {gogReleases,networkFailure} from '../src/wiki.ts';

const article=(title:string,extract:string)=>({title,extract,url:'https://vi.wikipedia.org/?curid=1'});
const mars=article('Sao Hỏa','Sao Hỏa là hành tinh thứ tư trong Hệ Mặt Trời.');
const piano=article('Dương cầm','Piano hay dương cầm là nhạc cụ dùng búa gõ vào dây.');

test('a definition or exact title outranks a film, a composer or a military operation',()=>{
  assert.deepEqual(selectArticles('piano',[article('Mozart','Mozart chơi piano.'),article('Đào, phở và piano','Một bộ phim.'),piano]),[piano]);
  assert.deepEqual(selectArticles('sao hoa',[article('Chiến dịch Sao Hỏa','Một chiến dịch.'),mars,article('Sao Kim bắn tim sao Hỏa','Phim.')]),[mars]);
  assert.deepEqual(selectArticles('piano',[mars]),[]);
  assert.equal(explanatoryGap('Vì sao piano có nhiều phím?',[piano]),true);
  assert.equal(explanatoryGap('Vì sao piano có nhiều phím?',[article('Đàn','Để chơi nhiều cao độ.')]),false);
});

test('check citations and numbers per sentence and omit formal introductions',()=>{
  assert.equal(groundedSummary('Em xin giới thiệu với anh rằng Sao Hỏa là hành tinh thứ tư. [1]',[mars]),'Sao Hỏa là hành tinh thứ tư [1].');
  for(const answer of ['Sao Hỏa là hành tinh [2].','Sao Hỏa là hành tinh. Piano là nhạc cụ [2].',
    'Piano có 88 phím [2].','Sao Hỏa là hành tinh [1]. Piano có 88 phím [2].','Sao Hỏa là hành tinh [9].']) {
    assert.equal(groundedSummary(answer,[mars,piano]),undefined,answer);
  }
});

test('unfounded talent and invented shared history are distinct from a genuine question',()=>{
  assert.ok(unsupportedPraise('Em nhớ lúc anh vừa bắt đầu tập, còn ngại lắm.'));
  assert.ok(unsupportedPraise('Em sẽ ở đây lắng nghe anh chơi.'));
  assert.ok(unsupportedPraise('Anh chơi rất hay.'));
  assert.equal(unsupportedPraise('Anh tập chuyển hợp âm nào trước?'),false);
});

test('diagnostics do not echo URLs, exception messages or network details',()=>{
  for (const [code,pattern] of [['ENOTFOUND',/DNS/],['CERT_HAS_EXPIRED',/TLS/],['ETIMEDOUT',/thời gian/]] as const) {
    const result=networkFailure(new Error('private URL',{cause:{code}}));
    assert.match(result,pattern);
    assert.doesNotMatch(result,/private/);
  }
  assert.equal(networkFailure(new Error('HTTP 403')),'HTTP 403');
  assert.equal(networkFailure(new Error('HTTP 403 private')),'không kết nối được');
});

test('GOG rejects unsafe slugs, duplicates, demos, invalid and unreleased games',async t=>{
  const valid={productType:'game',productState:'default',slug:'sample',title:'Sample',releaseDate:'2026.03.01'};
  const invalid=[{slug:'../test'},{title:'Sample Demo'},{productType:'dlc'},{productState:'preorder'},
    {releaseDate:'2026.03.02'},{releaseDate:'2026.02.30'},{releaseDate:'2025.03.01'}];
  t.mock.method(globalThis,'fetch',async()=>Response.json({products:[...invalid.map(x=>({...valid,...x})),valid,valid]}));
  const result=await gogReleases(new AbortController().signal,Date.parse('2026-03-01T00:00:00Z'));
  assert.equal(result.articles.length,1);
  assert.equal(result.articles[0]?.extract,'Ngày phát hành theo GOG · 2026-03-01');
});
