// Signed out or offline: the chat says it in plain words and shows that it tries again. node plain.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1300,height:850}),cur='tandemTabs.find(tandemTabs.active)',X=await import(pathToFileURL(path.join(t.root,'board','extras.mjs')).href);
const type=async s=>{await p.click('.cxComposer textarea');await p.type('',s);await p.key('Enter');await sl(500)},idle=()=>p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',30000),ill=k=>fs.writeFileSync(path.join(t.state,'sick.json'),JSON.stringify({'claude-opus-5-6':k})),seen=()=>p.eval("document.querySelector('.cxCol,.cxScroll,#pane-chat,body').innerText");
try{
  // What the real programs said on 2026-12-28.
  const r401='unexpected status 401 Unauthorized: Missing bearer or basic authentication in header, url: https://api.openai.com/v1/responses, cf-ray: a7-MNL';
  ok(/Codex is not signed in.*Sign in/.test(X.plainError('codex',r401))&&/Claude is not signed in/.test(X.plainError('claude','Not logged in · Please run /login'))&&/Codex could not be reached/.test(X.plainError('codex','workspace routing discovery failed')),'real messages become plain words');
  ok(X.plainError('claude','You have hit your weekly limit')==='You have hit your weekly limit'&&X.plainError('codex','The file login.js has an invalid token on line 3')==='The file login.js has an invalid token on line 3','other messages stay as they are');
  ok(X.trying('codex',{type:'error',message:'Reconnecting... 1/5 ('+r401+')'}).out&&/not working\. Trying again \(2 of 5\)/.test(X.trying('codex',{type:'error',message:'Reconnecting... 2/5 (workspace routing discovery failed)'}).note)&&/Claude is busy.*4 of 10/.test(X.trying('claude',{type:'system',subtype:'api_retry',attempt:4,max_retries:10,error_status:529}).note)&&!X.trying('codex',{type:'error',message:'Something else'}),'signed out stops at once, a lost connection shows each try');
  await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(900);
  await p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,[{id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'}]);t.cwd=${JSON.stringify(t.project)};tandemTabs.persist(t);tandemTabs.paint()})()`);
  ill('out');await type('hello');await idle();const a=await p.eval(cur+'.msgs.at(-1).error');ok(/^Claude is not signed in/.test(a)&&(await seen()).includes('Claude is not signed in'),'signed out is said in the chat',a);
  ill('gone');await type('hello again');await p.waitFor("document.querySelector('.cxNote')?.innerText.includes('3 of 10')",8000).then(()=>ok(true,'the chat shows that it tries again'),()=>ok(false,'the chat shows that it tries again'));await idle();const b=await p.eval(cur+'.msgs.at(-1).error');ok(/^Claude could not be reached\. Check your internet/.test(b),'no connection is said in the chat',b);
  ill('');await type('hello once more');await idle();ok(await p.eval('!'+cur+'.msgs.at(-1).error&&!!'+cur+'.msgs.at(-1).text'),'and the next message works');
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message)}await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
