import {start} from './launch.mjs';import {open} from './page.mjs';const t=await start({port:+process.argv[2]}),p=await open(t,{}),sl=ms=>new Promise(r=>setTimeout(r,ms)),cur="tandemTabs.find(tandemTabs.active)";let n=0,bad=0;const ok=(v,l,x)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x)))};
const M=(x,l)=>`{id:'claude|${x}',kind:'model',provider:'claude',model:'${x}',label:'${l}'}`,menu="(()=>{const m=[...document.querySelectorAll('.cxMenu')].find(m=>m.offsetParent||m.getClientRects().length);if(!m)return null;const r=m.getBoundingClientRect();return {text:m.innerText,top:r.top,bottom:r.bottom,h:innerHeight,sh:m.scrollHeight,ch:m.clientHeight,oy:getComputedStyle(m).overflowY}})()";
try{await p.waitFor("window.tandemTabs&&tandemTabs.active&&TOKEN&&tandemPlus.lab");await sl(500);await p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,[${M('claude-opus-5-6','Opus 5.6')}]);t.cwd=${JSON.stringify(t.project)};tandemTabs.persist(t);tandemTabs.paint()})()`);
const big=[];for(const [w,h] of [[1920,1080],[1180,760]]){await p.resize(w,h);await sl(400);await p.click('.cxComposer button','Tools');await sl(350);const m=await p.eval(menu);ok(m&&['Saved prompts','Side question','Send later','All tools'].every(x=>m.text.includes(x)),'the short list is there at '+w,m);ok(m&&m.top>=0&&m.bottom<=m.h&&(m.sh<=m.ch+1||/auto|scroll/.test(m.oy)),'and it fits at '+w,m);await p.screenshot('shots/tools-'+w+'.png');await p.key('Escape');await sl(200)}
await p.click('.cxComposer button','Tools');await sl(300);await p.click('.cxMenu button','All tools');await sl(400);await p.click('.dyPal button','Show all');await sl(200);const m=await p.eval("document.querySelector('.dyPal').innerText");ok(['Flow','Arena','App builder','Bug Hunter','Project map','Saver','Autopilot'].every(x=>m.includes(x)),'All tools has everything',m.slice(0,1500));
const names=await p.eval("tandemPlus.items("+cur+").map(x=>x.n)");
const missing=await p.eval("(()=>{const input=document.querySelector('.dyPal input');return tandemPlus.items("+cur+").filter(x=>{input.value=x.n;input.dispatchEvent(new Event('input'));return document.querySelector('.dyHit span')?.textContent.trim()!==x.n}).map(x=>x.n)})()");
ok(names.length>=55&&!missing.length,'each tool ranks first when searched by name',missing);
await p.key('Escape');await sl(200);await p.tool('elevenlabs');
ok(await p.eval("document.querySelector('.plDlg[open]')?.innerText.includes('ElevenLabs')"),'Enter opens a tool by a familiar keyword');
await p.key('Escape');await sl(200);
await p.click('[data-more=find]');await p.click('.dyScope','Settings');await sl(150);await p.click('.dyPal button','Show all');await sl(150);
ok(await p.eval("[...document.querySelectorAll('#personal nav [data-view]')].every(b=>[...document.querySelectorAll('.dyHit span')].some(e=>e.textContent===b.textContent))"),'all profile pages can be found in Settings');
await p.type('.dyPal input','wallpaper');await sl(250);console.log('first: '+await p.eval("[...document.querySelectorAll('.dyHit')].slice(0,3).map(x=>x.innerText.replace(/\\n/g,' ')).join(' | ')"));await p.key('Enter');await sl(350);
ok(await p.eval("document.querySelector('#personal[open]')?.dataset.view==='style'"),'settings search opens the right page');
await p.key('Escape');await sl(250);
await p.resize(900,560);await sl(300);await p.click('[data-more=find]');await p.type('.dyPal input','token limits');await p.key('Enter');await sl(400);
ok(await p.eval("document.querySelector('#pane-perms').offsetWidth>0&&document.querySelector('#pane-perms').dataset.view==='tokens'"),'settings can open the side panel at minimum width');
await p.click('#foldLog');await sl(200);
ok(await p.eval("document.querySelector('.cxSide').offsetWidth>0&&document.querySelector('.cxFolder').offsetWidth>0"),'closing the compact panel restores the chat list and folder');
await p.resize(1180,760);await sl(300);
await p.tool('Flow');await sl(300);ok(await p.eval("!!document.querySelector('#flowPage')"),'Flow opens from there');}catch(e){bad++;console.log('FAIL crash '+e.message)}
console.log(n+' passed, '+bad+' failed');await p.close();await t.stop();process.exit(bad?1:0);
