// The Stop button and a closed Tandem end PC control at once, also inside one long action. Only asks for the state: nothing is typed or moved. node pcstop.mjs 0
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const from=process.env.TFROM||path.resolve('..'),D=fs.mkdtempSync(path.join(os.tmpdir(),'tandem-pcstop-')),sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x)))};
function helper(stop,parent){const p=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(from,'board','pc-helper.ps1')],{windowsHide:true,env:{...process.env,TANDEM_PC_STOP:stop,TANDEM_PC_PARENT:String(parent)}});let b='';const w=[];p.stdout.on('data',d=>{b+=d;let i;while((i=b.indexOf('\n'))>=0){const l=b.slice(0,i).trim();b=b.slice(i+1);if(l)try{w.shift()?.(JSON.parse(l))}catch{}}});
 const next=()=>Promise.race([new Promise(r=>w.push(r)),sl(25000).then(()=>null)]);return {ready:next(),state(){const r=next();p.stdin.write(JSON.stringify({op:'status'})+'\n');return r},end(){p.kill()}}}
const other=spawn(process.execPath,['-e','setTimeout(()=>{},60000)'],{windowsHide:true}),f=path.join(D,'stop.flag'),a=helper(f,process.pid),b=helper(path.join(D,'none.flag'),other.pid);
const [ra,rb]=await Promise.all([a.ready,b.ready]);ok(ra?.ready&&rb?.ready,'the helper starts',[ra,rb]);
const [s1,s2]=await Promise.all([a.state(),b.state()]);ok(s1?.killed===false&&s2?.killed===false,'it may work before that',[s1,s2]);
fs.writeFileSync(f,'model');await sl(150);fs.rmSync(f);other.kill();await sl(250);
const [e1,e2]=await Promise.all([a.state(),b.state()]);ok(e1?.killed===true,'Stop ends it at once, also when the note is gone again',e1);ok(e2?.killed===true,'and so does Tandem being gone',e2);
a.end();b.end();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
