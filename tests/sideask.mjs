// A question while a team works is answered on the side: nobody stops, and unfinished work is never lost.
import {start} from './launch.mjs';import {open} from './page.mjs';
let good=0,bad=0;const ok=(x,w,i)=>{x?good++:bad++;console.log((x?'PASS ':'FAIL ')+w+(x?'':' '+JSON.stringify(i)?.slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms)),cur="tandemTabs.find(tandemTabs.active)",running="tandemTabs.kit.runs.has(tandemTabs.active)";
const YES=['Why is there no photo in filee always','what is it doing now','how long will this take?','@Opus 5.6 why did you pick this','do we need a voice','The site looks empty. Why?','bakit ang tagal'],NO=['what about a voice  and subltle sound effects','can you make it blue?','Make it blue, ok?','why is it red? make it blue','Is it red? then change it to blue','continue','why dont you add music','use real photos'];
const t=await start({port:+process.argv[2]}),p=await open(t),show=()=>p.eval(cur+".msgs.map(m=>[m.who,m.role||'',m.side||'',m.error,m.streaming||'',(m.text||'').slice(0,40)])").catch(()=>'');
try{await p.waitFor("window.tandemTabs&&tandemTabs.active&&TOKEN");await sl(900);
 const PICK="{id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'}",AGENT="{id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'}";
 const say=async text=>{await p.click('.cxComposer textarea');await p.type('',text);await sl(150);await p.key('Enter');await sl(250)},gate="[...document.querySelectorAll('.cxGate button')].find(b=>b.textContent==='Build it'&&b.getClientRects().length)";
 const go=async(G,text)=>{await p.eval("(()=>{tandemTabs.newChat();const t="+cur+",G="+G+";tandemTabs.setMembers(t,[G]);t.cwd="+JSON.stringify(t.project)+";t.mode='team';t.team={planner:G.id,builders:[G.id],auditor:G.id,fixes:0,approve:true};tandemTabs.persist(t);tandemTabs.paint()})()");await say(text);await p.waitFor('!!'+gate,30000)};
 const side=cur+".msgs.filter(m=>m.side)",building=cur+".msgs.some(m=>m.role==='builder'&&m.streaming)";
 const part=process.argv[3]||'all';
 for(const [name,G] of [['picked model',PICK],['agent',AGENT]].filter(x=>part==='all'||x[0].startsWith(part))){
  await go(G,'ALLPASS SLOW make it');
  await say('why is the plan like this');await p.waitFor(side+".some(m=>!m.streaming)",25000);
  ok(await p.eval('!!'+gate)&&(await p.eval(side+'[0].error'))==='',name+': a question about the plan is answered and the plan still waits',await show());
  ok(await p.eval(side+"[0].who")!=='agent:claude'&&!/Created|Edited/.test(await p.eval(side+'[0].text')),name+': it cannot change files',await p.eval(side));
  await p.eval(gate+'.click()');await p.waitFor(building,20000);const n=t.calls().length;
  await say('Why is there no photo in filee always');ok(await p.eval(building),name+': the worker keeps working',await show());
  await p.waitFor(side+".length===2&&"+side+".every(m=>!m.streaming)",30000);const a=await p.eval(side+"[1]");ok(a.text&&!a.error,name+': the question gets its answer',a);
  const c=t.calls().slice(n).find(c=>/\[The user asks this while the team is working/.test(c.prompt||''));ok(c&&!/(^|[ ,])(Edit|Write)([ ,]|$)/.test((c.args||[]).join(' ').replace(/--disallowedTools \S+/,''))&&/Task 1, being built/.test(c.prompt),name+': it knows where the team is and only looks',c&&[c.args?.join(' ').slice(0,700),c.prompt?.slice(0,500)]);
  await p.waitFor('!'+running,60000);ok(await p.eval(cur+".pipe?.stage")==='done'&&!await p.eval(cur+".msgs.some(m=>m.error)"),name+': the team finishes',await show());
 }
 if(part==='all'||part==='keep'){
 const words=await p.eval('['+JSON.stringify(YES)+','+JSON.stringify(NO)+'].map(l=>l.map(x=>tandemTabs.kit.asks(x)))');ok(words[0].every(Boolean)&&!words[1].some(Boolean),'questions and wishes are told apart',words);
 await go(PICK,'ALLPASS SLOW make it');await p.eval(gate+'.click()');await p.waitFor(building,20000);
 const q=()=>p.eval("("+cur+".queue||[]).map(x=>x.text)");await say('what about a voice and subtle sound effects');await say('can you make it blue?');ok((await q()).length===2&&!await p.eval(side+'.length'),'a wish waits in line instead',await q());
 ok(await p.eval("[...document.querySelectorAll('.cxQueue button')].filter(b=>b.textContent==='Ask now'&&b.getClientRects().length).length")===2,'with a button to ask it now');
 await p.eval("[...document.querySelectorAll('.cxQueue button')].find(b=>b.textContent==='Ask now').click()");await sl(300);ok((await q()).length===1&&await p.eval(side+'.length')===1&&await p.eval(building),'which stops nobody',await show());
 await p.eval('location.reload()').catch(()=>{});await sl(900);await p.waitFor("window.tandemTabs&&tandemTabs.active&&TOKEN");await p.waitFor(side+".length===1&&"+side+".every(m=>!m.streaming&&m.text&&!m.error)",30000);ok(true,'a reload in between does not lose the answer');
 ok(await p.eval(running),'and the team is still at it',await show());
 await p.eval(cur+".queue=[]");await p.eval("tandemTabs.kit.runs.get(tandemTabs.active).stop(true)");await p.waitFor('!'+running,15000);const left=await p.eval(cur+".pipe.tasks.length");
 await say('NOTASKS why did it stop');await p.waitFor(cur+".msgs.at(-1).who!=='you'&&!"+running,40000);const v=await p.eval(cur+".pipe&&{stage:"+cur+".pipe.stage,n:"+cur+".pipe.tasks.length,bar:document.querySelector('.cxResume')?.innerText}");ok(v?.stage==='stopped'&&v.n===left&&/Stopped with|not checked yet/.test(v.bar||''),'after a stop, a question leaves the unfinished work and Continue in place',[v,await show()]);
 }
 ok(!p.errors.length,'no page errors',p.errors);
}catch(e){bad++;console.log('FAIL stopped',e.message,JSON.stringify(await show()).slice(0,1200))}
await p.close();await t.stop();console.log(good+' passed, '+bad+' failed');process.exit()
