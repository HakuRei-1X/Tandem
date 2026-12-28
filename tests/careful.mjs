// Small things that lost work or stopped Tandem: huge edits, two windows, picture-only messages, backups, counts, one browser at a time. node careful.mjs
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';
let good=0,bad=0;const ok=(v,n,x)=>{v?good++:bad++;console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+(JSON.stringify(x)||'').slice(0,400)))};
const from=f=>import(pathToFileURL(path.join(process.env.TFROM||path.dirname(import.meta.dirname),'board',f))),dir=fs.mkdtempSync(path.join(os.tmpdir(),'tandem-careful-'));
const {lineDiff}=await from('extras.mjs');let d;try{d=lineDiff(Array.from({length:200000},(_,i)=>'a'+i).join('\n'),Array.from({length:200000},(_,i)=>'b'+i).join('\n'))}catch(e){d=e.message}
ok(d?.add===200000&&d.del===200000&&d.diff.length<=20000,'an edit of 200,000 lines is shown, not a crash',d?.add??d);
const {createChatLog}=await from('chat-log.mjs'),log=createChatLog(path.join(dir,'chats')),now=Date.now(),chat=(id,updated,...msgs)=>({id,type:'model',name:'C',member:{id:'claude|x',kind:'model',provider:'claude',model:'x',label:'X'},created:1,updated,msgs:msgs.map((m,i)=>({id:'m'+i,time:i+1,who:'you',label:'You',...m}))}),texts=id=>log.list().find(c=>c.id===id)?.msgs.map(m=>m.text).join();
log.handle({action:'save',chat:chat('chat1',now,{text:'one'},{text:'two'})});const r=log.handle({action:'save',chat:chat('chat1',now-5000,{text:'one'})});
ok(r.ok&&texts('chat1')==='one,two','a window that is behind does not remove newer messages',[r,texts('chat1')]);
log.handle({action:'save',chat:chat('chat1',now,{text:'one'},{text:'two!'})});ok(texts('chat1')==='one,two!','the same time still saves (a reply that is being written)',texts('chat1'));
log.handle({action:'save',chat:chat('chat2',now+9e8,{text:'future'})});log.handle({action:'save',chat:chat('chat2',now,{text:'after'})});ok(texts('chat2')==='after','a changed clock does not block saving',texts('chat2'));
const pic='data:image/jpeg;base64,'+'A'.repeat(400);log.handle({action:'save',chat:chat('chat3',now,{text:'',shots:[{thumb:pic}]})});ok(log.list().find(c=>c.id==='chat3')?.msgs[0]?.shots?.length===1,'a message with only a picture is kept',log.list().find(c=>c.id==='chat3')?.msgs);
const {createUsageHistory}=await from('usage-history.mjs'),root=path.join(dir,'sessions');fs.mkdirSync(root);const L=o=>JSON.stringify(o)+'\n',at=i=>new Date(now-9e6+i*1000).toISOString();
fs.writeFileSync(path.join(root,'empty.jsonl'),L({timestamp:at(0),type:'session_meta',payload:{id:'aaaa',cwd:'C:/x'}}));
fs.writeFileSync(path.join(root,'long.jsonl'),L({timestamp:at(0),type:'session_meta',payload:{id:'bbbb',cwd:'C:/x'}})+Array.from({length:3000},(_,i)=>L({timestamp:at(i),type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{total_tokens:(i+1)*10},last_token_usage:{total_tokens:10}}}})).join(''));
const u=createUsageHistory('codex',path.join(dir,'u.json'),[root]);await u.sync();const rows=u.merge([{agent:'codex',chat:'aaaa',time:now,tokens:100}]),sum=c=>rows.filter(x=>x.chat===c).reduce((n,x)=>n+x.tokens,0);
ok(sum('aaaa')===100&&sum('bbbb')===30000,'known counts stay, and a long history is counted in full',[sum('aaaa'),sum('bbbb')]);
fs.appendFileSync(path.join(root,'long.jsonl'),L({timestamp:at(4000),type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{total_tokens:30050},last_token_usage:{total_tokens:50}}}}));const u2=createUsageHistory('codex',path.join(dir,'u.json'),[root]);await u2.sync();ok(u2.merge([]).reduce((n,x)=>n+x.tokens,0)===30050,'and goes on after a restart',u2.merge([]).reduce((n,x)=>n+x.tokens,0));
const {createHunt}=await from('hunt.mjs');let open=0,most=0;const h=createHunt({browser:()=>'x',spawn:exe=>{if(exe==='x'){most=Math.max(most,++open);setTimeout(()=>open--,1200)}return {pid:0,on(){}}}});
// No real browser: each try fails after a while, and the next waits for it.
const real=setTimeout;const t0=Date.now();globalThis.setTimeout=(f,ms,...a)=>real(f,ms>=100?ms/10:ms,...a);await Promise.allSettled([1,2,3].map(()=>h.proof('http://127.0.0.1:9/')));globalThis.setTimeout=real;ok(most===1,'three models that finish together open one hidden browser at a time',[most,Date.now()-t0]);
fs.rmSync(dir,{recursive:true,force:true});console.log(good+' passed, '+bad+' failed');process.exit(bad?1:0);
