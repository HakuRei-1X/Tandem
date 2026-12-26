import {start} from './launch.mjs';
import {open} from './page.mjs';
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1440,height:850});
let n=0,bad=0;
const E=x=>p.eval(x),check=async (s,l)=>{if(!await E(s))throw Error(l);n++;console.log('PASS '+l)};
try{
 await p.waitFor("window.tandemTabs?.active&&TOKEN&&window.tandemConnect");
 await E(`(()=>{
  const T=tandemTabs,t=T.find(T.active),now=Date.now(),agent=S.agents;
  const a={id:'agent:codex',provider:'codex',kind:'agent',label:'Codex',model:'codex'};
  T.setMembers(t,[a]);t.name='Trail map';
  const reply=(id,provider,model,i,o)=>({id,time:now,provider,model,label:model,who:provider+'|'+model,text:'Draft ready.',use:{in:i,out:o}});
  t.msgs=[reply('1','local','Qwen3-4B',1000000,500000),reply('2','local','local:Qwen3-4B',0,250000),reply('3','local','Hermes-3-8B',1000000,0),reply('4','cloud','deepseek:chat',100,250)];
  T.paint();T.showPanel();
  const mock={...agent,codex:{...agent.codex},claude:{...agent.claude}};
  // Keep background status events from overwriting the sample limits during this test.
  for(const k of ['codex','claude'])Object.defineProperty(agent,k,{get:()=>mock[k],set:()=>{},configurable:true});
  agent.codex.usage={five:.25,week:.52,fiveReset:now+3600000,weekReset:now+172800000,credits:12,seen:now};
  agent.claude.usage={five:.9,week:.42,seen:now};
  tandemConnect.name=id=>'DeepSeek';tandemConnect.credit=id=>({ok:true,rows:[{currency:'USD',total:7.5}]});
  return true
 })()`);
 await p.click('[data-tab=usage]');await p.waitFor("document.querySelector('.ugTotal strong')?.innerText==='$2.00'",4500);
 await check("document.querySelectorAll('.ugLocal').length===2",'same local model in agent and chat modes counted once');
 await check("document.querySelector('#pane-usage').textContent.includes('25% used')&&document.querySelector('#pane-usage').textContent.includes('52% used')",'both account windows');
 await check("document.querySelector('#pane-usage').textContent.includes('USD 7.5')&&document.querySelector('#pane-usage').textContent.includes('Credits left')",'cash and credit balances');
 await check("document.querySelector('.ugTotal strong').innerText==='$2.00'",'separate input and output rates');
 await check("[...document.querySelectorAll('#pane-usage .ugName')].every(x=>x.querySelector('.ugLogo svg,.ugLetter'))&&['Codex','Claude','DeepSeek','Qwen3-4B','Hermes-3-8B'].every(n=>[...document.querySelectorAll('#pane-usage .ugName')].some(x=>x.textContent.startsWith(n)&&x.querySelector('svg')))",'a logo on every account and local model');
 await new Promise(r=>setTimeout(r,310));await p.screenshot('shots/usage.png');
 await check("tandemAI.list.every(x=>/<(path|svg)/.test(tandemAI.badge({provider:x.id==='codex'||x.id==='claude'?x.id:'cloud',model:x.id+':'})))",'every known AI has a logo');
 await p.click('.ugNav button','Local');await p.click('.ugLocal summary');
 await E("document.querySelector('.ugRates input').value='1.40';true");await p.click('.ugRates button','Apply');
 await check("document.querySelector('.ugTotal strong').innerText==='$3.00'",'rate changes only its model');
 await p.click('.ugRates button','Reset');
 await check("document.querySelector('.ugTotal strong').innerText==='$2.00'",'default prices restored');
 await p.click('.ugNav button','Accounts');
 await check("!document.querySelector('.ugTotal')&&!!document.querySelector('.ugCard')",'account filtering');
 await p.click('.ugNav button','All');
 for(const w of [1250,980,901,780]){
  await p.resize(w,620);await new Promise(r=>setTimeout(r,150));await E("tandemTabs.showPanel();true");await new Promise(r=>setTimeout(r,220));
  await check("document.querySelector('#pane-usage').offsetWidth>0&&[...document.querySelectorAll('#pane-usage,.ugBody,.ugCard,.ugNav,#logDock .tabs')].every(x=>x.scrollWidth<=x.clientWidth+2)",'fits at '+w+'px');
 }
 await p.click('[data-tab=work]');await check("!document.querySelector('#pane-usage').offsetWidth",'switch away');
 await p.key('k',{ctrl:true});await p.type('.dyPal input','usage tab');await p.key('Enter');
 await p.waitFor("document.querySelector('#pane-usage.on')");await check("!!document.querySelector('#pane-usage').offsetWidth",'usage is searchable');
 if(p.errors.length)throw Error(p.errors.slice(0,3).join(' '));
}catch(e){bad++;console.log('FAIL '+e.message);console.log(await E("document.querySelector('#pane-usage')?.innerText?.slice(0,500)"),p.errors.slice(0,2));await p.screenshot('shots/usageFail.png')}
finally{await p.close();await t.stop()}
console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
