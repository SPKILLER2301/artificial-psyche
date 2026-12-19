// Public lookups never receive the conversation or personal notes.
export function validQuery(q: string) {
  return q.length>0 && q.length<=80 && /^[\p{L}\p{M}\p{N} '’()-]+$/u.test(q)
    && !/(?:\d[ -]?){8}|(?:password|mật khẩu|token|api key|sk-)/iu.test(q);
}

type Article = {pageid:number; title:string; extract:string; index:number};
function isArticle(x: unknown): x is Article {
  if (!x || typeof x!=='object') return false;
  const a = x as Partial<Article>;
  return Number.isSafeInteger(a.pageid) && a.pageid!>0 && Number.isSafeInteger(a.index)
    && typeof a.title==='string' && typeof a.extract==='string' && !!a.extract.trim();
}

export async function lookup(query: string, signal: AbortSignal, detailed = false) {
  if (!validQuery(query)) throw Error('Invalid query');
  const url = new URL('https://vi.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action:'query',generator:'search',gsrsearch:query,gsrlimit:'3',prop:'extracts',
    exintro:'1',explaintext:'1',exchars:detailed?'1600':'450',exlimit:'3',format:'json',formatversion:'2',
  }).toString();
  const data = await readPublic(url,signal);
  if (data.error || (!Array.isArray(data.query?.pages) && data.query?.searchinfo?.totalhits!==0)) {
    throw Error('Unexpected response');
  }
  const pages: unknown[] = data.query.pages ?? [];
  const articles = pages.filter(isArticle).sort((a,b)=>a.index-b.index).slice(0,3).map(a=>({
    title:a.title.slice(0,180), extract:a.extract.trim().slice(0,detailed?1660:520),
    url:'https://vi.wikipedia.org/?curid='+a.pageid,
  }));
  return {articles, accessed:new Date().toISOString()};
}

async function readPublic(url: URL, signal: AbortSignal, limit = 128*1024) {
  const response = await fetch(url, {
    redirect:'error', credentials:'omit', signal:AbortSignal.any([signal,AbortSignal.timeout(9000)]),
    headers:{'User-Agent':'ArtificialPsyche/0.11 (https://github.com/SPKILLER2301/artificial-psyche)'},
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw Error('HTTP '+response.status);
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    if (bytes>limit) throw Error('Response too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

// A fixed public feed: Steam receives no query string derived from chat.
export async function releases(signal: AbortSignal) {
  const url = new URL('https://store.steampowered.com/api/featuredcategories/?cc=vn&l=english');
  const items: unknown = (await readPublic(url,signal)).new_releases?.items;
  if (!Array.isArray(items)) throw Error('Unexpected Steam response');
  const articles = items.filter(x=>x?.type===0 && Number.isSafeInteger(x.id) && x.id>0
    && typeof x.name==='string' && x.name.trim()).slice(0,3).map(x=>({
      title:String(x.name).trim().slice(0,150), extract:'Được Steam liệt kê trong mục New Releases.',
      url:'https://store.steampowered.com/app/'+x.id+'/',
    }));
  return {articles,accessed:new Date().toISOString()};
}

// Only a UTC date range and store settings leave the machine. Check the catalog's
// dates again locally as some responses include coming-soon products.
export async function gogReleases(signal:AbortSignal, now=Date.now()) {
  const day=(ms:number)=>new Date(ms).toISOString().slice(0,10);
  const start=day(now-90*86400000), end=day(now);
  const url=new URL('https://catalog.gog.com/v1/catalog?limit=12&order=desc:releaseDate&productType=in:game'
    +'&page=1&countryCode=VN&locale=en-US&currencyCode=USD&releaseDate=between:'+start+','+end);
  const items:unknown=(await readPublic(url,signal,256*1024)).products;
  if (!Array.isArray(items)) throw Error('Unexpected GOG response');
  const seen=new Set<string>();
  const articles=[];
  for (const x of items) {
    if (x?.productType!=='game' || x.productState!=='default' || typeof x.title!=='string'
      || !x.title.trim() || /\b(?:demo|playtest|prologue demo)\b/i.test(x.title)
      || typeof x.slug!=='string' || !/^[a-zA-Z0-9_-]{1,180}$/.test(x.slug)
      || seen.has(x.slug) || typeof x.releaseDate!=='string') continue;
    const date=x.releaseDate.replaceAll('.','-');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date<start || date>end
      || !Number.isFinite(Date.parse(date)) || day(Date.parse(date))!==date) continue;
    seen.add(x.slug);
    articles.push({title:x.title.trim().slice(0,150),extract:'Ngày phát hành theo GOG · '+date,
      url:'https://www.gog.com/en/game/'+x.slug});
    if (articles.length===3) break;
  }
  return {articles,accessed:new Date(now).toISOString()};
}

// Only disclose known error classes, never exception text, query strings or network addresses.
export function networkFailure(error:unknown):string {
  const e = error as {name?:string;message?:string;cause?:{code?:string;message?:string}};
  const code=e?.cause?.code ?? '';
  if (/^HTTP \d{3}$/.test(e?.message??'')) return e.message!;
  if (e?.name==='TimeoutError' || /TIMEOUT|ETIMEDOUT/.test(code)) return 'hết thời gian chờ';
  if (code==='ENOTFOUND' || code==='EAI_AGAIN') return 'lỗi phân giải tên miền (DNS)';
  if (/CERT|TLS|SSL/.test(code)) return 'lỗi chứng chỉ hoặc kết nối TLS';
  if (/ECONNRESET|UND_ERR_SOCKET/.test(code)) return 'kết nối bị ngắt';
  if (code==='ECONNREFUSED') return 'kết nối bị từ chối';
  if (/redirect/i.test(e?.cause?.message??'')) return 'yêu cầu chuyển hướng';
  if (e?.message==='Response too large') return 'dữ liệu vượt giới hạn';
  if (error instanceof SyntaxError || e?.message?.startsWith('Unexpected')) return 'phản hồi sai định dạng';
  return 'không kết nối được';
}
