import { fold } from './voice.ts';
import { nearCopy } from './continuity.ts';
import type { Config } from './config.ts';
import { inventedEpisode, unsupportedHabit, unsupportedPraise } from './cognition.ts';

export type Draft={raw:string; checked?:string; reason?:string; truncated:boolean};
type Timings=Partial<Record<'Đánh giá'|'Tìm ký ức'|'Nháp'|'Viết lại'|'Ghi nhớ',number>>;
export function elapsed(probe:Probe|undefined,key:keyof Timings,start:number) {
  if(!probe) return;
  const times:Timings=probe.times??={};
  times[key]=(times[key]??0)+Math.round(performance.now()-start);
}
export function breakdown(times?:Timings) {
  return Object.entries(times??{}).map(([stage,ms])=>stage+' '+ms+' ms').join(' · ');
}
export type Probe={times?:Timings;drafts:Draft[]; sampling:Record<string,number>};

export function sampling(args:string[]) {
  const limits:Record<string,[number,number]>={temperature:[0,2],top_p:[0,1],top_k:[0,200],repeat_penalty:[0.1,3]};
  const options:Record<string,number>={temperature:0.4};
  for(const arg of args) {
    const match=/^--([a-z_-]+)=(\d+(?:\.\d+)?)$/.exec(arg);
    if (!match) throw Error('Tham số cần dạng --temperature=0.4, --top-p=0.9, --top-k=40 hoặc --repeat-penalty=1.1');
    const key=match[1]!.replaceAll('-','_'), value=Number(match[2]);
    if(!Object.hasOwn(limits,key)) throw Error('Không hỗ trợ '+arg);
    const [min,max]=limits[key]!;
    if(value<min || value>max || (key==='top_k' && !Number.isInteger(value))) throw Error(key+' ngoài khoảng '+min+'–'+max);
    options[key]=value;
  }
  return options;
}

export function recordCheck(probe:Probe|undefined,checked:string,reason?:string) {
  const draft=probe?.drafts.at(-1);
  if(draft) Object.assign(draft,{checked,reason});
}

export type Row={times?:Timings;notice:string;text:string;answer:string;drafts:Draft[];review:string;ms:number;repeat:boolean;unsupported:boolean};
export function summarize(model:Config['model'],rows:Row[]) {
  const generated=rows.filter(r=>r.drafts.length);
  const ratio=(n:number,d:number)=>d?n+'/'+d+' ('+Math.round(100*n/d)+'%)':'—';
  const times=generated.slice(1).map(r=>r.ms).sort((a,b)=>a-b);
  const mid=Math.floor(times.length/2);
  return {
    Model:model,'Lượt':rows.length,'Lượt gọi chat':generated.length,
    'Đầu (ms)':generated[0]?.ms??'—',
    'Trung vị sau lượt đầu (ms)':times.length?Math.round((times[mid]!+times[Math.floor((times.length-1)/2)]!)/2):'—',
    'Viết lại':ratio(generated.filter(r=>r.drafts.length>1).length,generated.length),
    'Dự phòng':ratio(rows.filter(r=>r.review==='Dự phòng').length,rows.length),
    'Lặp (nháp đầu)':ratio(generated.filter(r=>r.repeat).length,generated.length),
    'Nghi thiếu căn cứ':ratio(generated.filter(r=>r.unsupported).length,generated.length),
  };
}

// Short social openings have no evidence of a physical meeting or shared activity.
export function openingIssue(answer:string,input:string) {
  const prompt=fold(input.split('\n')[0]!).replace(/[ ?!.,/]+$/,'');
  if (!/^(?:hello|hi|xin chao|chao(?: em| may)?|(?:hom nay )?(?:em|may) (?:hom nay )?(?:co )?vui (?:khong|ko))$/.test(prompt)) return false;
  return /\b(?:vao nha|nha em|moi anh|uong tra|tach tra|dang (?:ngoi |nam )?(?:doc sach|xem phim|nghe nhac)|vua (?:nhan(?! tin\b)|duoc|ke|nghe|di|gap)|anh (?:da |vua )?(?:nghe|ke)|cau chuyen|mot cau ngan|khong noi gi them|chi viet|xung em|khong hoi them)\b/.test(fold(answer));
}

export function flags(drafts:Draft[],prior:string,hobby:boolean,text:string) {
  const first=drafts[0];
  const repeatedSentence=prior.trim().length>=14 && first?.raw.trim().startsWith(prior.trim());
  return {
    repeat:!!(first && prior && (repeatedSentence || first.raw.trim()===prior.trim() || nearCopy(first.raw,prior))),
    unsupported:!!first && (inventedEpisode(first.raw) || openingIssue(first.raw,text) || (hobby && (unsupportedPraise(first.raw)||unsupportedHabit(first.raw,text)))),
  };
}

const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function renderInspection(runs:{model:string;provider:string;rows:Row[]}[],options:Probe['sampling']) {
  const stats=runs.map(r=>summarize(r.model,r.rows));
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
<title>Mây · Kiểm tra model</title><style>
body{max-width:1100px;margin:4vw auto;padding:0 4vw;background:#faf8f2;color:#193c36;font:16px/1.55 system-ui}
h1,h2{font:normal 2em Georgia,serif}h2{font-size:1.4em;margin:2em 0 .6em}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:1em}
article{padding:1em;background:white;border:1px solid #d6e4db;border-radius:14px;overflow-wrap:anywhere}
p{white-space:pre-wrap;margin:.4em 0 1em}strong,small{color:#846025}footer{background:#e3f2ea;padding:1em;border-radius:10px}
div{overflow:auto}table{border-collapse:collapse;background:white}td,th{text-align:left;padding:.6em;border-bottom:1px solid #ddd;min-width:95px}
</style><h1>Mây · Kiểm tra model</h1>
<p>Hội thoại mẫu độc lập · Seed 23 · ${escape(JSON.stringify(options))}</p>
<div><table><tr>${Object.keys(stats[0]!).map(k=>'<th>'+escape(k)+'</th>').join('')}</tr>
${stats.map(s=>'<tr>'+Object.values(s).map(v=>'<td>'+escape(String(v))+'</td>').join('')+'</tr>').join('')}</table></div>
<p>Độ trễ tính cả đánh giá và viết lại. Lặp và nghi thiếu căn cứ chỉ là cảnh báo theo mẫu từ trên nháp đầu. Hãy đọc lại để xác minh.</p>
${runs[0]!.rows.map((row,i)=>`<h2>${i+1}. ${escape(row.text)}</h2><section>${runs.map(run=>{
    const r=run.rows[i]!;
    return `<article><b>${escape(run.model)} · ${escape(run.provider)}</b><p>${r.ms} ms · ${escape(r.review)}${r.repeat?' · Lặp':''}${r.unsupported?' · Nghi thiếu căn cứ':''}</p>
<small>${escape(breakdown(r.times))}</small>
${r.drafts.map((d,j)=>`<strong>${j?'Viết lại':'Nháp gốc'}${d.truncated?' · Chạm giới hạn':''}</strong><p>${escape(d.raw)}</p>
${d.checked!==undefined && d.checked!==d.raw?'<p>Sau xử lý · '+escape(d.checked)+'</p>':''}
${d.reason?'<p><small>Kiểm tra · '+escape(d.reason)+'</small></p>':''}`).join('')}
<footer><b>Mây trả lời</b><p>${escape(r.answer)}</p>${escape(r.notice)}</footer></article>`;
  }).join('')}</section>`).join('')}</html>`;
}
