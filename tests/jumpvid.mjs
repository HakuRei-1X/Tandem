// A video whose player jumps around is sent in small pieces, a normal one as before. node jumpvid.mjs <port>
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {start} from './launch.mjs';
let good=0,bad=0;const ok=(v,n,x)=>{v?good++:bad++;console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+(JSON.stringify(x)||'').slice(0,500)))};
const t=await start({port:+process.argv[2]||53000}),SIZE=3*1048576,data=crypto.randomBytes(SIZE),at=(n,body=data)=>{const f=path.join(t.project,n);fs.writeFileSync(f,body);return f};
const get=async(f,range)=>{const r=await fetch('http://127.0.0.1:'+(t.port+1)+'/files/'+encodeURIComponent(f),{headers:{'x-tandem-session':t.session,...(range?{range}:{})}}),b=Buffer.from(await r.arrayBuffer());return {s:r.status,b,range:r.headers.get('content-range'),len:+r.headers.get('content-length')}};
try{
  const a=at('a.mp4'),first=await get(a,'bytes=0-');ok(first.s===206&&first.b.equals(data),'a normal player gets the rest of the file in one go',[first.s,first.b.length]);
  let r;for(let i=0;i<9;i++)r=await get(a,'bytes='+i*1000+'-');
  ok(r.s===206&&r.b.length===131072&&r.len===131072&&r.range==='bytes 8000-'+(8000+131071)+'/'+SIZE,'after many jumps it gets a small piece, and is told so',[r.s,r.b.length,r.range]);
  const parts=[];let pos=0;while(pos<SIZE){const x=await get(a,'bytes='+pos+'-');if(x.s!==206||!x.b.length)break;parts.push(x.b);pos+=x.b.length}
  ok(Buffer.concat(parts).equals(data),'the pieces make up the whole file',[pos,parts.length]);
  const tail=await get(a,'bytes=-500');ok(tail.b.equals(data.subarray(SIZE-500)),'the end of the file is still right',tail.range);
  const short=await get(a,'bytes=10-19');ok(short.b.equals(data.subarray(10,20)),'an exact range is exact',short.range);
  ok((await get(a)).b.equals(data),'without a range the whole file comes');
  ok((await get(at('b.mp4'),'bytes=0-')).b.length===SIZE,'another video is not affected');
  const d=at('c.bin');for(let i=0;i<9;i++)r=await get(d,'bytes=0-');ok(r.b.length===SIZE,'other files are never cut',r.b.length);
}catch(e){ok(false,'stopped',e.message)}
await t.stop();console.log(good+' passed, '+bad+' failed');process.exit(bad?1:0);
