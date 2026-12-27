// The bug hunter never clicks on the browser's own error page and never follows links to other programs. node huntsafe.mjs
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
let good=0,bad=0;const ok=(v,n,x)=>{v?good++:bad++;console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const {createHunt}=await import(pathToFileURL(path.join(process.env.TFROM||path.dirname(import.meta.dirname),'board/hunt.mjs'))),{spawn}=await import('node:child_process');
const browser=()=>['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
// "tandemtest:" belongs to no program, so even a mistake here opens nothing.
const html='<!DOCTYPE html><meta name="viewport" content="width=device-width"><title>T</title><h1>Hi</h1><a href="/two.html">Next page</a> <a href="tandemtest:x">Other program</a> <a href="mailto:a@example.com">Mail</a> <button onclick="this.textContent=1">Fine</button> <button onclick="setTimeout(()=>{for(;;);},1)">Hang</button>';
const srv=http.createServer((q,s)=>{if(q.url==='/gone'){return s.destroy()}s.setHeader('content-type','text/html');s.end(q.url==='/two.html'?'<h1>Two</h1><a href="/gone">Broken link</a>':html)}).listen(0,'127.0.0.1');await new Promise(r=>srv.once('listening',r));
const h=createHunt({spawn,browser}),known=/^(Starting|Open the page|Type |Change the window to|Turn the internet off|(Follow|Click) "(Next page|Fine|1|Hang)")/;
async function hunt(p){const {id}=h.start('http://127.0.0.1:'+srv.address().port+p,{seconds:80}),said=new Set();let x;do{x=h.look(id);said.add(x.say);await sl(40)}while(x.state==='run');return {x,said:[...said]}}
const a=await hunt('/');ok(a.x.state==='done'&&a.x.full,'it finishes everything, also without internet',[a.x.state,a.x.error,a.said]);
ok(a.said.includes('Follow "Next page"')&&a.said.includes('Click "Hang"')&&a.said.includes('Turn the internet off'),'it tried the link, the freeze and no internet',a.said);
ok(a.said.every(s=>known.test(s)),'it clicked only what belongs to the page',a.said.filter(s=>!known.test(s)));
const b=await hunt('/two.html');ok(b.said.every(s=>/^(Starting|Open the page|Change the window to|Turn the internet off|Follow "Broken link")/.test(s))&&b.x.state==='done','a link to a dead page: nothing on the error page is clicked',b.said);
srv.close();srv.closeAllConnections();await sl(900);console.log(good+' passed, '+bad+' failed');process.exit(bad?1:0);
