// The Group chat tab in the side panel can always be opened again, and it names who really got each message.
import {start} from './launch.mjs';import {open} from './page.mjs';const t=await start({port:+(process.argv[2]||47960)}),p=await open(t,{width:1400,height:850});let a=0,b=0;const ok=(c,m,x)=>{c?a++:b++;console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x)))},wait=ms=>new Promise(r=>setTimeout(r,ms));
const cur='tandemTabs.find(tandemTabs.active)',M=x=>`{id:'claude|${x}',kind:'model',provider:'claude',model:'${x}',label:'${x}'}`,on=()=>p.eval("document.querySelector('#logDock .tab.on')?.dataset.tab"),seen=()=>p.eval("(b=>!!b&&b.getClientRects().length>0)(document.querySelector('#logDock [data-tab=shared]'))");
try{
  await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await p.eval("localStorage.cxLayout='unified';localStorage.cxLog='on'");await p.reload();await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await wait(900);
  ok(await seen(),'Unified: the Group chat tab is there');ok(await on()!=='shared','Unified starts on another tab',await on());
  await p.click('#logDock [data-tab=shared]');await wait(300);ok(await on()==='shared','it opens');
  await p.click('#logDock [data-tab=work]');await wait(300);await p.click('#logDock [data-tab=shared]');await wait(300);ok(await on()==='shared','and opens again after another tab');
  await p.click('#dockBtn');await wait(300);await p.click('#dockBtn');await wait(400);ok(await on()==='shared'&&await seen(),'hiding and showing the panel keeps it',await on());
  await p.eval('tandemTabs.setMembers('+cur+',['+M('claude-sonnet-5-6')+'])');await p.eval('tandemTabs.kit.send('+cur+",'SAY(one)')");await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)&&'+cur+'.msgs.length>1',20000);
  await p.eval('tandemTabs.setMembers('+cur+',['+M('claude-opus-5-6')+'])');await p.eval('tandemTabs.kit.send('+cur+",'SAY(two)')");await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)&&'+cur+".msgs.at(-1).text.includes('two')",20000);await wait(500);
  const to=await p.eval("[...document.querySelectorAll('#pane-shared .tvMsg.you .tvTo')].map(x=>x.textContent)");ok(to.length===2&&/sonnet/i.test(to[0])&&/opus/i.test(to[1]),'after a swap each message keeps the model that answered it',to);
  ok(!p.errors.length,'no page errors',p.errors);
}catch(e){ok(false,'sidetab',e.message)}await p.close();await t.stop();console.log(a+' passed, '+b+' failed');process.exit(b?1:0);
