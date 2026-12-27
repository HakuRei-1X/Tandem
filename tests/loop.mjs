// /loop goes on by itself until the work is done, and stops when it should. node loop.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1300,height:850}),cur='tandemTabs.find(tandemTabs.active)';
const chat=k=>p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,[${JSON.stringify(k==='codex'?{id:'codex|gpt-test-a',kind:'model',provider:'codex',model:'gpt-test-a',label:'Astra'}:{id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'})}]);t.cwd=${JSON.stringify(t.project)};t.tools='edit';tandemTabs.persist(t);tandemTabs.paint()})()`);
const type=async s=>{await p.click('.cxComposer textarea');await p.type('',s);await p.key('Enter');await sl(500)},idle=()=>p.waitFor("!tandemTabs.kit.runs.has(tandemTabs.active)&&!("+cur+".loop?.on)",40000),msgs=()=>p.eval(cur+".msgs.map(m=>m.who+': '+(m.text||m.error||''))");
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(900);
  for(const k of ['claude','codex']){await chat(k);await type('/loop LOOPJOB finish the roadmap');await idle();const l=await msgs();ok(l.filter(x=>/part \d is made/.test(x)).length===4&&/Everything is done, after 4 rounds/.test(l.at(-1))&&!l.some(x=>/LOOP:/.test(x))&&l.some(x=>/\*\*Next:\*\* part 3/.test(x)),k+' goes on until it is done',l)}
  await chat('claude');await type('/loop LOOPASK it');await idle();let l=await msgs();ok(/Which color\?/.test(l.at(-2))&&/waits for your answer/.test(l.at(-1)),'it stops for a real question',l);
  await chat('claude');await type('/loop LOOPSILENT it');await idle();l=await msgs();ok(l.length===4&&/did not say what is left/.test(l.at(-1)),'it does not go on for nothing',l);
  await chat('claude');await type('/loop LOOPSAME it');await idle();l=await msgs();ok(/stuck on the same part/.test(l.at(-1))&&l.length<8,'it notices when it is stuck',l);
  await chat('claude');await type('/loop LOOPLONG it');await sl(1500);await p.click('.cxStop');await idle();await sl(1500);const c=(await msgs()).length;await sl(2500);ok((await msgs()).length===c,'Stop ends the loop',await msgs());
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message+' '+JSON.stringify(await msgs().catch(()=>'')).slice(0,600))}await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
