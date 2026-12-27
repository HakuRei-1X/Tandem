// A model that is cut off after it already wrote something: said in the chat, and a backup model goes on. node half.mjs <port>
import fs from 'node:fs';import path from 'node:path';import {start} from './launch.mjs';import {open} from './page.mjs';
const sl=ms=>new Promise(r=>setTimeout(r,ms)),cur='tandemTabs.find(tandemTabs.active)';let good=0,bad=0;const ok=(v,n,x)=>{v?good++:bad++;console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))};
const t=await start({port:+process.argv[2]||52480}),p=await open(t,{width:1200,height:800}),M=(provider,model)=>({kind:'model',id:provider+'|'+model,provider,model,label:model}),S=M('claude','claude-sonnet-5-6'),O=M('claude','claude-opus-5-6'),A=M('codex','gpt-test-a'),B=M('codex','gpt-test-b');
const ill=x=>fs.writeFileSync(path.join(t.state,'sick.json'),JSON.stringify(x)),make=async(l,x='')=>{await p.eval('(()=>{tandemTabs.newChat();const t='+cur+';tandemTabs.setMembers(t,'+JSON.stringify(l)+');t.cwd='+JSON.stringify(t.project)+";t.tools='edit';"+x+'tandemTabs.persist(t);tandemTabs.paint()})()');await sl(250)};
const say=async x=>{await p.click('.cxComposer textarea');await p.type('',x);await p.key('Enter');await sl(500);await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',45000);await sl(250)},msgs=()=>p.eval(cur+'.msgs.map(m=>[m.who,m.hotFor||"",m.error||"",(m.text||"").slice(0,80)])');
try{
  await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(900);
  for(const m of [S,A]){
    await make([m]);ill({[m.model]:'half'});await say('SAY(ONE)');let x=(await msgs()).at(-1);ok(/usage limit/.test(x[2])&&/First I will/.test(x[3]),m.model+': a usage limit halfway is said, and the words stay',x);
    ill({[m.model]:'crash'});await say('SAY(TWO)');x=(await msgs()).at(-1);ok(!!x[2]&&/First I will/.test(x[3]),m.model+': a crash halfway is said',x);
    ill({});await say('SAY(THREE)');x=(await msgs()).at(-1);ok(!x[2]&&/THREE/.test(x[3]),m.model+': the next message works',x);
  }
  for(const [m,b] of [[S,B],[A,O]]){await make([m]);await p.eval('tandemTabs.hotSwap.set('+cur+','+JSON.stringify(b.id)+')');ill({[m.model]:'half'});await say('SAY(SWAP)');const l=await msgs(),x=l.at(-1);ok(x[0]===b.id&&x[1]===m.id&&!!x[3]&&!x[2],m.model+': the backup model goes on after a limit halfway',l)}
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message)}
await p.close();await t.stop();console.log(good+' passed, '+bad+' failed');process.exit(bad?1:0);
