// "Allow all until it is done": every command in one chat, only while its work runs. node jobfree.mjs <port> agent|codex|picked|team|reset|omp
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';
const sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,1200)))};
const kind=process.argv[3]||'agent';
if(kind==='omp'){ // Local and connected models: real omp, pretend model
  let steps=[];const llm=http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{if(/models$/.test(q.url)){s.setHeader('content-type','application/json');return s.end('{"data":[{"id":"boss","context_length":40000}]}')}const x=steps.shift(),w=c=>s.write('data: '+JSON.stringify({id:'1',choices:[{index:0,...c}]})+'\n\n');s.setHeader('content-type','text/event-stream');w({delta:x?{role:'assistant',tool_calls:[{index:0,id:'c'+Math.random(),type:'function',function:{name:'bash',arguments:JSON.stringify({command:x})}}]}:{role:'assistant',content:'All done'}});w({delta:{},finish_reason:x?'tool_calls':'stop'});s.end('data: [DONE]\n\n')})}).listen(0,'127.0.0.1');await new Promise(r=>llm.once('listening',r));
  const t=await start({port:+process.argv[2],tools:{omp:process.env.LOCALAPPDATA+'/omp/omp.exe'}}),P=t.project,has=f=>fs.existsSync(path.join(P,f));
  try{
    const r=await t.post('/connect',{action:'saveCustom',name:'Fake',base:'http://127.0.0.1:'+llm.address().port+'/v1',key:'sk-real-secret-key-123'});
    const go=async(list,chat,onAsk)=>{steps=[...list];const res=await t.raw('/harness',{provider:'cloud',model:r.id+':boss',mode:'edit',text:'go',name:'Boss',cwd:P,chat,all:[],transcript:[]}),ev=[],rd=res.body.pipeThrough(new TextDecoderStream()).getReader();let b='',run='';for(;;){const x=await rd.read();if(x.done)break;b+=x.value;const p=b.split('\n\n');b=p.pop();for(const q of p){const o=JSON.parse(q.slice(6));ev.push(o);if(o.run)run=o.run;if(o.ask)onAsk(o.ask,run)}}return {ev,asks:ev.filter(e=>e.ask).map(e=>e.ask.text)}};
    const no=(a,run)=>setTimeout(()=>t.post('/harness',{action:'answer',run,id:a.id,say:'no'}),40);for(const f of ['a','b','c','d'])fs.writeFileSync(path.join(P,f+'.txt'),'x');
    ok((await t.post('/allowrules',{job:{chat:'chat1',on:true}})).error&&(await t.post('/allowrules',{job:{chat:'../x',on:true},confirmed:true}),true),'it needs a clear yes');
    let x=await go(['rm a.txt','rm b.txt'],'chat1',()=>setTimeout(()=>t.post('/allowrules',{job:{chat:'chat1',on:true},confirmed:true}),40));ok(x.asks.length===1&&!has('a.txt')&&!has('b.txt'),'one yes answers this question and the ones after it',x.asks);
    x=await go(['rm c.txt'],'chat2',no);ok(x.asks.length===1&&has('c.txt'),'another chat still asks',x.asks);
    const secret=path.join(P,'.env');fs.writeFileSync(secret,'KEY=private-1');x=await go(['cat .env'],'chat1',no);ok(!/private-1/.test(JSON.stringify(x.ev)),'private files stay closed');
    await t.post('/allowrules',{job:{chat:'chat1',on:false}});x=await go(['rm d.txt'],'chat1',no);ok(x.asks.length===1&&has('d.txt'),'when the work is done, it asks again',x.asks);
  }catch(e){ok(false,'stopped',e.message)}
  llm.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
}
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1500,height:900}),cur='tandemTabs.find(tandemTabs.active)';
const A={id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'},C={id:'agent:codex',kind:'agent',provider:'codex',model:'codex',label:'Codex'},P={id:'claude|claude-sonnet-5-6',kind:'model',provider:'claude',model:'claude-sonnet-5-6',label:'Sonnet 5.6'},O={...P,id:'claude|claude-opus-5-6',model:'claude-opus-5-6',label:'Opus 5.6'};
const chat=(list,x='')=>p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,${JSON.stringify(list)});t.cwd=${JSON.stringify(t.project)};t.tools='edit';${x}tandemTabs.persist(t);tandemTabs.paint()})()`);
const say=async x=>{await p.click('.cxComposer textarea');await p.type('',x);await p.key('Enter');await sl(300)},BTN="[...document.querySelectorAll('button')].filter(b=>b.offsetHeight&&b.textContent.trim()==='Allow all until it is done')",asks=()=>p.waitFor(BTN+".length>0",15000),free=()=>p.eval("localStorage.tandemJobFree||'[]'"),idle=()=>p.waitFor("!tandemTabs.kit.runs.has(tandemTabs.active)",30000),saved=()=>{try{return JSON.parse(fs.readFileSync(path.join(t.root,'board/harness/allowed.json'),'utf8'))['*']?.every}catch{return undefined}};
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(800);
 if(kind==='reset'){
  await chat([A,P,O],"t.mode='team';t.team={planner:'agent:claude',builders:['claude|claude-sonnet-5-6'],auditor:'claude|claude-opus-5-6',approve:true,fixes:0};");
  const id=await p.eval('tandemTabs.active');
  const reset="[...document.querySelectorAll('#pane-perms button')].find(b=>b.textContent==='Ask again')";
  await p.eval("document.querySelector('#logDock .tab[data-tab=perms]').click();tandemPermits.show('all')");
  await sl(300);
  for(const active of [true,false]){
    // A stopped job keeps a local choice for Carry on, but no active server permission.
    if(active)await t.post('/allowrules',{job:{chat:id,on:true},confirmed:true});
    await p.eval("localStorage.tandemJobFree=JSON.stringify([tandemTabs.active]);tandemPermits.load()");
    ok(await p.eval('!!'+reset),'Ask again is available for '+(active?'running':'paused')+' work');
    await p.eval(reset+'?.click()');await sl(450);
    ok(await free()==='[]'&&!(await t.post('/allowrules',{})).session,'Ask again clears both running and saved permission choices',await free());
  }
  await p.eval("localStorage.tandemJobFree='{}'");
  await say('ALLPASS make a small page');
  await p.waitFor('document.querySelector(".cxGate .go")',12000);
  ok(!await p.eval('document.querySelector(".cxFree input").checked'),'a damaged preference cannot block a new turn or grant permission');
  await p.eval("tandemTabs.kit.runs.get(tandemTabs.active)?.stop(true)");await idle();
 }else if(kind!=='team'){
  await chat([{agent:A,codex:C,picked:P}[kind]]);await sl(300);await say('RISKYASK');await asks();ok(true,'the question offers it');await p.screenshot('shots/jobfree-'+kind+'.png');
  await p.eval(BTN+'[0].click()');await p.waitFor(cur+".msgs.some(m=>/Risky/.test(m.text)&&!m.streaming)",20000);await idle();ok(await p.eval(cur+".msgs.some(m=>/Risky yes yes yes/.test(m.text))"),'one click answers all three',await p.eval(cur+'.msgs.map(m=>m.text)'));
  await sl(400);ok(await free()==='[]'&&!saved(),'it ended with the reply, and no setting changed',[await free(),saved()]);
  await say('RISKYASK');await asks();ok(true,'the next message asks again');await p.eval("[...document.querySelectorAll('.cxStop,button')].find(b=>b.offsetHeight&&/^(Stop|Stop all)$/.test(b.textContent.trim())).click()");await idle();
 }else{
  await chat([A,P,O],"t.mode='team';t.team={...(t.team||{}),planner:'agent:claude',builders:['claude|claude-sonnet-5-6'],auditor:'claude|claude-opus-5-6',approve:true,fixes:0};");await sl(300);
  const gate="[...document.querySelectorAll('.cxGate .go')].find(b=>b.offsetHeight)";
  await say('ALLPASS RISKYJOB make it');await p.waitFor(gate,30000);const tick=await p.eval("(()=>{const l=document.querySelector('.cxFree');return l&&{text:l.innerText,on:l.querySelector('input').checked,tip:l.title,see:l.getBoundingClientRect().height>0}})()");
  ok(tick?.see&&!tick.on&&/until it is done/.test(tick.text)&&/deleting and pushing/.test(tick.tip),'the plan box has it, switched off at first',tick);await p.screenshot('shots/jobfree-plan.png');
  await p.eval("document.querySelector('.cxFree input').click()");await p.eval(gate+'.click()');await sl(500);ok((await free()).length>4,'the choice is kept while it runs',await free());
  let asked=false;for(let i=0;i<120;i++){if(await p.eval(BTN+'.length>0')){asked=true;break}if(!await p.eval('tandemTabs.kit.runs.has(tandemTabs.active)'))break;await sl(250)}
  ok(!asked&&await p.eval(cur+".pipe?.stage")==='done','the whole team works without one question',[asked,await p.eval(cur+'.pipe?.stage')]);await sl(500);ok(await free()==='[]'&&!saved(),'then it is off again',[await free(),saved()]);
  // Without the tick it asks; stopping half way and carrying on keeps the yes.
  await say('ALLPASS RISKYJOB make it again');await p.waitFor(gate,30000);ok(!await p.eval("document.querySelector('.cxFree input').checked"),'a new job starts without it');await p.eval(gate+'.click()');await asks();ok(true,'without the tick it asks');
  await p.eval(BTN+'[0].click()');await sl(150);await p.eval("tandemTabs.kit.runs.get(tandemTabs.active)?.stop(true)");await idle();await sl(500);
  const st=await p.eval(cur+'.pipe?.stage');if(st==='stopped'){ok((await free()).length>4,'stopped half way: the yes waits for Carry on',await free());
   await p.eval("[...document.querySelectorAll('.cxResume .go')].find(b=>b.offsetHeight).click()");asked=false;for(let i=0;i<160;i++){if(await p.eval(BTN+'.length>0')){asked=true;break}if(i>4&&!await p.eval('tandemTabs.kit.runs.has(tandemTabs.active)'))break;if(await p.eval('!!'+gate))await p.eval(gate+'.click()');await sl(250)}ok(!asked,'Carry on goes on without asking');await sl(400);ok(await free()==='[]','and it ends with the job',await free())}else ok(false,'it stopped half way',st);
 }
 // This test stops a team half way, and the browser may note that those replies were cut.
 {const e=p.errors.filter(x=>!(kind==='team'&&/INCOMPLETE_CHUNKED_ENCODING .*\/extra$/.test(x)));ok(!e.length,'no errors on the page',e)}}catch(e){ok(false,'stopped',e.message);await p.screenshot('shots/jobfree-fail-'+kind+'.png').catch(()=>{})}
await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
