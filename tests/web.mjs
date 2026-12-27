// Models can search the web. Pages are asked for, once for a chat, and never one on this PC. node web.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1300,height:850}),cur='tandemTabs.find(tandemTabs.active)',A={id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'};
const chat=(tools,folder=true)=>p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,${JSON.stringify([A])});${folder?'t.cwd='+JSON.stringify(t.project)+';':''}t.tools=${JSON.stringify(tools)};tandemTabs.persist(t);tandemTabs.paint()})()`);
const type=async s=>{await p.click('.cxComposer textarea');await p.type('',s);await p.key('Enter');await sl(600)},idle=()=>p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',30000),last=()=>p.eval(cur+'.msgs.at(-1).text'),card=()=>p.eval("document.querySelector('.cxAsk')?.innerText||''");
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(900);
  await chat('edit');await type('WEBJOB');await p.waitFor("document.querySelector('.cxAsk')",15000);const c=await card();
  ok(/Open this web page\?/.test(c)&&/example\.com\/a/.test(c)&&/Allow the web in this chat/.test(c),'a page is asked for, a search is not',c);
  await p.click('.cxAsk button','Allow the web in this chat');await idle();ok(/Web yes no no yes yes\./.test(await last()),'one yes covers the chat, and addresses at home stay closed',await last());
  const call=()=>t.calls().filter(x=>x.tools!==undefined).at(-1);ok(/WebSearch,WebFetch/.test(call().tools)&&/You can search the web/.test(call().prompt),'the model has the tools and knows it',call().tools);
  await chat('read');await type('hello there');await idle();ok(/WebSearch/.test(call().tools)&&!/WebFetch|Bash|Write/.test(call().tools),'look only can search, nothing more',call().tools);
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message)}await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
