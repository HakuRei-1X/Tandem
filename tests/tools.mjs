import {start} from './launch.mjs';import {open} from './page.mjs';const t=await start({port:+process.argv[2]}),p=await open(t,{}),sl=ms=>new Promise(r=>setTimeout(r,ms)),cur="tandemTabs.find(tandemTabs.active)";let n=0,bad=0;const ok=(v,l,x)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x)))};
const M=(x,l)=>`{id:'claude|${x}',kind:'model',provider:'claude',model:'${x}',label:'${l}'}`,menu="(()=>{const m=[...document.querySelectorAll('.cxMenu')].find(m=>m.offsetParent||m.getClientRects().length);if(!m)return null;const r=m.getBoundingClientRect();return {text:m.innerText,top:r.top,bottom:r.bottom,h:innerHeight,sh:m.scrollHeight,ch:m.clientHeight,oy:getComputedStyle(m).overflowY}})()";
try{await p.waitFor("window.tandemTabs&&tandemTabs.active&&TOKEN&&tandemPlus.lab");await sl(500);await p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,[${M('claude-opus-5-6','Opus 5.6')}]);t.cwd=${JSON.stringify(t.project)};tandemTabs.persist(t);tandemTabs.paint()})()`);
const big=[];for(const [w,h] of [[1920,1080],[1180,760]]){await p.resize(w,h);await sl(400);await p.click('.cxComposer button','Tools');await sl(350);const m=await p.eval(menu);ok(m&&['Flow','Arena','App builder','Bug Hunter','Project map','Saver','Saved prompts','Project ›','Tandem ›'].every(x=>m.text.includes(x)),'everything is there at '+w,m);ok(m&&m.top>=0&&m.bottom<=m.h&&(m.sh<=m.ch+1||/auto|scroll/.test(m.oy)),'and it fits at '+w,m);await p.screenshot('shots/tools-'+w+'.png');await p.key('Escape');await sl(200)}
await p.click('.cxComposer button','Tools');await sl(300);await p.click('.cxMenu button','Project ›');await sl(400);const m=await p.eval(menu);ok(m&&m.text.includes('Autopilot')&&!/\bFlow\b|Arena|Models\n/.test(m.text),'the Project part has only the rest',m);await p.key('Escape');await sl(200);
await p.click('.cxKit');await sl(200);
const names=await p.eval("tandemPlus.items("+cur+").map(x=>x.n)");
const missing=await p.eval("(()=>{const input=document.querySelector('.cxMenuQ');return tandemPlus.items("+cur+").filter(x=>{input.value=x.n;input.dispatchEvent(new Event('input'));return document.querySelector('.cxDirectory .cxOptL')?.textContent!==x.n}).map(x=>x.n)})()");
ok(names.length>=55&&!missing.length,'each tool ranks first when searched by name',missing);
await p.click('.cxMenuF button','Clear search');await p.click('.cxDirectory button','Project ›');await sl(200);
await p.click('.cxMenuF button','All tools');await sl(150);
ok((await p.eval(menu))?.text.includes('Saved prompts'),'the submenu returns to all tools');
await p.type('.cxMenuQ','elevenlabs');await p.key('Enter');await sl(450);
ok(await p.eval("document.querySelector('.plDlg[open]')?.innerText.includes('ElevenLabs')"),'Enter opens a tool by a familiar keyword');
await p.key('Escape');await sl(200);
await p.click('[data-more=find]');await p.click('.dyScope','Settings');
ok(await p.eval("[...document.querySelectorAll('#personal nav [data-view]')].every(b=>[...document.querySelectorAll('.dyHit span')].some(e=>e.textContent===b.textContent))"),'all profile pages can be found in Settings');
await p.type('.dyPal input','wallpaper');await p.key('Enter');await sl(350);
ok(await p.eval("document.querySelector('#personal[open]')?.dataset.view==='style'"),'settings search opens the right page');
await p.key('Escape');await sl(250);
await p.resize(900,560);await sl(300);await p.click('[data-more=find]');await p.type('.dyPal input','token limits');await p.key('Enter');await sl(400);
ok(await p.eval("document.querySelector('#pane-perms').offsetWidth>0&&document.querySelector('#pane-perms').dataset.view==='tokens'"),'settings can open the side panel at minimum width');
await p.click('#foldLog');await sl(200);
ok(await p.eval("document.querySelector('.cxSide').offsetWidth>0&&document.querySelector('.cxFolder').offsetWidth>0"),'closing the compact panel restores the chat list and folder');
await p.resize(1180,760);await sl(300);
await p.click('.cxComposer button','Tools');await sl(300);await p.click('.cxMenu button','Flow');await sl(500);ok(await p.eval("!!document.querySelector('#flowPage')"),'Flow opens from there');}catch(e){bad++;console.log('FAIL crash '+e.message)}
console.log(n+' passed, '+bad+' failed');await p.close();await t.stop();process.exit(bad?1:0);
