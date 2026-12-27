// What models tell each other in a team: the next worker, the check and the fix round hear the whole point. node talk.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,1500)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1300,height:850}),cur='tandemTabs.find(tandemTabs.active)',M=x=>({id:'claude|'+x,kind:'model',provider:'claude',model:x,label:x}),A=M('claude-opus-5-6'),B=M('claude-sonnet-5-6'),C=M('claude-haiku-5-5');
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(800);
  await p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,${JSON.stringify([A,B,C])});t.cwd=${JSON.stringify(t.project)};t.tools='edit';t.mode='team';t.team=${JSON.stringify({planner:A.id,builders:[B.id],auditor:C.id,approve:false,fixes:'auto'})};tandemTabs.persist(t);tandemTabs.paint()})()`);await sl(300);
  await p.click('.cxComposer textarea');await p.type('','TALKJOB make both');await p.key('Enter');await sl(800);await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',70000);
  const q=t.calls().map(c=>c.prompt||''),w=q.filter(x=>x.includes('You are a builder')),second=w.find(x=>/\[Your task, 2 of 2/.test(x)),a=q.find(x=>x.includes('[Builder reports]')),fix=w.find(x=>/Add a line to task1/.test(x.split('[Your task')[1]||''));
  ok(/\[Your task builds on this/.test(second)&&/LASTWORDS of task1\.txt/.test(second),'a worker hears the one it builds on',second?.slice(-1500));ok(second?.length<9000,'and it stays short',second?.length);
  ok(!/builds on this/.test(w[0]),'the first one has nobody to hear');ok(/LASTWORDS of task1/.test(a)&&/LASTWORDS of task2/.test(a),'the check hears the end of every report',a?.slice(0,1200));
  ok(/Made earlier in the same files/.test(fix)&&/LASTWORDS of task1/.test(fix),'a fix knows how the file was made',fix?.slice(-1500));ok(await p.eval(cur+'.pipe?.stage')==='done','the team finishes');ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message);await p.screenshot('shots/fail-talk.png').catch(()=>{})}
await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
