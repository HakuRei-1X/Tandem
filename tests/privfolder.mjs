// The privacy check goes by the project folder, not by the folder a model stepped into. node privfolder.mjs
import {spawnSync} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x).slice(0,400)))};
const B=process.env.TFROM?path.join(process.env.TFROM,'board'):path.resolve('../board'),H=os.homedir(),P=path.join(H,'Documents','tandem-privacy-check'),O=path.join(H,'Downloads');
const ask=(tool_name,tool_input,cwd,root=P)=>spawnSync(process.execPath,[path.join(B,'private-hook.mjs')],{input:JSON.stringify({tool_name,tool_input,cwd}),encoding:'utf8',windowsHide:true,env:{...process.env,CLAUDE_PROJECT_DIR:root}}).stdout.includes('deny');
ok(!ask('Read',{file_path:path.join(P,'style','a.jpg')},P),'a picture of the project opens');
ok(!ask('Read',{file_path:path.join(P,'style','a.jpg')},O),'and still opens after the model stepped into another folder');
ok(!ask('Bash',{command:'node film/capture.mjs "'+P.replace(/\\/g,'/')+'/film/a.png"'},O),'a command on it runs too');
ok(ask('Read',{file_path:path.join(O,'a.jpg')},P),'a picture outside the project stays closed');
ok(ask('Read',{file_path:path.join(O,'a.jpg')},O),'and stepping into its folder does not open it');
ok(ask('Read',{file_path:'a.jpg'},O),'also with a short name');
ok(ask('Read',{file_path:path.join(H,'Pictures','a.jpg')},path.join(H,'Pictures')),'Pictures stay closed');
ok(ask('Bash',{command:'cat "'+O.replace(/\\/g,'/')+'/bank.pdf"'},O),'a command cannot open a document there either');
ok(!ask('Bash',{command:'cd "'+P.replace(/\\/g,'/')+'" && ls music videos'},P)&&!ask('Bash',{command:'node make.mjs '+P.replace(/\\/g,'/')+'/music/song.wav'},P),'folders of the project called music or videos are its own');
ok(ask('Bash',{command:'ls Pictures'},H)&&ask('Bash',{command:'cd ~ && ls Music'},P)&&ask('Bash',{command:'ls '+P.replace(/\\/g,'/')+'/../../Pictures'},P),'your own Pictures and Music stay closed, however they are written');
console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
