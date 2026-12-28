// Saving, copies and notes hit the right file, also when an answer comes late. node careful4.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,600)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),P=t.project,p=await open(t,{width:1300,height:850}),cur='tandemTabs.find(tandemTabs.active)',W=(f,s)=>{fs.mkdirSync(path.dirname(path.join(P,f)),{recursive:true});fs.writeFileSync(path.join(P,f),s)},R=(f,d=P)=>{try{return fs.readFileSync(path.join(d,f),'utf8')}catch{return ''}};
try{
await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN',30000);await sl(1000);W('a.txt','file a');W('b.txt','file b');W('p.html','<h1>p</h1>');W('q.html','<h1>q</h1>');
await p.eval(`(()=>{tandemTabs.newChat();const t=${cur};t.cwd=${JSON.stringify(P)};tandemTabs.persist(t);tandemTabs.paint();
 window.slow={};const f=window.fetch;window.fetch=async(u,o)=>{let b={};try{b=JSON.parse(o.body)}catch{}const r=await f(u,o),k=b.action==='write'?'write':b.action==='read'&&/a\\.txt/.test(b.path||'')?'readA':b.action==='show'&&b.page==='p.html'?'showP':'';if(k&&slow[k])await new Promise(r=>setTimeout(r,slow[k]));return r}})()`);
const ed="monaco.editor.getEditors()[0]",name="document.querySelector('.edHead b').textContent",type=s=>p.eval(`${ed}.executeEdits('t',[{range:new monaco.Range(1,1,1,1),text:${JSON.stringify(s)}}])`);
await p.eval(`tandemDesk.edit(${JSON.stringify(path.join(P,'a.txt'))})`);await p.waitFor("window.monaco&&"+ed+"&&"+ed+".getValue()==='file a'",25000);
await type('X ');await p.eval("slow.write=1500;[...document.querySelectorAll('.edHead button')].find(b=>b.textContent==='Save').click()");await p.eval("[...document.querySelectorAll('.edFile')].find(b=>b.title==='b.txt').click()");await p.waitFor(name+"==='b.txt'",8000);await type('typed ');await sl(2200);
ok(R('a.txt')==='X file a'&&R('b.txt')==='file b','a slow save goes to its own file',[R('a.txt'),R('b.txt')]);
ok(await p.eval(ed+".getValue()==='typed file b'&&/Not saved/.test(document.querySelector('.edHead small').textContent)"),'and the other file still says it is not saved');
await p.eval("slow.readA=1500;const l=n=>[...document.querySelectorAll('.edFile')].find(b=>b.title===n).click();l('a.txt');setTimeout(()=>l('p.html'),200)");await sl(2600);ok(await p.eval(name)==='p.html','the file you chose last is the one that opens',await p.eval(name));
await p.eval("[...document.querySelectorAll('.edFile')].find(b=>b.title==='b.txt').click()");await sl(900);ok(await p.eval(ed+".getValue()")==='typed file b','what you typed before is still there',await p.eval(ed+".getValue()"));
// The editor's helpers load in the background, and only they may come without the session.
ok((await p.eval("new Promise(d=>{const w=new Worker(URL.createObjectURL(new Blob([\"try{importScripts('http://127.0.0.1:"+process.argv[2]+"/canvas/vs/base/worker/workerMain.js');postMessage('ok')}catch(e){postMessage(String(e))}\"])));w.onmessage=e=>d(e.data)})"))==='ok','the editor helper loads in the background');
const bare=(u,h={})=>fetch('http://127.0.0.1:'+process.argv[2]+u,{headers:h}).then(async r=>(await r.arrayBuffer(),r.status)),codes=await Promise.all([bare('/canvas/vs/loader.js'),bare('/canvas/vs/loader.js',{origin:'https://example.com'}),bare('/canvas/editor.js'),bare('/canvas/vs/../editor.js'),bare('/canvas/vs/%2e%2e/editor.js'),bare('/canvas/vs/..%2f..%2fserver.js'),bare('/'),bare('/tabs')]);
ok(codes[0]===200&&codes.slice(1).every(x=>x===403),'nothing else opens without the session',codes);
// Copies
const g=(...a)=>spawnSync('git',['-c','user.name=T','-c','user.email=t@localhost',...a],{cwd:P,encoding:'utf8',windowsHide:true});if(g('rev-parse','HEAD').status){g('init','-q')}g('add','-A');g('commit','-qm','one');const post=b=>t.post('/work',{kind:'trees',cwd:P,...b});
W('new1.txt','n');const c=await post({action:'add',name:'try'});ok(c.ok&&R('new1.txt',c.cwd)==='n'&&!c.note,'a copy takes new files along',c);
fs.writeFileSync(path.join(c.cwd,'a.txt'),'from the copy');const main=g('branch','--show-current').stdout.trim();fs.rmSync(path.join(P,'new1.txt'));
g('switch','-qc','side');W('b.txt','side');g('commit','-qam','side');g('switch','-q',main);W('b.txt','main');g('commit','-qam','main');g('merge','side');W('b.txt','my half finished merge');
const r=await post({action:'back',dir:c.cwd});ok(!!r.error&&/middle of a merge/.test(r.error)&&R('b.txt')==='my half finished merge'&&g('rev-parse','-q','--verify','MERGE_HEAD').status===0,'a merge you are doing is left alone',[r,R('b.txt')]);
g('add','-A');g('commit','-qm','merged');const r2=await post({action:'back',dir:c.cwd});ok(r2.ok&&R('a.txt')==='from the copy','and the copy comes back after it',r2);
}catch(e){ok(false,'ran to the end',e.message+' '+(e.cause?.code||e.cause?.message||'')+' '+String(e.stack).slice(0,300))}
const real=p.errors.filter(e=>!/^Canceled: Canceled/.test(e));ok(!real.length,'no page errors',real);await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
