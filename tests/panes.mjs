// Split view: unsent text and attachments of a pane, and the file editor next to working models. node panes.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';
const sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,1200)))};
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1700,height:950}),cur='tandemTabs.find(tandemTabs.active)';
const P={id:'claude|claude-sonnet-5-6',kind:'model',provider:'claude',model:'claude-sonnet-5-6',label:'Sonnet'},O={id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'},G={id:'codex|gpt-listed',kind:'model',provider:'codex',model:'gpt-listed',label:'GPT Listed'};
const msgs=()=>p.eval(cur+".msgs.map(m=>[m.who,m.text,!!m.streaming,m.to||0])"),idle=()=>p.waitFor("document.querySelector('.cxStop').hidden",40000),pane=id=>`.cxPane[data-id="${id}"]`,val=s=>p.eval(`document.querySelector(${JSON.stringify(s)})?.value`),mainBox='.cxComposer textarea';
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await p.eval("localStorage.cxLayout='split'");await p.eval('location.reload()');await sl(1200);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(700);
 await p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,${JSON.stringify([P,O,G])});t.cwd=${JSON.stringify(t.project)};tandemTabs.persist(t);tandemTabs.paint()})()`);await sl(600);
 await p.type(pane(G.id)+' .cxPaneForm textarea','say it');await p.key('Enter');await sl(900);await idle();await sl(300);
 // Reply in the main box, text in the pane.
 await p.eval(`[...document.querySelectorAll(${JSON.stringify(pane(G.id)+' .xMeta button')})].filter(b=>b.textContent==='Reply').at(-1).click()`);await sl(300);
 await p.type(pane(P.id)+' .cxPaneForm textarea','what about this');await p.key('Enter');await sl(900);await idle();let m=await msgs(),u=m.findLast(x=>x[0]==='you');
 ok(/^> Replying to/.test(u[1])&&/what about this$/.test(u[1])&&u[3]?.[0]===P.id&&m.at(-1)[0]===P.id,'a pane message takes the waiting reply along and goes to its own model',m.slice(-3));
 // Taking a model out keeps what was typed for it.
 await p.type(pane(O.id)+' .cxPaneForm textarea','not sent yet');await p.click(pane(O.id)+' .cxPaneX');await sl(500);ok(await val(mainBox)==='not sent yet','text for a model that you take out moves to the message box',await val(mainBox));
 await p.eval(`(()=>{const b=document.querySelector('${mainBox}');b.value='';b.dispatchEvent(new Event('input'))})()`);
 await p.type(pane(G.id)+' .cxPaneForm textarea','keep this');await p.click(pane(G.id)+' .cxPanePick');await sl(700);
 await p.eval("(()=>{const b=[...document.querySelectorAll('[role=option],.cxMenu button,.cxPick button')].find(b=>b.getClientRects().length&&/opus/i.test(b.textContent));b?.click()})()");await sl(700);
 const ids=await p.eval(cur+'.members.map(m=>m.id)');ok(!ids.includes(G.id),'the pane has another model now',ids);ok(await p.eval("[...document.querySelectorAll('.cxPaneForm textarea')].some(x=>x.value==='keep this')"),'and what you typed is still there');
 // A saved draft of another chat follows its model as well.
 const one=await p.eval('tandemTabs.active'),who=(await p.eval(cur+'.members.map(m=>m.id)'))[1];await p.eval('tandemTabs.newChat()');await sl(500);await p.eval(`tandemTabs.open(${JSON.stringify(one)})`);await sl(600);
 ok(await p.eval("[...document.querySelectorAll('.cxPaneForm textarea')].some(x=>x.value==='keep this')"),'it is still there after a visit to another chat');
 await p.eval("(()=>{const x=[...document.querySelectorAll('.cxPaneForm textarea')].find(x=>x.value==='keep this');x.value='';x.dispatchEvent(new Event('input'))})()");await p.click(pane(who)+' .cxPaneX');await sl(500);ok(!await val(mainBox),'text that you cleared does not come back',await val(mainBox));
 // The editor beside a model that changes the same file.
 const f=path.join(t.project,'note.txt');fs.writeFileSync(f,'one\n');await p.eval(`void tandemDesk.edit(${JSON.stringify(f)})`);await p.waitFor("window.monaco&&monaco.editor.getEditors()[0]?.getValue()==='one\\n'",20000);
 fs.writeFileSync(f,'two\n');await p.waitFor("monaco.editor.getEditors()[0].getValue()==='two\\n'",9000);ok(/^Saved/.test(await p.eval("document.querySelector('.edHead small').textContent")),'a file that a model changed is shown as it is now');
 await p.eval("monaco.editor.getEditors()[0].setValue('mine\\n')");fs.writeFileSync(f,'three\n');await sl(4000);ok(/Changed by something else/.test(await p.eval("document.querySelector('.edHead small').textContent"))&&await p.eval("monaco.editor.getEditors()[0].getValue()")==='mine\n','your own changes stay, and it says that the file changed');
 await p.eval("monaco.editor.getEditors()[0].setValue('three\\n')");fs.writeFileSync(f,'four\n');await sl(500);await p.eval("monaco.editor.getEditors()[0].setValue('mine too\\n')");
 fs.writeFileSync(f,'one\n');await p.eval("[...document.querySelectorAll('.edHead button')].find(b=>/Add to the message/.test(b.textContent)).click()");await sl(500);ok(await p.eval("[...document.querySelectorAll('dialog[open]')].some(d=>/not saved yet/.test(d.innerText))"),'adding a file with unsaved changes asks to save first');await p.screenshot('shots/panes.png');
 await p.eval("[...document.querySelectorAll('dialog[open] button')].find(b=>/Save and add/.test(b.textContent)).click()");await sl(900);ok(await p.eval("[...document.querySelectorAll('dialog[open]')].some(d=>/This file changed/.test(d.innerText))")||fs.readFileSync(f,'utf8')==='mine too\n','and saves what you see, or asks when something else changed it');
 ok(!p.errors.length,'no errors on the page',p.errors)}catch(e){ok(false,'stopped',[e.message,await msgs().catch(()=>0),p.errors]);await p.screenshot('shots/panes-fail.png').catch(()=>{})}
await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit();
