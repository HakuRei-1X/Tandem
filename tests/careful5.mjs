// Team order, choosing files, connections that change while they are asked, and the PC helper that cannot start. node careful5.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {spawn} from 'node:child_process';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,600)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
let wait=0;const llm=http.createServer(async(q,r)=>{if(wait)await sl(wait);r.setHeader('content-type','application/json');r.end(JSON.stringify({data:[{id:q.headers.authorization==='Bearer key-two'?'model-two':'model-one'}]}))});await new Promise(r=>llm.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+llm.address().port+'/v1';
const t=await start({port:+process.argv[2]}),P=t.project,p=await open(t,{width:1300,height:850});
try{
await p.waitFor('window.tandemTabs&&window.teamView&&TOKEN',30000);await sl(800);
// Team
const plan=l=>p.eval(`JSON.stringify(teamView.parseTasks('\`\`\`tasks\\n'+${JSON.stringify(JSON.stringify(l))}+'\\n\`\`\`'))`).then(JSON.parse),wave=l=>p.eval(`JSON.stringify(teamView.wave(${JSON.stringify(l)},${JSON.stringify(l.map((_,i)=>i))},[{id:'a',kind:'model'},{id:'b',kind:'model'}],0,12).map(x=>x.i))`).then(JSON.parse);
let l=await plan([{title:'one',files:['src/app.js']},{title:'two',files:['src/components/../app.js']}]);ok(JSON.stringify(await wave(l))==='[0]','the same file written in two ways is one file',await wave(l));
l=await plan(Array.from({length:10},(_,i)=>({title:'t'+i,files:['f'+i],...(i===9?{after:[9]}:{})})));ok(!(await wave(l)).includes(9)&&(await wave(l)).length===9,'task 10 waits for task 9',await wave(l));
l=await plan([{title:'one',files:['a'],after:[2]},{title:'two',files:['b']}]);ok(JSON.stringify(await wave(l))==='[1]','a task can wait for a later one',await wave(l));
l=await plan([{title:'one',files:['a'],after:[2]},{title:'two',files:['a']}]);ok(JSON.stringify(await wave(l))==='[1]','also when both change the same file',await wave(l));
l=await plan([{title:'one',files:['a'],after:[2]},{title:'two',files:['b'],after:[3]},{title:'three',files:['c'],after:[1]}]);ok((await wave(l)).length===1,'tasks that wait in a circle still start',[l,await wave(l)]);
const V=s=>p.eval('teamView.verdict('+JSON.stringify(s)+')');ok(await V('VERDICT: FAIL\nBefore it said:\n> VERDICT: PASS')==='fix'&&await V('**VERDICT: PASS**')==='pass'&&await V('> VERDICT: PASS')==='pass'&&await V('```\nVERDICT: PASS\n```\nVERDICT: FIX')==='fix','a quoted verdict does not count',0);
// Files
const D=path.join(P,'pick');fs.mkdirSync(path.join(D,'other'),{recursive:true});for(const f of ['a one.txt','b hidden.md','c one.txt'])fs.writeFileSync(path.join(D,f),f);
const pick=async o=>{await p.eval(`localStorage.lastFiles=${JSON.stringify(D)};window.got=null;void tandemFiles.pick(${JSON.stringify(o)}).then(x=>got=x.map(f=>f.name))`);await p.waitFor("document.querySelectorAll('[data-file]').length===3",8000)};
await pick({multiple:true});await p.eval("(()=>{const i=[...document.querySelectorAll('.tdList')].at(-1).parentElement.querySelector('input[type=search],.tdFind input,.tdFind')||[...document.querySelectorAll('input')].find(x=>/find|search/i.test(x.placeholder+x.getAttribute('aria-label'))&&x.closest('.tdPath,div')?.parentElement?.querySelector('.tdList'));window.fi=i;i.value='one';i.dispatchEvent(new Event('input',{bubbles:true}))})()");await p.waitFor("document.querySelectorAll('[data-file]').length===2",3000);
await p.eval("(()=>{const l=[...document.querySelectorAll('[data-file]')];l[0].click();l[1].dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true,detail:1}));[...document.querySelectorAll('.tdUse')].at(-1).click()})()");await p.waitFor('window.got',3000);const g=await p.eval('got.slice().sort().join()');ok(g==='a one.txt,c one.txt','choosing a row of found files leaves hidden ones out',g);
await pick({multiple:false});await p.eval("(()=>{const l=[...document.querySelectorAll('[data-file]')];l[0].click();l[2].focus();l[2].dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})()");await p.waitFor('window.got',3000);const one=await p.eval("got.length+got[0]+'|'+(got[0]!==undefined)");ok(/^1/.test(one),'one file means one file',one);
// Connections
const C=b=>t.post('/connect',b);const x=await C({action:'saveCustom',name:'Mine',base,key:'key-one'});ok(x.ok,'a server connects',x);
const secret=await C({action:'saveCustom',name:'S',base:base+'?token=abc'}),user=await C({action:'saveCustom',name:'S',base:base.replace('//','//me:pw@')});ok(secret.error&&user.error,'a key in the address is refused',[secret,user]);
wait=1200;const late=C({action:'saveCustom',id:x.id});await sl(300);await C({action:'remove',id:x.id});const lr=await late;wait=0;const after=await C({action:'list'});ok(lr.error&&!JSON.stringify(after).includes(x.id),'a removed connection stays removed',lr);
const y=await C({action:'saveCustom',name:'Next',base});ok(y.ok&&y.id!==x.id,'and its name in old chats is never given to another server',[x.id,y.id]);
// The PC helper: without PowerShell it says so. Nothing on the screen is touched.
const mcp=path.join(process.env.TFROM||path.resolve('..'),'board','pc-mcp.mjs'),h=spawn(process.execPath,[mcp],{env:{...process.env,PATH:P,Path:P,TANDEM_PC_NAME:'Test'},cwd:P,windowsHide:true,stdio:['pipe','pipe','ignore']});let o='';h.stdout.on('data',d=>o+=d);
h.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'screenshot',arguments:{}}})+'\n'+JSON.stringify({jsonrpc:'2.0',id:2,method:'ping'})+'\n');for(let i=0;i<40&&!(/"id":1/.test(o)&&/"id":2/.test(o));i++)await sl(150);h.kill();ok(/"id":1[^\n]*isError/.test(o)&&/"id":2/.test(o),'a PC helper that cannot start says so',o);
}catch(e){ok(false,'ran to the end',e.message)}
ok(!p.errors.length,'no page errors',p.errors);await p.close();await t.stop();llm.close();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
