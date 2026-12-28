// The bug finder deletes nothing on a real server, memory loses no notes, dates are local, an old plugin list still works. node careful11.mjs 0
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';import {pathToFileURL} from 'node:url';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const B=path.join(process.env.TFROM||path.resolve('..'),'board'),load=f=>import(pathToFileURL(path.join(B,f)).href),D=fs.mkdtempSync(path.join(os.tmpdir(),'tandem-c11-'));
async function hunting(){
 const {createHunt}=await load('hunt.mjs'),browser=()=>['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
 const page='<!DOCTYPE html><meta name="viewport" content="width=device-width"><title>T</title><h1>Notes</h1><button onclick="fetch(\'/api/note/1\',{method:\'DELETE\'}).then(()=>this.textContent=\'gone\')">Trash</button> <button onclick="fetch(\'/api/add\',{method:\'POST\',body:\'x\'})">Add</button> <a href="/note/delete?id=1">Bin</a> <button onclick="fetch(\'/api/list\')">List</button><input id="i" placeholder="Name" oninput="o.textContent=this.value"><p id="o" style="white-space:nowrap"></p>';
 let hits=[];const srv=http.createServer((q,s)=>{hits.push(q.method+' '+q.url);s.setHeader('content-type','text/html');s.end(q.url==='/'?page:'ok')}).listen(0,'127.0.0.1');await new Promise(r=>srv.once('listening',r));const url='http://127.0.0.1:'+srv.address().port+'/',h=createHunt({spawn,browser});
 const q=await h.proof(url),quick=hits;hits=[];ok(q.ok&&quick.includes('GET /api/list')&&!quick.some(x=>/^(DELETE|POST)|delete/.test(x)),'the short look by itself changes nothing on the server',{q:{...q,desk:0,phone:0},quick});
 const {id}=h.start(url,{seconds:70});let x;do{await sl(150);x=h.look(id)}while(x.state==='run');
 ok(hits.includes('POST /api/add')&&!hits.some(x=>/^DELETE|delete/.test(x)),'the whole hunt tries the forms and still deletes nothing',[...new Set(hits)]);
 ok(!x.bugs.some(b=>/fetch|DELETE/i.test(JSON.stringify(b))&&b.kind!=='layout'),'what was held back is not called a bug',x.bugs.map(b=>[b.kind,b.title]));
 ok(x.bugs.some(b=>/wider than the screen/.test(JSON.stringify(b))),'text that pushes the page wide is found while typing',x.bugs.map(b=>[b.kind,b.title]));srv.close();srv.closeAllConnections();
}
async function memory(){
 const {createLearned}=await load('learn.mjs'),f=path.join(D,'l.json'),P=path.join(D,'proj');fs.mkdirSync(path.join(P,'My Assets'),{recursive:true});fs.mkdirSync(path.join(P,'bücher'));fs.writeFileSync(path.join(P,'My Assets','logo.png'),'x');fs.writeFileSync(path.join(P,'bücher','liste.txt'),'x');
 const m=createLearned(f),learn=(add,remove=[])=>m.handle({action:'learn',cwd:P,reply:JSON.stringify({add,remove})}),texts=(cwd=P)=>m.handle({action:'list',cwd}).items.map(x=>x.text);
 learn([{text:'Always use dark blue backgrounds',about:'user'}]);learn([{text:'Always use dark blue backgrounds here',about:'project'}]);ok(texts(D).includes('Always use dark blue backgrounds'),'a note of one project never removes one that counts everywhere',texts());
 const id=m.handle({action:'list',cwd:P}).items.find(x=>x.project).id;learn([{text:'x'.repeat(5)+' word'.repeat(60),about:'project'}],[id]);ok(texts().includes('Always use dark blue backgrounds here'),'a correction that is too long does not cost the old note',texts());
 learn([{text:'The background is green now',about:'project'}],[id]);ok(!texts().includes('Always use dark blue backgrounds here')&&texts().includes('The background is green now'),'a good correction still replaces it',texts());
 learn([{text:'The logo is My Assets/logo.png',about:'project'},{text:'The books are in bücher/liste.txt',about:'project'},{text:'Old stuff sits in weg/alt.txt',about:'project'}]);const t=m.note(P,4000);ok(t.includes('My Assets/logo.png')&&t.includes('bücher/liste.txt')&&!t.includes('weg/alt.txt'),'names with spaces and accents are found, missing files still drop out',t);
}
async function rest(){
 const r=fs.readFileSync(path.join(B,'recall.mjs'),'utf8');ok(!/toISOString\(\)\.slice/.test(r)&&/getDate\(\)/.test(r),'recalled chats show the day of this PC');
 const p=fs.readFileSync(path.join(B,'plugins.mjs'),'utf8');ok(!/fails=\[\];offers\.clear/.test(p)&&/found\)offers\.set/.test(p),'a failed refresh keeps the plugins that are shown');
}
await Promise.all([hunting,memory,rest].map(f=>f().catch(e=>ok(false,f.name+' stopped',e.stack))));await sl(900);console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
