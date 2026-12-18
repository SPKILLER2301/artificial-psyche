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

export async function lookup(query: string, signal: AbortSignal) {
  if (!validQuery(query)) throw Error('Invalid query');
  const url = new URL('https://vi.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action:'query',generator:'search',gsrsearch:query,gsrlimit:'3',prop:'extracts',
    exintro:'1',explaintext:'1',exchars:'450',exlimit:'3',format:'json',formatversion:'2',
  }).toString();
  const data = await readPublic(url,signal);
  if (data.error || (!Array.isArray(data.query?.pages) && data.query?.searchinfo?.totalhits!==0)) {
    throw Error('Unexpected response');
  }
  const pages: unknown[] = data.query.pages ?? [];
  const articles = pages.filter(isArticle).sort((a,b)=>a.index-b.index).slice(0,3).map(a=>({
    title:a.title.slice(0,180), extract:a.extract.trim().slice(0,520),
    url:'https://vi.wikipedia.org/?curid='+a.pageid,
  }));
  return {articles, accessed:new Date().toISOString()};
}

async function readPublic(url: URL, signal: AbortSignal) {
  const response = await fetch(url, {
    redirect:'error', credentials:'omit', signal:AbortSignal.any([signal,AbortSignal.timeout(9000)]),
    headers:{'User-Agent':'ArtificialPsyche/0.8 (https://github.com/SPKILLER2301/artificial-psyche)'},
  });
  if (!response.ok || !response.body) throw Error('Wiki unavailable');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    if (bytes>128*1024) throw Error('Wiki response too large');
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
