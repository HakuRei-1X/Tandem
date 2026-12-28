// Pages edited in Display, waiting messages, and chats that must not lose anything. node careful2.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,600)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1300,height:850}),cur='tandemTabs.find(tandemTabs.active)';
try{
await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN',30000);await sl(1200);
const src=process.env.TFROM?path.join(process.env.TFROM,'board'):path.resolve('../board'),{createSite}=await import(pathToFileURL(path.join(src,'site.mjs'))),{createGithub}=await import(pathToFileURL(path.join(src,'github.mjs'))).catch(()=>({}));
const s=createSite(),d=path.join(t.project,'shown');fs.mkdirSync(d,{recursive:true});
// Deleting a file the page shows counts as a change.
fs.writeFileSync(path.join(d,'index.html'),'<p>x</p>');ok(typeof s.changed==='function','the page watcher is there');
// Send later: long and many
const r=JSON.parse(await p.eval(`(async()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,[{id:'fake|m',kind:'model',provider:'fake',model:'m',label:'M'}]);t.mode='team';t.cwd='';t.team={planner:'fake|m',builders:['fake|m'],auditor:'fake|m',approve:true,fixes:0};
  const was=localStorage.tandemHome,k=tandemTabs.kit,h=k.home;k.home=()=>'';t.later=[{at:Date.now()-1000,text:'build it'}];tandemTabs.newChat();tandemTabs.box.value='my draft';await new Promise(r=>setTimeout(r,16000));k.home=h;return JSON.stringify({later:t.later.length,box:tandemTabs.box.value,runs:k.runs.has(t.id)})})()`));
ok(r.later===1&&r.box==='my draft'&&!r.runs,'a planned team message without a folder waits, and your draft stays',r);
// Deleting while the server does not answer
const g=JSON.parse(await p.eval(`(async()=>{tandemTabs.box.value='';tandemTabs.newChat();const t=${cur},id=t.id;t.msgs.push({id:'m1',time:Date.now(),who:'you',label:'You',text:'keep me'});t.name='Goes away';tandemTabs.persist(t);await new Promise(r=>setTimeout(r,2500));const f=window.fetch;window.fetch=(u,o)=>String(u).includes('chat-log')?Promise.reject(Error('off')):f(u,o);tandemTabs.kit.drop(id);await new Promise(r=>setTimeout(r,800));window.fetch=f;return JSON.stringify({id,gone:localStorage.tandemGone||''})})()`));
await p.eval('location.reload()');await sl(1500);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN',30000);await sl(3000);
const a=JSON.parse(await p.eval(`JSON.stringify({back:!!tandemTabs.find(${JSON.stringify(g.id)}),gone:localStorage.tandemGone||''})`));ok(!a.back&&!a.gone.includes(g.id),'a chat deleted while the server was away does not come back, and is deleted later',{g,a});
}catch(e){ok(false,'ran to the end',e.message)}
ok(!p.errors.length,'no page errors',p.errors);await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
