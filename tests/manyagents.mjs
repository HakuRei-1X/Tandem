// Eight agents work at once. Clicks must still reach Tandem at once, and every answer must arrive whole. node manyagents.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,700)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1200,height:800});
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN',30000);await sl(1000);
  const chats=(name,k,text)=>p.eval(`(()=>{const l=[];for(let i=0;i<${k};i++){tandemTabs.newChat();const t=tandemTabs.find(tandemTabs.active),c=i%2;tandemTabs.setMembers(t,[c?{id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'}:{id:'codex|gpt-test-a',kind:'model',provider:'codex',model:'gpt-test-a',label:'GPT'},{id:'claude|x'+i,kind:'model',provider:'claude',model:'claude-sonnet-5-6',label:'Sonnet'}]);t.name='${name} '+i;t.cwd=${JSON.stringify(t.project)};tandemTabs.persist(t);tandemTabs.kit.send(t,'@Sonnet ${text} '+i);l.push(t.id)}return JSON.stringify(l)})()`).then(JSON.parse);
  const ids=await chats('Many',8,'LONGWAIT say something with é and 日本');await p.waitFor('tandemTabs.kit.runs.size>=8',10000);await sl(2500);
  const quick=()=>p.eval(`(async()=>{const s=performance.now();try{await post('/harness',{action:'status'},{signal:AbortSignal.timeout(5000)});return Math.round(performance.now()-s)}catch{return 99999}})()`);
  const ms=await quick();ok(ms<1500,'with eight agents working a click still gets through at once',ms);console.log('  '+ms+' ms, working: '+await p.eval('tandemTabs.kit.runs.size'));
  // One is stopped: only that one ends.
  const s0=Date.now();await p.eval(`tandemTabs.kit.runs.get(${JSON.stringify(ids[0])}).stop(true)`);await p.waitFor(`!tandemTabs.kit.runs.has(${JSON.stringify(ids[0])})`,5000);ok(await p.eval('tandemTabs.kit.runs.size')===7,'Stop ends that agent and no other',[Date.now()-s0]);
  await p.waitFor('tandemTabs.kit.runs.size===0',60000);const ends=JSON.parse(await p.eval(`JSON.stringify(${JSON.stringify(ids)}.map(i=>{const m=tandemTabs.find(i).msgs.at(-1);return [m.error||'',(m.text||'').length,(m.text||'').includes('\\ufffd')]}))`));
  ok(ends.slice(1).every(x=>!x[0]&&x[1]>0&&!x[2]),'the other seven answers are complete',ends);console.log('  '+JSON.stringify(ends[1]));
  // All connections break for a moment, as when a VPN starts.
  {const l=await chats('Cut',6,'SLOW say something with é');await p.waitFor('tandemTabs.kit.runs.size>=6',10000);for(let i=0;i<3;i++){await sl(900);await p.eval('tandemTabs.kit.dropLine()')}await p.waitFor('tandemTabs.kit.runs.size===0',60000);
    const e=JSON.parse(await p.eval(`JSON.stringify(${JSON.stringify(l)}.map(i=>{const m=tandemTabs.find(i).msgs.at(-1);return [m.error||'',m.text||'']}))`));ok(e.every(x=>!x[0]&&x[1])&&new Set(e.map(x=>x[1].replace(/\d+/g,''))).size===1,'a broken line is joined again, and nothing is lost or doubled',e)}
  // The page is loaded again in the middle of the work.
  const more=await chats('Again',7,'LONGWAIT say something');await p.waitFor('tandemTabs.kit.runs.size>=7',10000);await sl(2500);await p.eval('setTimeout(()=>location.reload(),50)');await sl(2500);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN',30000);await sl(1500);
  const back=await p.eval('tandemTabs.kit.runs.size'),ms2=await quick();ok(back===7&&ms2<1500,'after a reload all seven go on, and a click gets through',[back,ms2]);
  await p.waitFor('tandemTabs.kit.runs.size===0',60000);const e2=JSON.parse(await p.eval(`JSON.stringify(${JSON.stringify(more)}.map(i=>{const m=tandemTabs.find(i).msgs.at(-1);return [m.error||'',(m.text||'').length]}))`));ok(e2.every(x=>!x[0]&&x[1]>0),'and their answers are complete',e2);
  ok(!p.errors.length,'no page errors',p.errors);
}catch(e){ok(false,'ran to the end',e.stack)}await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
