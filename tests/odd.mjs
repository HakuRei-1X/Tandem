// Wrong requests at every route: each gets an answer, none stops Tandem. Left out: what installs, signs in, goes online or opens something on the screen.
import {start} from './launch.mjs';import fs from 'node:fs';import path from 'node:path';
const PAD=path.join(import.meta.dirname,'..');let n=0,bad=0;const ok=(v,name,more)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+name+(v||more===undefined?'':'\n  - '+more.join('\n  - ').slice(0,6000)))};
const board=path.join(process.env.TFROM||PAD,'board'),src=fs.readdirSync(board).filter(f=>f.endsWith('.mjs')).map(f=>fs.readFileSync(path.join(board,f),'utf8')).join('\n');
const SKIP=/^\/(quit|open|openext|phone|discord|github.*|tandem-github|win|walllite|pcmode|local-setup|local-models|setup|shell|usagecheck|spelling|fun-chat|suggest)$/;
const routes=[...new Set([...src.matchAll(/^    case '(\/[\w\/-]+)'/gm)].map(m=>m[1]))].filter(r=>!SKIP.test(r));
const actions=[...new Set([...src.matchAll(/action\s*[!=]==?\s*'([\w-]+)'/g)].map(m=>m[1]))].filter(a=>!/install|login|open|show|pick|start|update|upload|snip|record|download|engine|add|connect|saveCustom/i.test(a));
const fields=[...new Set([...src.matchAll(/\bb\.([a-zA-Z]\w{1,14})\b/g)].map(m=>m[1]))].filter(f=>!/^(length|map|filter|action)$/.test(f));
const t=await start({port:+process.argv[2]||48821});let seed=+process.argv[3]||7;const rnd=k=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%k},one=l=>l[rnd(l.length)];
const ODD=[null,5,-1,1e21,'','x','é\u0000\n','a'.repeat(5000),[],[null],[5,'x',{}],{},{a:null},true,false],REAL={cwd:t.project,chat:'abcd1234',id:'abcd1234',model:'x',text:'hi',agent:'codex',role:'user',path:'readme.txt',file:'readme.txt',from:'codex',target:'codex',provider:'local',folders:[{path:t.project}],messages:[{role:'user',content:'hi'}]};
const found=new Map();let sent=0;const end=Date.now()+20000;
const hit=async(r,b)=>{sent++;try{const x=await t.raw(r,b,{signal:AbortSignal.timeout(8000)});if(x.status===500){const s=(await x.text()).slice(0,260),k=r+' '+s;if(!found.has(k))found.set(k,JSON.stringify(b).slice(0,300))}else await x.body?.cancel()}catch(e){if(e.name!=='TimeoutError'&&!found.has(r+' died'))found.set(r+' died '+(e.cause?.code||e.message),JSON.stringify(b).slice(0,300))}};
const bodies=[];for(const r of routes){for(const b of [null,5,'x',[],{}])bodies.push([r,b]);const part=src.slice(src.indexOf("case '"+r+"'"),src.indexOf("case '"+r+"'")+3000);
  for(const a of ['',...actions.filter(a=>part.includes("'"+a+"'")||rnd(6)===0)])for(let i=0;i<3;i++){const b={...(a?{action:a}:{}),...(i?REAL:{cwd:t.project})};for(let k=0;k<1+rnd(4);k++){const f=one(fields);if(!/^(cwd|path|dest|to|base|url|addr)$/.test(f))b[f]=one(ODD.filter(x=>f!=='cwd'||typeof x!=='string'))}bodies.push([r,b])}}
for(let i=bodies.length-1;i>0;i--){const j=rnd(i+1);[bodies[i],bodies[j]]=[bodies[j],bodies[i]]}
await Promise.all([1,2,3,4].map(async()=>{while(bodies.length&&Date.now()<end)await hit(...bodies.pop())}));
ok(sent>300,sent+' wrong requests sent to '+routes.length+' routes');ok(!found.size,'each one gets a proper answer',[...found].map(([k,b])=>k+'\n      '+b));
ok(await fetch(t.base+'/ping').then(r=>r.ok,()=>false),'Tandem still runs');
if(process.env.STACK)console.log(fs.existsSync(path.join(t.root,'board','server-error.txt'))?[...new Set(fs.readFileSync(path.join(t.root,'board','server-error.txt'),'utf8').split(/\n\n+/).map(e=>e.replace(/^\S+ /,'').split('\n').slice(0,3).join(' ').replace(/file:\/\/\/\S*board\//g,'')))].join('\n'):'no crashes');
await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
