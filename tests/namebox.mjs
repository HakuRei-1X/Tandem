// Set up Tandem changes your name only when you mean it.
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x)))};
const t=await start({port:+process.argv[2]}),p=await open(t,{}),sl=ms=>new Promise(r=>setTimeout(r,ms)),E=x=>p.eval(x);
const saved=()=>JSON.parse(fs.readFileSync(path.join(t.root,'board/state.json'),'utf8')).displayName;
const box="document.querySelector('.wlName')",shut="!"+box+".closest('dialog').open",put=v=>E("(()=>{const b="+box+";b.focus();b.value="+JSON.stringify(v)+"})()"),show=async(first=false)=>{await E("showWelcome("+first+")");await sl(250)};
try{await p.waitFor("window.showWelcome&&window.tandemTabs?.active&&TOKEN");await sl(500);await E("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");
 await show();await put('Rei');await p.key('Enter');await p.waitFor(shut);ok(saved()==='Rei','Enter in the name box saves it',saved());
 await show();ok(await E("document.activeElement!=="+box),'opening it does not put the cursor in the name');
 await p.send('Input.insertText',{text:'Neon'});ok(await E(box+".value")==='Rei','stray typing does not reach the name',await E(box+".value"));
 if(await E(shut))await show();await put('Neon');await p.key('Escape');await p.waitFor(shut);await sl(300);ok(saved()==='Rei'&&await E('preferredName')==='Rei','Escape leaves the name as it was',saved());
 await show();ok(await E(box+".value")==='Rei','and the old name is shown next time');await put('Ann');await E("document.querySelector('.wlGo').click()");await p.waitFor(shut);ok(saved()==='Ann','the button saves it',saved());
 await show(true);ok(await E("document.activeElement==="+box),'on the first start the cursor is in the empty name box');await p.key('Escape');await p.waitFor(shut);ok(true,'Escape still closes the first start');
}catch(e){ok(false,'stopped',e.stack)}
ok(!p.errors.length,'no errors',p.errors);await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit();
