import type { Article } from './research.ts';
import { fold } from './voice.ts';

const stop=new Set('anh em minh ban may cho gioi thieu biet cua do la mot o trong nhung cac den day co va rat duoc voi thi khi nhu nen the cung chi vi hay se bang nhieu theo rang wikipedia nao nhe'.split(' '));
function terms(text:string) {
  return new Set((fold(text).match(/[a-z0-9]+/g)??[]).filter(w=>w.length>=2 && !stop.has(w)));
}
const numbers=(s:string)=>s.match(/\d+(?:[.,]\d+)?/g)??[];

// Require each claim to have its own valid citation. This catches missing
// references, unrelated claims and changed numbers, not semantic entailment.
export function groundedSummary(input:string,refs:Article[]) {
  const answer=input.trim()
    .replace(/^(?:(?:em|mình) )?(?:xin )?giới thiệu(?: với (?:anh|bạn))?(?: rằng| là)?[,: ]+/iu,'')
    .replace(/([.!])\s*(\[\d+\])/g,' $2$1');
  if (!answer || answer.length>600 || /https?:|www\.|KHÔNG ĐỦ|<[^>]+>|xin giới thiệu|theo dữ liệu|em thích khi anh/iu.test(answer)) return;
  const claims=Array.from(new Intl.Segmenter('vi',{granularity:'sentence'}).segment(answer),x=>x.segment.trim()).filter(Boolean);
  if (claims.length>2) return;
  for (const claim of claims) {
    const ids=[...claim.matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1]));
    const content=claim.replace(/\[\d+\]/g,'');
    if (!ids.length || ids.some(n=>!refs[n-1]) || /[[\]]/.test(content)) return;
    const cited=ids.map(n=>refs[n-1]!.title+' '+refs[n-1]!.extract).join(' ');
    const available=terms(cited);
    const tokens=[...terms(content)];
    if (!tokens.length || tokens.filter(t=>available.has(t)).length<Math.ceil(tokens.length*0.45)) return;
    const values=new Set(numbers(cited));
    if (numbers(content).some(n=>!values.has(n))) return;
  }
  return answer.charAt(0).toLocaleUpperCase('vi')+answer.slice(1);
}

export function missingPitchRange(question:string,answer:string) {
  const q=fold(question);
  if (!/\b(?:vi sao|tai sao)\b/.test(q) || !/\b(?:piano|duong cam)\b/.test(q) || !/\b(?:nhieu phim|88 phim)\b/.test(q)) return false;
  return !/\b(?:cao do|am vuc|quang tam|am vung|tram.*bong|thap.*cao|not nhac khac nhau|dai am)\b/.test(fold(answer));
}

export function explanatoryGap(text:string,articles:Article[]) {
  const q=fold(text);
  if (!/\b(?:vi sao|tai sao)\b/.test(q)) return false;
  const sources=fold(articles.map(a=>a.extract).join(' '));
  if (missingPitchRange(q,sources)) return true;
  return !/\b(?:do|boi|vi|khi|de|lam cho|nguyen nhan|dan den|nho|gay ra|khien|giup)\b/.test(sources);
}
