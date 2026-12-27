// After a stopped background command Claude first reports that old command: permission questions still arrive. And the narrow window. node cuts.mjs <port> agent|picked|look
import {start} from './launch.mjs';import {open} from './page.mjs';
const sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,1500)))};
const kind=process.argv[3]||'agent',t=await start({port:+process.argv[2]}),p=await open(t,{width:kind==='look'?1080:1500,height:kind==='look'?1500:900}),cur='tandemTabs.find(tandemTabs.active)';
const A={id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'},P={id:'claude|claude-sonnet-5-6',kind:'model',provider:'claude',model:'claude-sonnet-5-6',label:'Sonnet 5.6'},O={...P,id:'claude|claude-opus-5-6',model:'claude-opus-5-6',label:'Opus 5.6'};
const chat=(list,x='')=>p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,${JSON.stringify(list)});t.cwd=${JSON.stringify(t.project)};${x}tandemTabs.persist(t);tandemTabs.paint()})()`);
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(800);
 if(kind!=='look'){
  await chat([kind==='agent'?A:P]);await sl(300);await p.click('.cxComposer textarea');await p.type('','STALE ASK_PERMISSION');await p.key('Enter');
  await p.waitFor("[...document.querySelectorAll('button')].some(b=>b.offsetHeight&&/^(Allow|Run) once$/.test(b.textContent.trim()))",12000);ok(true,'the question arrives after the old report');
  await p.eval("[...document.querySelectorAll('button')].find(b=>b.offsetHeight&&/^(Allow|Run) once$/.test(b.textContent.trim())).click()");await p.waitFor(cur+".msgs.some(m=>/Permission allowed/.test(m.text))",12000);ok(!await p.eval(cur+'.msgs.at(-1).error'),'the answer counts and the reply ends well');
 }else{
  await chat([A,P,O],"t.msgs.push({id:'u1',who:'you',text:'go',time:Date.now()},{id:'a1',who:'agent:claude',label:'Claude',provider:'claude',model:'claude',text:'Part',error:'Stopped',stats:'',time:Date.now(),steps:[{id:'s1',tool:'Bash',text:'one',ok:true},{id:'s2',tool:'Bash',text:'two'}]});");await sl(500);
  ok(await p.eval("(()=>{const v=[...document.querySelectorAll('.cxFeed .tvStep .tvVerb')].map(e=>e.textContent);return v.length===2&&v[1]==='Stopped'&&v[0]!=='Stopped'})()"),'a step cut off by Stop says Stopped',await p.eval("[...document.querySelectorAll('.tvVerb')].map(e=>e.textContent)"));
  {const W=(tool,text)=>({tool,text}),say=x=>p.eval('teamView.phrase('+JSON.stringify(x)+')'),got=[];for(const x of [W('tandem__media_tools','{"args":["page","film","intro.html","Rei-Plays.mp4","--seconds","6"'),W('media_tools','{"args":["video","info","C:\\\\a b\\\\x.mp4"]}'),W('media_tools','{"args":[]}'),W('Bash','"C:/n/node.exe" "C:/t/board/studio.mjs" page look "C:/p/site/index.html" --width 390 | head'),W('github__create_issue','{}'),W('Bash','npm test')])got.push(await say(x));
   const want=['is filming intro.html','is checking a b/x.mp4','is checking the media tools ','is looking at site/index.html','is using github: create issue {}','is running npm test'];ok(want.every((x,i)=>got[i]===x),'steps read like plain words',got)}
  if(!await p.eval("document.querySelector('#tabPage').classList.contains('useMore')"))await p.click('.cxUseMore');await sl(400);
  for(const h of [1500,900,700]){await p.resize(1080,h);await sl(300);const r=await p.eval("[...document.querySelectorAll('.cxMain>.cxUseBar>.cxUse')].filter(e=>e.offsetHeight).map(e=>{const b=e.getBoundingClientRect();return [b.top,b.bottom,Math.max(...[...e.querySelectorAll('*')].filter(x=>x.getClientRects().length).map(x=>x.getBoundingClientRect().bottom))].map(Math.round)})");await p.screenshot('shots/cuts-'+h+'.png');
   ok(r.length===3&&r.every((x,i)=>x[2]<=x[1]+1&&(!i||x[0]>=r[i-1][1]-1)),'at height '+h+' no model row covers the next',r)}
  await p.resize(1080,1500);
  const over="(()=>{const q=s=>document.querySelector(s),R=e=>e&&e.getClientRects().length?e.getBoundingClientRect():null,hit=(a,b)=>!!a&&!!b&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;const s=R(q('.cxComposer .cxActs')),h=R(q('.cxComposer .tabHint')),x=R(q('.cxExpand')),g=R(q('.cxComposer .garnish button'));return {up:q('.cxComposer').classList.contains('actsUp'),hint:!!h,exp:!!x,petals:!!g,hs:hit(h,s),xg:hit(x,g)}})()";
  await p.eval("localStorage.season='spring';localStorage.details='on'");await p.eval('location.reload()');await sl(1500);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(600);
  await p.click('.cxComposer textarea');await sl(300);let r=await p.eval(over);ok(r.hint&&!r.hs,'the Tab hint is clear of Send',r);await p.screenshot('shots/cuts-hint.png');
  await p.type('',Array.from({length:14},(_,i)=>'a long line of text number '+i+' that keeps going for a while').join(' ').repeat(3));await sl(500);r=await p.eval(over);ok(r.exp&&!r.xg,'Expand and Hide petals do not cover each other',r);await p.screenshot('shots/cuts-expand.png');
 }
 ok(!p.errors.length,'no errors on the page',p.errors)}catch(e){ok(false,'stopped',e.message);await p.screenshot('shots/cuts-fail-'+kind+'.png').catch(()=>{})}
await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit();
