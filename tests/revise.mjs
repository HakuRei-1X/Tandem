// After a team is done, the next message changes its work instead of starting over. node revise.mjs <port> [team|solo|flow]
import {start} from './launch.mjs';import {open} from './page.mjs';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,1500)))},sl=ms=>new Promise(r=>setTimeout(r,ms)),part=process.argv[3]||'team';
const t=await start({port:+process.argv[2]});let p=await open(t,{width:1500,height:900});const cur='tandemTabs.find(tandemTabs.active)',O='claude|claude-opus-5-6',S='claude|claude-sonnet-5-6',H='claude|claude-haiku-5-5',M=(id,l)=>({id,kind:'model',provider:'claude',model:id.slice(7),label:l});
const say=async s=>{const b=t.calls().length;await p.click('.cxComposer textarea');await p.type('',s);await p.key('Enter');await sl(700);await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',60000);await sl(300);return t.calls().slice(b).map(c=>c.prompt||'')};
const strip=()=>p.eval("(e=>e.hidden?'':e.innerText.replace(/\\s+/g,' '))(document.querySelector('.cxResume'))"),hint=()=>p.eval("document.querySelector('.cxComposer textarea').placeholder"),stage=()=>p.eval(cur+(part==='flow'?'.flow?.stage':'.pipe?.stage'));
// A fresh browser has no copy of the last 40 chats. Recover everything from the disk save.
async function reopen(){
  const id=await p.eval('tandemTabs.active');
  await p.eval('tandemTabs.flush()');
  ok(!p.errors.length,'no errors before reopening',p.errors);
  await p.close();
  p=await open(t,{width:1500,height:900});
  await p.waitFor('window.tandemTabs&&TOKEN&&tandemTabs.find('+JSON.stringify(id)+')');
  await p.eval('tandemTabs.open('+JSON.stringify(id)+')');
  await sl(300);
}
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(800);
  const made={planner:O,builders:[S],auditor:H},flow={on:true,rounds:1,nodes:[{id:'aa',name:'Maker',who:S,text:'SAY(made)',edit:true,x:0,y:0},{id:'bb',name:'Closer',who:H,text:'SAY(closed)',x:250,y:0}],links:[{a:'aa',b:'bb',when:'ok'}]};
  const team=part==='flow'?made:{planner:part==='solo'?'':O,builders:[S],auditor:H,approve:false,fixes:'auto',...(part==='solo'?{no:{planner:true}}:{})};
  await p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,${JSON.stringify([M(O,'Opus 5.6'),M(S,'Sonnet 5.6'),M(H,'Haiku 5.5')])});t.cwd=${JSON.stringify(t.project)};t.tools='edit';t.mode='team';t.team=${JSON.stringify(team)};tandemTabs.persist(t);tandemTabs.paint();${part==='flow'?'tandemTabs.kit.edit(t).team(v=>{v.flow='+JSON.stringify(flow)+'})':''}})()`);await sl(300);
  ok(await hint()==='Give the team a goal'&&!await strip(),'a new team asks for a goal',[await hint(),await strip()]);
  const one=await say('ALLPASS make the FIRSTGOAL page');ok(await stage()==='done','the team finishes',await stage());ok(!one.some(x=>x.includes('[Finished work]')),'the first goal knows of no finished work');
  ok(/changes the finished work/.test(await strip())&&await hint()==='What should change?','then the box says what your next message does',[await strip(),await hint()]);await p.screenshot('shots/revise-'+part+'.png');
  if(part==='team'){const q=await say('What did you make?');ok(q.some(x=>x.includes('FIRSTGOAL'))&&await stage()==='done','a question knows the work, and the board stays',[await stage(),q.map(x=>x.slice(-300))])}
  await p.send('Page.reload');await sl(1500);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(900);ok(/changes the finished work/.test(await strip()),'also after Tandem was closed',await strip());
  const two=await say('ALLPASS make the button SECONDBLUE');ok(await stage()==='done','the change is made and checked',await stage());
  const with1=x=>x.includes('[Finished work]')&&x.includes('FIRSTGOAL')&&x.includes('SECONDBLUE')&&/Everything else stays exactly as it is/.test(x);
  ok(two.length>=(part==='solo'?2:part==='flow'?2:3)&&two.every(with1),'everyone in the team knows what was made, and to change only this',two.map(x=>[x.slice(0,60),with1(x)]));
  if(part!=='flow')ok(two.some(x=>/Who made what:[\s\S]*\(Sonnet 5.6\)/.test(x)),'with who made which part',two[0]?.slice(0,3000));if(part==='team')ok(two.some(x=>/task1\.txt/.test(x.split('[Finished work]')[1]||'')&&/as few tasks as you can/.test(x)),'the files, and to keep the plan small');
  if(part==='flow')ok(await p.eval(cur+'.flow.goal')==='ALLPASS make the button SECONDBLUE','the goal stays in your own words',await p.eval(cur+'.flow.goal'));
  await reopen();
  ok(await stage()==='done'&&/changes the finished work/.test(await strip()),'the finished board survives a disk-only reopen',await strip());
  const three=await say('ALLPASS and THIRDBIG');ok(three.length>0&&three.every(x=>x.includes('FIRSTGOAL')&&x.includes('SECONDBLUE')&&x.includes('THIRDBIG')&&x.split('[Finished work]').length===2),'a second change knows the first one, once',three.map(x=>x.split('[Finished work]').length));
  await p.click('.cxResume button');await sl(300);ok(/new goal/.test(await strip())&&await hint()==='Give the team a goal','New goal: one click',[await strip(),await hint()]);
  await reopen();
  ok(/new goal/.test(await strip())&&await hint()==='Give the team a goal','New goal survives a disk-only reopen',await strip());
  const four=await say('ALLPASS make a FOURTH thing');ok(four.length&&!four.some(x=>x.includes('[Finished work]')),'and it starts with nothing from before',four.map(x=>x.slice(-300)));ok(/changes the finished work/.test(await strip()),'after that, messages change that work',await strip());
  await p.click('.cxResume button[aria-label="Hide this"]');
  ok(!await strip()&&await hint()==='What should change?','Hide this dismisses the finished work notice without changing the next action',await strip());
  await reopen();
  ok(!await strip()&&await hint()==='What should change?','the dismissal is saved',await strip());
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message);await p.screenshot('shots/fail-revise-'+part+'.png').catch(()=>{})}
await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
