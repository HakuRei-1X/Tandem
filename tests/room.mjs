// The roomier limits hold where they are kept. node room.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,700)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1200,height:800}),cur='tandemTabs.find(tandemTabs.active)';
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(900);
  const plan=JSON.stringify('```tasks\n'+JSON.stringify(Array.from({length:14},(_,i)=>({title:'T'+i,details:'d',files:['f'+i]})))+'\n```');ok(await p.eval('teamView.parseTasks('+plan+').length')===12,'a big job can have 12 tasks');
  await t.post('/skills',{action:'save',name:'long-one',text:'zebra editing lesson '+'x'.repeat(5900)+' LASTWORD'});const r=await(await fetch(t.base+'/skills',{method:'POST',headers:t.headers,body:JSON.stringify({action:'search',q:'zebra editing lesson long one'})})).json();ok(r.skills?.[0]?.text.endsWith('LASTWORD'),'a full skill arrives whole',r.skills?.map(x=>x.text.length));
  await p.eval("(()=>{tandemTabs.newChat();const t="+cur+";tandemTabs.setMembers(t,[{id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'}]);tandemTabs.persist(t);tandemTabs.paint()})()");
  await p.click('.cxComposer textarea');await p.type('','hello there');await p.key('Enter');await sl(600);await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',20000);
  await p.eval("(()=>{const t="+cur+";t.rules=Array.from({length:20},(_,i)=>'rule '+i);tandemTabs.persist(t)})()");await sl(1500);
  const rows=(await(await fetch(t.base+'/chat-log',{method:'POST',headers:t.headers,body:JSON.stringify({action:'list'})})).json());ok(JSON.stringify(rows).includes('rule 19'),'20 pinned rules are kept',JSON.stringify(rows).slice(0,300));
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message)}await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
