import {crc32,inflateRawSync} from 'node:zlib';

// Read only ordinary ZIP32 text entries in memory. Names are labels, never paths on disk.
export function readArchive(input:unknown) {
  if(typeof input!=='string'||input.length>4000000) throw Error('size');
  const b=Buffer.from(input,'base64');
  const end=b.lastIndexOf(Buffer.from([80,75,5,6]));
  const u=(i:number)=>b.readUInt16LE(i), n=(i:number)=>b.readUInt32LE(i);
  if(end<0||end+22+u(end+20)!==b.length||n(end+4)||u(end+8)!==u(end+10)||u(end+10)>512)
    throw Error('directory');
  let pos=n(end+16), budget=6000000;
  const files=new Map<string,string>();
  const decode=new TextDecoder('utf8',{fatal:true});
  for(let i=0;i<u(end+10);i++) {
    const p=pos;
    if(n(p)!==0x02014b50) throw Error('entry');
    pos+=46+u(p+28)+u(p+30)+u(p+32);
    if(pos>end) throw Error('size');
    const name=decode.decode(b.subarray(p+46,p+46+u(p+28)));
    if(!/\.(jsonl|ndjson)$/i.test(name)) continue;
    if(files.has(name)||name.length>220||/[\\\x00-\x1f]/.test(name)||name.split('/').some(s=>!s||s==='..')) throw Error('name');
    const local=n(p+42),size=n(p+24),method=u(p+10);
    if((u(p+8)&1)||![0,8].includes(method)||size>budget||n(local)!==0x04034b50) throw Error('format');
    const start=local+30+u(local+26)+u(local+28);
    if(start+n(p+20)>n(end+16)) throw Error('bounds');
    const bytes=b.subarray(start,start+n(p+20));
    const raw=method===0?bytes:inflateRawSync(bytes,{maxOutputLength:Math.max(1,size)});
    if(raw.length!==size||crc32(raw)!==n(p+16)) throw Error('crc');
    budget-=size;
    files.set(name,decode.decode(raw));
  }
  if(!files.size||pos!==end) throw Error('empty');
  return files;
}
