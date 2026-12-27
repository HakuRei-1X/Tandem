// Antigravity in Tandem: found, signed in, picked, its questions answered in Tandem, and kept to the rules. With a stand-in for Google's program.
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
let n=0,bad=0;const ok=(v,name,more)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+name+(v||more===undefined?'':' '+JSON.stringify(more).slice(0,600)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const HERE=import.meta.dirname,exe=path.join(HERE,'bin','fake-agy.exe');
if(!fs.existsSync(exe)){
  const src=path.join(HERE,'runs','FakeAgy.cs');fs.mkdirSync(path.dirname(src),{recursive:true});
  fs.writeFileSync(src,fs.readFileSync(path.join(HERE,'bin','Fake.cs'),'utf8').replace('"fake.mjs")+"\\" "+who+" "','"fake-agy.mjs")+"\\" "'));
  const r=spawnSync(path.join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),['/nologo','/out:'+exe,src],{encoding:'utf8',windowsHide:true});if(r.status)throw Error(r.stdout);
}
const t=await start({port:+process.argv[2]||48821,tools:{agy:exe},more:{GEMINI_API_KEY:'planted',SOME_TOKEN:'planted'}}),S=path.join(path.dirname(t.root||t.project),'state');
const state=t.state||fs.readdirSync(path.join(HERE,'runs')).filter(d=>d.startsWith((+process.argv[2]||48821)+'-')).map(d=>path.join(HERE,'runs',d,'state')).sort((a,b)=>fs.statSync(b).ctimeMs-fs.statSync(a).ctimeMs)[0];
const flag=(f,on)=>on?fs.writeFileSync(path.join(state,'agy-'+f),''):fs.rmSync(path.join(state,'agy-'+f),{force:true}),log=()=>{try{return fs.readFileSync(path.join(state,'agy.log'),'utf8').trim().split('\n').map(JSON.parse)}catch{return []}};
const row=d=>d.providers?.find(p=>p.id==='antigravity');
// One reply. Every question is kept, and answered with "say".
async function turn(text,{mode='edit',say='once',...more}={}){
  const r=await t.raw('/harness',{provider:'cloud',model:'antigravity:gemini-helium',cwd:t.project,chat:'c1',name:'Helium',text,mode,...more});
  if(!r.headers.get('content-type')?.includes('event-stream'))return {status:r.status,...await r.json(),asks:[],steps:[],text:''};
  const o={asks:[],steps:[],text:''},rd=r.body.pipeThrough(new TextDecoderStream()).getReader();let b='',run='';
  for(;;){const {value,done}=await rd.read();if(done)break;b+=value;const l=b.split('\n\n');b=l.pop();for(const x of l){if(!x.trim())continue;const d=JSON.parse(x.slice(6));if(d.run)run=d.run;if(d.delta)o.text+=d.delta;if(d.error)o.error=d.error;if(d.use)o.use=d.use;if(d.session)o.session=d.session;if(d.step)o.steps.push(d.step);if(d.ask){o.asks.push(d.ask);await t.post('/harness',{action:'answer',run,id:d.ask.id,say})}}}
  return o;
}
let p;try{
  flag('out',true);let d=await t.post('/connect',{action:'refresh',id:'antigravity'});
  ok(row(d).installed&&row(d).signedIn===false&&!row(d).connected,'found, and seen as not signed in',row(d));
  let s=await t.post('/setup',{action:'status',only:'agy'});ok(s.agy.installed&&s.agy.signedIn===false&&s.agy.version==='1.9.0','Set up Tandem says so too',s);
  let x=await turn('hello');ok(/not signed in/.test(x.error||''),'a chat says to sign in',x);
  flag('out',false);await sl(2100);s=await t.post('/setup',{action:'status',only:'agy'});ok(s.agy.signedIn===true,'after signing in it is ready',s);
  d=await t.post('/connect',{action:'list',wait:true});ok(row(d).connected&&row(d).models.join()==='gemini-helium,gemini-hydrogen'&&row(d).names['gemini-helium']==='Gemini Helium','the models of the plan are listed',row(d));
  x=await turn('hello');ok(x.text==='Answer: '&&!x.error&&x.use?.in===120&&x.use?.out===8,'it answers and reports its tokens',x);
  const l=log();ok(l.filter(e=>e.mode).at(-1).mode==='default'&&l.filter(e=>e.mode).at(-1).model==='gemini-helium','it always runs in the mode that asks, with the chosen model');
  ok(l.filter(e=>e.start).every(e=>!e.secrets.length&&!e.start.some(a=>/skip-permissions/.test(a))),'it gets no keys of Tandem or yours, and never the switch that skips questions',l.filter(e=>e.start).at(-1));
  await turn('again',{session:x.session});ok(log().some(e=>e.resume==='sess-0001-abcd'),'the next message goes on in the same conversation');
  x=await turn('DO-RUN DO-EDIT');ok(x.asks.length===1&&x.asks[0].kind==='command'&&x.asks[0].text==='npm publish'&&/run true, edit true/.test(x.text),'a command asks you first, an edit in the project does not',x);
  ok(x.steps.find(e=>e.tool==='Edit')?.add===2&&x.steps.find(e=>e.tool==='Bash')?.text==='npm publish','its steps show what it did',x.steps);
  x=await turn('DO-RUN',{say:'no'});ok(/run false/.test(x.text),'no means no',x);
  x=await turn('DO-EDIT DO-DELETE',{mode:'ask'});ok(x.asks.length===2&&x.asks.every(a=>a.kind==='edit')&&/^Delete /.test(x.asks[1].text),'Ask first asks for each change',x.asks);
  x=await turn('DO-DELETE');ok(x.asks.length===1,'deleting always asks',x.asks);
  x=await turn('DO-OUTSIDE DO-HOOK DO-GIT DO-ODD');ok(!x.asks.length&&/outside false, hook false, git false, odd false/.test(x.text),'files outside the project, its own hooks, .git and unknown tools are refused',x);
  x=await turn('DO-WEB DO-LINK');ok(x.asks.length===1&&x.asks[0].kind==='web'&&x.asks[0].text==='https://example.com'&&/link true/.test(x.text),'a web page asks, a connector asks through Tandem itself',x);
  x=await turn('DO-RUN DO-EDIT DO-DELETE',{mode:'read'});ok(!x.asks.length&&/run false, edit false, delete false/.test(x.text)&&log().filter(e=>e.mode).at(-1).look,'Look only changes and runs nothing',x);
  x=await turn('DO-RUN DO-EDIT',{mode:'check'});ok(x.asks.length===1&&/run true, edit false/.test(x.text),'a checker may run commands but not edit',x);
  x=await turn('DO-TEST',{say:'always'});ok(x.asks[0]?.always?.programs?.[0]==='npm','npm can be allowed for the project',x.asks);
  x=await turn('DO-TEST');ok(!x.asks.length&&/test true/.test(x.text),'then it does not ask again',x);
  x=await turn('DO-TEST@C:/Windows',{say:'no'});ok(x.asks.length===1&&x.asks[0].where&&/test false/.test(x.text),'but in a folder outside the project it asks, and shows where',x);
  x=await turn('DO-TEST@C:/Windows',{say:'session',chat:'c2'});ok(x.asks.length===1,'allow all in this chat: asked once',x);
  x=await turn('DO-TEST@C:/Windows',{chat:'c2'});ok(!x.asks.length&&/test true/.test(x.text),'and not again in that chat',x);
  x=await turn('DO-RUN',{chat:'c2',say:'no'});ok(x.asks.length===1,'a risky command still asks there',x);
  x=await turn('DO-TEST@C:/Windows',{chat:'c3',say:'no'});ok(x.asks.length===1,'and another chat still asks',x);
  x=await turn('DO-SNEAK',{mode:'read'});ok(/without asking/.test(x.error||''),'acting without asking in Look only stops it',x);
  flag('stuck',true);x=await turn('hello');ok(/ask first/.test(x.error||''),'if it cannot be set to ask, it does not start',x);flag('stuck',false);
  fs.mkdirSync(path.join(t.project,'.agents'),{recursive:true});fs.writeFileSync(path.join(t.project,'.agents','hooks.json'),'{}');
  x=await turn('hello');ok(/hooks/.test(x.error||''),'a project with its own hooks is not opened',x);fs.rmSync(path.join(t.project,'.agents'),{recursive:true});
  x=await turn('hello',{model:'antigravity:gone'});ok(/does not have gone/.test(x.error||''),'a model that is gone is said plainly',x);
  d=await t.post('/connect',{action:'usage',id:'antigravity'});ok(d.lines?.length===2&&/73% left/.test(d.lines[0]),'what is left of the plan is read',d);
  await t.post('/chat-log',{action:'save',chat:{id:'abcd1234',type:'group',name:'x',members:[{id:'cloud|opencode:x',provider:'cloud',model:'opencode:x',label:'x'}],work:{a:'ses_4f0e2bd1affeZkQ9mPq7LrTuvw',b:'sess-0001-abcd'},msgs:[{id:'m1',who:'you',text:'hi',time:Date.now()}]}});
  d=(await t.post('/chat-log',{action:'list'})).chats?.find(c=>c.id==='abcd1234');ok(d?.work?.a&&d.work.b,'a saved chat remembers where OpenCode and Antigravity were',d?.work);await t.post('/chat-log',{action:'delete',id:'abcd1234'});
  // In the window
  p=await open(t,{width:1300,height:950});await p.waitFor("window.tandemConnect?.models.some(m=>m.model==='antigravity:gemini-helium')");
  ok(await p.eval("tandemConnect.models.find(m=>m.model==='antigravity:gemini-helium').label==='Gemini Helium'"),'the picker shows its real names');
  await p.eval('tandemConnect.show()');await p.waitFor("document.querySelector('.cnList [data-id=antigravity]')");await p.eval("document.querySelector('.cnList [data-id=antigravity] .cnRow').click()");await sl(200);
  ok(await p.eval("(()=>{const r=document.querySelector('.cnList [data-id=antigravity]');return !!r.querySelector('svg')&&/Connected · 2 models/.test(r.innerText)&&/Use another account/.test(r.innerText)})()"),'Connect an AI shows it with its logo');if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/agy-connect.png');
  await p.eval("document.querySelector('#connectDlg').close();window.showWelcome()");await p.waitFor("/Ready/.test(document.querySelector('[data-row=agy] .wlState')?.textContent)");ok(true,'Set up Tandem shows it as ready');if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/agy-setup.png');
  await p.eval("document.querySelector('#welcomeDlg').close();tandemTabs.showPanel();document.querySelector('#logDock [data-tab=usage]').click()");await p.waitFor("/73% left/.test(document.querySelector('#pane-usage').innerText)",8000);ok(true,'Usage shows what is left');if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/agy-usage.png');
  await p.eval("(()=>{const t=tandemTabs.find(tandemTabs.active);t.cwd="+JSON.stringify(t.project)+";tandemTabs.setMembers(t,[tandemConnect.models.find(m=>m.model==='antigravity:gemini-helium')]);tandemTabs.paint()})()");
  await p.eval("(()=>{const b=tandemTabs.box;b.focus();b.value='DO-RUN please';b.dispatchEvent(new Event('input',{bubbles:true}))})()");await p.key('Enter');
  await p.waitFor("/npm publish/.test(document.querySelector('.cxAsk')?.innerText||'')",15000);if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/agy-ask.png');
  await p.eval("[...document.querySelectorAll('.cxAsk button')].at(-1).click()");await p.waitFor("/Answer: run true/.test(document.body.innerText)",10000);ok(true,'a real chat: the question shows in Tandem, and the answer comes');
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){bad++;console.log('FAIL '+e.message)}
await p?.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
