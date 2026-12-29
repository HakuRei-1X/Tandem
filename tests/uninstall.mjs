// The real installer and uninstaller, with a tiny payload, only inside a throwaway folder. node uninstall.mjs
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync,spawn} from 'node:child_process';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const W=fs.mkdtempSync(path.join(os.tmpdir(),'tandem-uninstall-')),R=path.resolve('..'),F=process.env.WINDIR+'/Microsoft.NET/Framework64/v4.0.30319/csc.exe',w=(f,s)=>{f=path.join(W,f);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);return f},has=f=>fs.existsSync(path.join(W,f)),run=(exe,...a)=>spawnSync(path.join(W,exe),a,{windowsHide:true,timeout:60000}).status;
const refs=['Microsoft.CSharp','System.Windows.Forms','System.Drawing','System.IO.Compression','System.IO.Compression.FileSystem'].map(x=>'/r:'+x+'.dll'),build=(out,...x)=>{const r=spawnSync(F,['/nologo','/target:winexe','/platform:x64',...refs,...x,'/out:'+path.join(W,out),path.join(R,'TandemSetup.cs'),path.join(R,'Notice.cs')],{windowsHide:true,encoding:'utf8'});if(r.status)throw Error(r.stdout.slice(0,600))};
try{
  // A payload like the real one: the program, its uninstaller and one file.
  w('p/board/server.mjs','new');build('p/Uninstall.exe');w('dummy.cs','class A{static void Main(){}}');spawnSync(F,['/nologo','/target:winexe','/out:'+path.join(W,'p/Tandem.exe'),path.join(W,'dummy.cs')],{windowsHide:true});
  const z=spawnSync('powershell',['-NoProfile','-Command',"Add-Type -AssemblyName System.IO.Compression.FileSystem;[IO.Compression.ZipFile]::CreateFromDirectory('"+path.join(W,'p')+"','"+path.join(W,'payload.zip')+"')"],{windowsHide:true});if(z.status)throw Error('zip');
  build('Setup.exe','/resource:'+path.join(W,'payload.zip')+',payload.zip');
  const dir=path.join(W,'app'),A=['--silent','--dir',dir,'--links',path.join(W,'links')],off=async(...x)=>{fs.copyFileSync(path.join(W,'p/Uninstall.exe'),path.join(W,'u.exe'));const c=run('u.exe','--uninstall',...A,...x);await sl(3500);return c};
  ok(run('Setup.exe',...A)===0&&has('app/Tandem.exe')&&has('links/Desktop/Tandem.lnk'),'it installs');
  w('app/board/chats/a.json','chat');w('app/board/server.mjs','old');
  // For a moment another program, such as a virus scanner, holds a file.
  const hold=spawn('powershell',['-NoProfile','-Command',"$f=[IO.File]::Open('"+path.join(dir,'board/server.mjs')+"','Open','Read','None');'held';Start-Sleep 3;$f.Close()"],{windowsHide:true});await new Promise(r=>hold.stdout.once('data',r));
  const u=run('Setup.exe',...A);ok(u===0&&fs.readFileSync(path.join(dir,'board/server.mjs'),'utf8')==='new'&&has('app/board/chats/a.json'),'an update waits for a file that is held for a moment, and keeps the chats',u);
  let c=await off();ok(c===0&&!has('app/Tandem.exe')&&has('app/board/chats/a.json')&&!has('links/Desktop/Tandem.lnk'),'removing keeps the chats',c);
  run('Setup.exe',...A);w('mine/keep.txt','mine');w('mine/deep/keep2.txt','mine');fs.mkdirSync(path.join(dir,'board/skills'),{recursive:true});fs.symlinkSync(path.join(W,'mine'),path.join(dir,'board/skills/linked'),'junction');
  w('app/my game/index.html','mine');w('app/hello.txt','mine');w('app/board.cfg','x');w('app/session.txt','x');
  c=await off('--delete-data');ok(!has('app/Tandem.exe')&&!has('app/board.cfg')&&!has('app/session.txt')&&has('app/my game/index.html')&&has('app/hello.txt'),'and leaves projects that were made inside the folder',fs.readdirSync(dir));ok(c===0&&!has('app/board')&&has('mine/keep.txt')&&has('mine/deep/keep2.txt'),'Remove everything takes the folder link away, never the files behind it',[c,has('app/board'),has('mine/keep.txt'),has('mine/deep/keep2.txt')]);
  // A document saved right inside board or core is not Tandem's.
  if(fs.existsSync(dir))fs.renameSync(dir,path.join(W,'before'));run('Setup.exe',...A);w('app/board/report.docx','mine');w('app/core/photo.png','mine');w('app/board/state.json','{}');c=await off('--delete-data');
  ok(c===0&&has('app/board/report.docx')&&has('app/core/photo.png')&&!has('app/board/state.json')&&!has('app/board/server.mjs')&&!has('app/Tandem.exe'),'Remove everything leaves documents that were saved in the program folders',[c,has('app/board/report.docx'),has('app/core/photo.png'),has('app/board/state.json'),has('app/board/server.mjs')]);
}catch(e){ok(false,'stopped',e.message)}finally{try{fs.rmSync(W,{recursive:true,force:true,maxRetries:5,retryDelay:300})}catch{}}
console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
