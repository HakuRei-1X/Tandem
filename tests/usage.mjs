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
  T.persist(t);T.paint();T.showPanel();
  const mock={...agent,codex:{...agent.codex},claude:{...agent.claude}};
  // Keep background status events from overwriting the sample limits during this test.
  for(const k of ['codex','claude'])Object.defineProperty(agent,k,{get:()=>mock[k],set:()=>{},configurable:true});
  agent.codex.usage={five:.25,week:.52,fiveReset:now+3600000,weekReset:now+172800000,credits:12,seen:now};
  agent.claude.usage={five:.9,week:.42,seen:now};
  tandemConnect.name=id=>'DeepSeek';tandemConnect.credit=id=>({ok:true,rows:[{currency:'USD',total:7.5}]});
  return true
 })()`);
 await p.click('#moreTabs');await p.click('[data-tab=usage]');await p.waitFor("document.querySelector('.ugTotal strong')?.innerText==='$2.00'",4500);
 await check("document.querySelectorAll('.ugLocal').length===2",'same local model in agent and chat modes counted once');
 await check("document.querySelector('#pane-usage').textContent.includes('25% used')&&document.querySelector('#pane-usage').textContent.includes('52% used')",'both account windows');
 await check("document.querySelector('#pane-usage').textContent.includes('USD 7.5')&&document.querySelector('#pane-usage').textContent.includes('Credits left')",'cash and credit balances');
 await check("document.querySelector('.ugTotal strong').innerText==='$2.00'",'separate input and output rates');
 await check("[...document.querySelectorAll('#pane-usage .ugName')].every(x=>x.querySelector('.ugLogo svg,.ugLetter'))&&['Codex','Claude','DeepSeek','Qwen3-4B','Hermes-3-8B'].every(n=>[...document.querySelectorAll('#pane-usage .ugName')].some(x=>x.textContent.startsWith(n)&&x.querySelector('svg')))",'a logo on every account and local model');
 await new Promise(r=>setTimeout(r,310));await p.screenshot('shots/usage.png');
 await check("tandemAI.list.every(x=>/<(path|svg)/.test(tandemAI.badge({provider:x.id==='codex'||x.id==='claude'?x.id:'cloud',model:x.id+':'})))",'every known AI has a logo');
 await check("document.querySelector('#pane-usage').textContent.includes('75% left')&&document.querySelector('.ugTrack').getAttribute('aria-valuenow')==='25'&&document.querySelector('#pane-usage').textContent.includes('Resets in')",'remaining allowance and reset countdown');
 await check("new Set([...document.querySelectorAll('#logDock .tab:not([hidden])')].map(x=>x.offsetTop)).size===2",'the unified desktop has two rows of tabs');
 await p.click('.ugNav button','Local');await p.click('.ugLocal summary');
 await E("document.querySelector('.ugRates input').value='1.40';true");await p.click('.ugRates button','Apply');
 await check("document.querySelector('.ugTotal strong').innerText==='$3.00'",'rate changes only its model');
 await p.click('.ugRates button','Reset');
 await E("(()=>{const el=document.querySelector('.ugRates input');el.value='0.125';el.dispatchEvent(new Event('input',{bubbles:true}))})()");
 await p.click('.ugNav button','Accounts');await p.click('.ugNav button','Local');
 await check("document.querySelector('.ugRates input').value==='0.125'",'unsaved rates stay with the model when switching views');
 await check("document.querySelector('.ugTotal strong').innerText==='$2.00'",'default prices restored');
 await p.click('.ugNav button','Accounts');
 await check("!document.querySelector('.ugTotal')&&!!document.querySelector('.ugCard')",'account filtering');
 await p.click('.ugNav button','All');
 // Continue in a new chat, then branch from that copy. Each copy has fresh UI IDs.
 await E("document.querySelector('.cxItem[aria-current=true] .cxDots').click();true");
 await p.click('.cxMenu .cxOpt','Continue in a new chat');
 await p.waitFor("tandemTabs.find(tandemTabs.active).msgs[0]?.usageId==='1'");
 await E("tandemTabs.flush()");
 const saved=(await t.post('/chat-log',{action:'list'})).chats;
 await check(String(saved.some(t=>t.msgs[0]?.usageId==='1'&&t.msgs[0].id!=='1')),'reply identity survives saving a copy');
 const branch=()=>E("[...document.querySelectorAll('#tabPage button')].filter(x=>x.textContent==='Branch').at(-1).click();true");
 await branch();await E("tandemTabs.flush()");
 await p.click('.ugNav button','Local');
 await check("document.querySelector('.ugTotal strong').innerText==='$2.00'&&tandemTabs.find(tandemTabs.active).msgs[0].usageId==='1'",'copies and branches do not inflate savings');
 const original=await E("tandemTabs.tabs().find(t=>t.msgs[0]?.id==='1').id");
 for(const msg of ['1','lost'])await t.post('/activity',{action:'record',chat:original,msg,model:'local:Qwen3-4B',length:5,tokens:1000000,inputTokens:1000000,outputTokens:0});
 await p.click('#pane-usage header button');await p.waitFor("!document.querySelector('#pane-usage header button').disabled");
 await check("document.querySelector('.ugTotal strong').innerText==='$2.40'",'a recorded reply missing from a partial chat counts exactly once');
 await E(`(()=>{
   const T=tandemTabs,t=T.find(T.active);t.temp=true;
   t.msgs.push({id:'private',time:Date.now(),who:'local|Private',provider:'local',model:'Private',text:'temporary',use:{in:1000000,out:0}});
   T.paint();return true;
 })()`);
 await branch();await E("tandemTabs.flush()");
 await check("tandemTabs.find(tandemTabs.active).temp===true",'branching a temporary chat keeps it temporary');
 const data=await t.post('/chat-log',{action:'list'});
 await check(String(!data.chats.some(c=>c.msgs.some(m=>m.id==='private'||m.usageId==='private'))),'a temporary branch stays off disk');
 await E(`(()=>{
   const T=tandemTabs,old=T.tabs().find(x=>x.msgs[0]?.id==='1');
   const reply=(id,provider,model)=>({id,time:Date.now(),who:provider+'|'+model,provider,model,text:'Test',usageTotal:12345});
   old.msgs.push(reply('5','cloud','openrouter:example'),reply('6','cloud','custom1:remote'),reply('7','codex','test-model'),reply('8','cloud','kimi:moon'));
   tandemConnect.name=id=>({custom1:'Local',openrouter:'OpenRouter',kimi:'Kimi'})[id.split(':')[0]]||'DeepSeek';
   tandemConnect.credit=id=>id.startsWith('openrouter:')?{remaining:3.25,weekly:1.75,period:'weekly'}:id.startsWith('kimi:')?{ok:true,rows:[{currency:'CNY',total:33}]}:undefined;
   S.agents.codex.usage={five:.97,fiveMinutes:60,week:.95,weekReset:Date.now()-1000,seen:Date.now()};
   return true;
 })()`);
 await p.click('.ugNav button','All');
 await check("document.querySelector('.ugTotal strong').innerText==='$2.40'&&!document.querySelector('#pane-usage').textContent.includes('Private')&&document.querySelectorAll('.ugLocal').length===2",'temporary replies and a provider named Local are excluded from savings');
 await check("['3% left','1 hour','Awaiting update','Key spend this week','$1.75','$3.25','CNY 33'].every(x=>document.querySelector('#pane-usage').textContent.includes(x))",'custom window, expired window, Kimi and OpenRouter');
 await p.type('.ugSearch','test-model');
 await check("document.querySelectorAll('.ugCard').length===1&&document.querySelector('.ugCard details').open&&document.querySelector('.ugCard').textContent.includes((12345).toLocaleString())",'model search opens its reported usage');
 await p.key('Escape');
 await check("!document.querySelector('.ugSearch').value&&document.querySelectorAll('.ugCard').length>1",'Escape clears the search');
 await p.click('[data-tab=work]');await E("showProfile('stats')");await p.click('#personal button','Limits, credits');
 await p.waitFor("document.querySelector('#pane-usage.on')?.offsetWidth");
 await check("!document.querySelector('#personal').open",'Activity links back to the Usage tab');
 for(const w of [1250,980,901,780]){
  await p.resize(w,620);await new Promise(r=>setTimeout(r,150));await E("tandemTabs.showPanel();true");await new Promise(r=>setTimeout(r,220));
  await check("document.querySelector('#pane-usage').offsetWidth>0&&[...document.querySelectorAll('#pane-usage,.ugBody,.ugCard,.ugNav,#logDock .tabs')].every(x=>x.scrollWidth<=x.clientWidth+2)",'fits at '+w+'px');
 }
 await p.click('[data-tab=work]');await check("!document.querySelector('#pane-usage').offsetWidth",'switch away');
 await p.key('k',{ctrl:true});await p.type('.dyPal input','usage tab');await p.key('Enter');
 await p.waitFor("document.querySelector('#pane-usage.on')");await check("!!document.querySelector('#pane-usage').offsetWidth",'usage is searchable');
 await p.resize(1440,850);await new Promise(r=>setTimeout(r,190));
 const oldChat=await t.post('/local-history',{action:'save',model:'Legacy-Q',messages:[{role:'user',content:'abcd1234'},{role:'assistant',content:'123456789'},{role:'user',content:'unanswered, ignore this'}]});
 const oldUsage=await t.post('/activity',{action:'modelUsage'}),legacy=oldUsage.chats.find(c=>c.id===oldChat.chat.id);
 await check(String(legacy?.inputTokens===2&&legacy?.outputTokens===3&&!JSON.stringify(oldUsage).includes('abcd1234')),'legacy history supplies counts only and skips unanswered prompts');
 await p.click('.ugNav button','Local');await p.click('#pane-usage header button');
 await p.waitFor("[...document.querySelectorAll('.ugLocal')].some(x=>x.textContent.includes('Legacy-Q'))");
 await check("[...document.querySelectorAll('.ugLocal')].some(x=>x.textContent.includes('Legacy-Q')&&x.textContent.includes('Approx. Tokens')&&x.textContent.includes('2 in · 3 out'))",'the older model is listed and labelled approximate');
 await t.post('/activity',{action:'record',chat:legacy.id,model:legacy.model,length:8,tokens:100,output:10});
 const measured=await t.post('/activity',{action:'modelUsage'});
 await check(String(!measured.chats.some(c=>c.id===legacy.id)&&measured.rows.some(r=>r.chat===legacy.id&&r.tokens===100)),'a reported total takes precedence over an old estimate');
 await p.click('#pane-usage header button');
 await p.waitFor("[...document.querySelectorAll('.ugLocal')].some(x=>x.textContent.includes('Legacy-Q')&&x.textContent.includes('No estimate'))");
 await check("document.querySelector('.ugTotal strong').innerText==='$2.40'",'a total without a split does not inflate savings');
 // Reload to restore real status events. The harness runs its simulated Claude executable.
 await p.reload();await p.waitFor('window.tandemTabs?.active&&TOKEN&&S.agents?.claude');
 const id=await E("(()=>{const T=tandemTabs,t=T.newChat();T.setMembers(t,[T.kit.agentMember('claude')]);T.persist(t);T.paint();T.kit.send(t,'Hello');return t.id})()");
 await p.waitFor("tandemTabs.find("+JSON.stringify(id)+")?.msgs.some(m=>m.provider==='claude'&&!m.streaming&&m.text)",20000);
 await E('tandemTabs.flush()');
 const answer=(await t.post('/chat-log',{action:'list'})).chats.find(c=>c.id===id)?.msgs.find(m=>m.provider==='claude');
 await check(String(!!answer?.model&&answer.model!=='claude'&&answer.usageTotal===15),'a finished agent reply keeps its actual model and token count on disk');
 if(p.errors.length)throw Error(p.errors.slice(0,3).join(' '));
}catch(e){bad++;console.log('FAIL '+e.message);console.log(await E("document.querySelector('#pane-usage')?.innerText?.slice(0,500)"),p.errors.slice(0,2));await p.screenshot('shots/usageFail.png')}
finally{await p.close();await t.stop()}
console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
