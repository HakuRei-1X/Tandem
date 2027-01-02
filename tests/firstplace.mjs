// A fresh install works in Documents, never between Tandem's own files. node firstplace.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))};
const t=await start({port:+process.argv[2]}),f=path.join(t.root,'board.cfg'),all=fs.readFileSync(f,'utf8');fs.writeFileSync(f,all.split('\n').filter(l=>!/_cwd=/.test(l)).join('\n'));
const p=await open(t),cur='tandemTabs.find(tandemTabs.active)',low=s=>String(s||'').replace(/\//g,'\\').toLowerCase(),R=low(t.root);
try{await p.waitFor('window.tandemTabs&&TOKEN');await sl(1500);
  const home=await p.eval('tandemTabs.kit.home()');ok(/[\\/]Tandem files$/.test(home)&&fs.existsSync(home),'there is a shared folder in Documents',home);
  await p.eval('tandemTabs.newChat()');const own=s=>s.startsWith(home+'\\')&&/[\\/]Chat-[a-z0-9]+$/.test(s);ok(own(await p.eval(cur+'.cwd')),'the first chat works in its own folder there',await p.eval(cur+'.cwd'));
  await p.eval(cur+'.cwd='+JSON.stringify(t.root)+';tandemTabs.persist('+cur+')');const id=await p.eval('tandemTabs.active');await p.eval(cur+".msgs.push({id:'q',who:'you',text:'hi',time:Date.now()});tandemTabs.persist("+cur+");tandemTabs.newChat()");
  ok(own(await p.eval(cur+'.cwd'))&&low(await p.eval('tandemTabs.find('+JSON.stringify(id)+').cwd'))===R,'an older chat in the program folder keeps its place, the next one leaves it',[await p.eval(cur+'.cwd')]);
  // The last model is taken out of a chat with messages.
  await p.eval('tandemTabs.newChat()');const gone=await p.eval('tandemTabs.active');await p.eval('(()=>{const t='+cur+";tandemTabs.setMembers(t,[{id:'claude|x',kind:'model',provider:'claude',model:'x',label:'X'}]);t.msgs.push({id:'m1',who:'you',text:'keep me',time:Date.now()});tandemTabs.setMembers(t,[]);tandemTabs.persist(t);tandemTabs.paint()})()");await sl(1500);
  ok(low(await p.eval('S.agents.codex.cwd'))===low(home)&&low(await p.eval('S.agents.claude.cwd'))===low(home),'also for the agents',await p.eval('[S.agents.codex.cwd,S.agents.claude.cwd]'));
  // A virus scanner reads the saved chat for a moment.
  {const chats=path.join(t.root,'board/chats');const c={id:'theld1',type:'model',name:'x',member:{id:'claude|x',kind:'model',provider:'claude',model:'x',label:'X'},msgs:[{id:'q',who:'you',text:'first',time:1}],created:1,updated:2};await t.post('/chat-log',{action:'save',chat:c});const file=path.join(chats,c.id+'.json'),h=spawn('powershell',['-NoProfile','-Command',"$f=[IO.File]::Open('"+file+"','Open','Read','Read');'held';Start-Sleep -Milliseconds 250;$f.Close()"],{windowsHide:true});await new Promise(r=>h.stdout.once('data',r));
    c.msgs[0].text='second';const r=await t.post('/chat-log',{action:'save',chat:c});ok(r.ok&&/second/.test(fs.readFileSync(file,'utf8')),'a chat is saved while another program reads it for a moment',r)}
  fs.writeFileSync(f,all.replace(/^codex_cwd=.*$/m,'codex_cwd='+t.root));await p.eval('location.reload()');await sl(2500);await p.waitFor('window.tandemTabs&&TOKEN&&S.root');ok(await p.eval('S.appFolder')==='','a folder chosen in board.cfg counts',await p.eval('S.appFolder'));
  await sl(1200);ok(await p.eval('tandemTabs.find('+JSON.stringify(gone)+')?.msgs.some(m=>m.text==="keep me")'),'a chat without a model is still there after a restart');await p.eval('tandemTabs.open?.('+JSON.stringify(gone)+')');await sl(400);
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message)}await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
