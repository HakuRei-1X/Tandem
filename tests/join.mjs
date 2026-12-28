// Somebody idle starts at once while another works, and Reply says which message you mean. node join.mjs <port> [more|all|files]
import {start} from './launch.mjs';import {open} from './page.mjs';
const sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,1500)))};
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1500,height:900}),cur='tandemTabs.find(tandemTabs.active)';
const A={id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'},P={id:'claude|claude-sonnet-5-6',kind:'model',provider:'claude',model:'claude-sonnet-5-6',label:'Sonnet'},G={id:'codex|gpt-listed',kind:'model',provider:'codex',model:'gpt-listed',label:'GPT Listed'};
const chat=()=>p.eval(`(()=>{tandemTabs.newChat();const t=${cur};tandemTabs.setMembers(t,${JSON.stringify([A,P,G])});t.cwd=${JSON.stringify(t.project)};tandemTabs.persist(t);tandemTabs.paint()})()`);
const say=async x=>{await p.click('.cxComposer textarea');await p.type('',x);await p.key('Enter')},msgs=()=>p.eval(cur+".msgs.map(m=>[m.who,m.text,!!m.streaming,m.error||'',m.to||0])"),idle=()=>p.waitFor("document.querySelector('.cxStop').hidden",40000),q=()=>p.eval(`(${cur}.queue||[]).map(x=>[x.text,x.to])`);
const reply=(who,sel)=>p.eval(`(()=>{const m=${cur}.msgs.findLast(m=>m.who===${JSON.stringify(who)}&&m.text),e=[...document.querySelectorAll('.cxCol .cxMsg')].find(e=>e.msg===m);[...e.querySelectorAll('.xMeta button')].find(b=>b.textContent==='Reply').click()})()`);
const box=()=>p.eval("document.querySelector('.cxComposer').innerText");
async function more(){let m;
 await say('@GPT SLOW work');await sl(900);await p.click('.cxComposer textarea');await p.type('','@Sonnet wait for it');await p.key('Enter',{ctrl:true});await sl(500);
 ok((await q()).length===1&&!(await msgs()).some(x=>x[0]===P.id),'Ctrl+Enter still waits until the work is done',[await q(),await msgs()]);
 await idle();await p.waitFor(`!(${cur}.queue||[]).length`,20000);await sl(900);await idle();
 await say('@GPT SLOW again');await sl(900);await p.click('.cxComposer textarea');await p.type('','@GPT @Sonnet NAMEZED both');await p.key('Enter',{ctrl:true});await sl(400);const h1=(await msgs()).length;
 await p.eval("document.querySelector('.cxQueue [data-q=now]').click()");await sl(1500);await idle();await p.waitFor(`!(${cur}.queue||[]).length`,20000);await sl(900);await idle();m=(await msgs()).slice(h1);ok(m.filter(x=>x[0]===P.id&&x[1]).length===1&&m.filter(x=>x[0]===G.id&&x[1]).length===1,'Send now reaches the busy one and the idle one, once each',m);
 await say('@Claude hello');await sl(700);await idle();const had=(await msgs()).length;
 await say('@Sonnet NAMEGPT hello');await sl(50);await sl(900);await idle();m=(await msgs()).slice(had);ok(m.some(x=>x[0]===G.id&&x[1]),'a model that names another gets an answer',m);
 const h2=(await msgs()).length;await say('@GPT SLOW base');await sl(700);await say('@Sonnet SLOW NAMECLAUDE please');await sl(1000);await idle();await sl(300);m=(await msgs()).slice(h2);ok(m.some(x=>x[0]===A.id&&x[1]),'also when it joined later and finished last',m);
 await reply(P.id);await sl(200);await p.click('.cxComposer textarea');await p.type('','half a dra');await sl(300);await p.eval('location.reload()');await sl(1500);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(900);
 ok(/Reply to Sonnet/.test(await box())&&await p.eval("document.querySelector('.cxComposer textarea').value")==='half a dra','a restart keeps the quote with the draft',await box());
 await p.eval("document.querySelector('.cxQuote .cxClipX').click();const b=document.querySelector('.cxComposer textarea');b.value='';b.dispatchEvent(new Event('input'))");
 const id=await p.eval('tandemTabs.active');await reply(P.id);await sl(200);await say('/new');await sl(700);ok(await p.eval('tandemTabs.active')!==id,'a slash command still works in a reply');await p.eval(`tandemTabs.active=${JSON.stringify(id)};tandemTabs.paint()`);await sl(400);
 ok(await p.eval(`(()=>{const d=document.createElement('div');d.innerHTML=md(['Intro','>','> Said','','End'].join(String.fromCharCode(10)));return d.querySelectorAll('blockquote').length===1&&d.querySelector('p').textContent==='Intro'&&!d.textContent.includes('>')})()`),'an empty quote line is drawn right');
}
async function files(){
 // Windows hands over the path a moment later. Two chats ask, each gets its own file, and Enter waits for it.
 await p.send('Page.addScriptToEvaluateOnNewDocument',{source:"window.chrome=window.chrome||{};window.asked=0;window.hear=[];window.chrome.webview={postMessage(){},postMessageWithAdditionalObjects(){window.asked++},addEventListener(n,f){if(n==='message')window.hear.push(f)},removeEventListener(){}}"});
 await p.eval('location.reload()');await sl(1500);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(700);
 const drop=n=>p.eval(`(()=>{const d=new DataTransfer();d.items.add(new File(['x'],'${n}',{type:'text/plain'}));document.querySelector('.cxMain').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:d}))})()`),answer=n=>p.eval(`window.hear.forEach(f=>f({data:{type:'draftFiles',key:'shared',paths:['C:/x/${n}']}}))`),chips=()=>p.eval("[...document.querySelectorAll('.cxFileChip')].map(e=>e.innerText.trim()).join()"),one=await p.eval('tandemTabs.active');
 await drop('a.txt');await sl(200);const had=(await msgs()).length;await say('@Sonnet read this');await sl(400);ok(await p.eval('asked')===1&&(await msgs()).length===had,'Enter waits for a file that is still coming',[await p.eval('asked'),await msgs()]);
 await chat();await sl(300);const two=await p.eval('tandemTabs.active');await drop('b.txt');await sl(200);await answer('a.txt');await sl(200);const c2=await chips();await answer('b.txt');await sl(300);ok(two!==one&&!/a\.txt/.test(c2)&&/b\.txt/.test(await chips())&&!/a\.txt/.test(await chips()),'each chat gets its own file',[c2,await chips()]);
 await p.eval(`tandemTabs.active=${JSON.stringify(one)};tandemTabs.paint()`);await sl(400);
}
async function everyone(){let m,at;const from=async()=>{at=(await msgs()).length},now=async()=>(await msgs()).slice(at),said=(l,w)=>l.filter(x=>x[0]===w&&x[1]&&!x[3]).length,settle=async()=>{await sl(700);await idle();await p.waitFor(`!(${cur}.queue||[]).length`,20000);await sl(600);await idle();await sl(300)},queueIt=async x=>{await p.click('.cxComposer textarea');await p.type('',x);await p.key('Enter',{ctrl:true});await sl(400)};
 await from();await say('@GPT SLOW base');await sl(900);await say('and what about blue');await sl(1800);m=await now();ok([P,A].every(w=>m.some(x=>x[0]===w.id))&&m.some(x=>x[0]===G.id&&x[2]),'a message without a name reaches everybody who is selected, idle ones at once',[m,await q()]);
 await settle();m=await now();ok(said(m,P.id)===1&&said(m,A.id)===1&&said(m,G.id)===2,'each answers it once',m);
 await from();await say('@Sonnet SLOW base');await sl(900);await say('add green');await sl(700);m=await now();ok(m.filter(x=>x[0]==='you'&&x[1]==='add green').length<=1,'it shows as one message',m);await settle();m=await now();ok(said(m,A.id)===1&&said(m,G.id)===1&&m.some(x=>x[0]===P.id&&/add green/.test(x[1])),'and nobody misses it',m);
 await from();await say('@GPT SLOW base');await sl(800);await queueIt('for all three');await p.eval(`(()=>{const t=${cur};t.off=['${P.id}','${A.id}'];tandemTabs.persist(t);tandemTabs.paint()})()`);await settle();m=await now();ok(said(m,P.id)===1&&said(m,A.id)===1&&said(m,G.id)===2,'a waiting message keeps its audience when you select others',m);
 await from();await say('@GPT SLOW base');await sl(800);await queueIt('only for these');await p.eval(`(()=>{const t=${cur};t.held=true;delete t.queue[0].to;t.queue[0].sel=['gone'];tandemTabs.persist(t);tandemTabs.paint()})()`);await idle();await sl(300);ok(/Resume|Send|Choose/i.test(await p.eval("document.querySelector('.cxQueue').innerText")),'the waiting message stays in view',await p.eval("document.querySelector('.cxQueue').innerHTML"));await p.eval("[...document.querySelectorAll('.cxQueue [data-q]')].find(b=>/^(hold|now)$/.test(b.dataset.q))?.click()");await sl(700);m=await now();ok((await q()).length===1&&!m.some(x=>x[1]==='only for these'),'when everybody it was for has left, it asks instead of going to others',[await q(),m]);await p.eval(`(()=>{const t=${cur};t.queue=[];t.held=false;tandemTabs.persist(t);tandemTabs.paint()})()`);await sl(200);
 await p.eval(`(()=>{const t=${cur};t.off=['${A.id}'];tandemTabs.persist(t);tandemTabs.paint()})()`);await from();await p.eval(`tandemTabs.kit.send(${cur},'look at this\\n\\nAttached local files (paths only):\\n"C:/Work/@Claude/notes.txt"')`);await settle();m=await now();ok(said(m,A.id)===0&&said(m,P.id)===1&&said(m,G.id)===1,'a name in a file path calls nobody',m);
 await p.eval(`(()=>{const t=${cur};t.off=[];t.mode='turns';tandemTabs.persist(t);tandemTabs.paint()})()`);await from();await say('SLOW one after another');await sl(900);await p.eval(`(()=>{const t=${cur};tandemTabs.setMembers(t,t.members.filter(m=>m.id!=='${G.id}'));tandemTabs.persist(t);tandemTabs.paint()})()`);await sl(12500);await idle();m=await now();ok(said(m,G.id)===0&&said(m,P.id)===1,'who left the chat does not start later',m);
}
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(800);
 await chat();await sl(400);
 if(process.argv[3]==='files')await files();else if(process.argv[3]==='more')await more();else if(process.argv[3]==='all')await everyone();else{
 await say('@GPT SLOW first thing');await sl(1000);
 ok((await msgs()).some(m=>m[0]===G.id&&m[2]),'one works',await msgs());
 await say('@Sonnet hello there');await p.waitFor(`${cur}.msgs.some(m=>m.who==='${P.id}'&&m.text&&!m.streaming)`,4500);let m=await msgs();
 ok(m.some(x=>x[0]===G.id&&x[2])&&!(await q()).length,'an idle one answers while the other still works',[m,await q()]);
 await say('@GPT another thing');await sl(400);ok((await q()).length===1,'a busy one still gets it afterwards',await q());
 await idle();await p.waitFor(`!(${cur}.queue||[]).length`,20000);await sl(1000);await idle();m=await msgs();
 ok(m.filter(x=>x[0]===G.id&&x[1]&&!x[3]).length===2&&m.filter(x=>x[0]===P.id).length===1&&m.every(x=>!x[2]&&!x[3]),'everybody answered exactly once',m);
 await say('@GPT SLOW again');await sl(800);await say('@Sonnet SLOW too');await sl(800);await say('@GPT wait for me');await sl(400);
 m=await msgs();ok(m.filter(x=>x[2]).length===2&&(await q()).length===1,'two run, the third message waits for the one it names',[m,await q()]);
 await p.eval('location.reload()');await sl(1500);await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(500);await idle();await p.waitFor(`!(${cur}.queue||[]).length`,20000);await sl(1200);await idle();m=await msgs();
 ok(m.filter(x=>x[0]===P.id&&x[1]&&!x[3]).length===2&&m.filter(x=>x[0]===G.id&&x[1]&&!x[3]).length===4&&m.every(x=>!x[2]),'a reload in the middle loses and repeats nothing',m);
 await say('@GPT SLOW stop me');await sl(800);await say('@Sonnet SLOW stop me too');await sl(800);await p.click('.cxStop');await idle();await sl(600);m=await msgs();ok(m.every(x=>!x[2]),'Stop ends both',m);
 await reply(P.id);await sl(300);ok(/Reply to Sonnet/.test(await p.eval("document.querySelector('.cxComposer').innerText")),'Reply shows what it is about');await p.screenshot('shots/reply.png');
 await say('what do you mean by this');await sl(800);await idle();m=await msgs();const u=m.findLast(x=>x[0]==='you');
 ok(/^> Replying to Sonnet/.test(u[1])&&/what do you mean by this$/.test(u[1])&&u[4]?.[0]===P.id&&m.at(-1)[0]===P.id,'the message has the quote and goes to who wrote it',m.slice(-3));
 ok(await p.eval("!!document.querySelector('.cxCol .cxMsg.you blockquote')"),'the quote is drawn as a quote');await p.screenshot('shots/replied.png');
 await reply(P.id);await sl(200);await say('@GPT do you agree');await sl(800);await idle();m=await msgs();ok(m.at(-1)[0]===G.id,'naming somebody else sends the quote there',m.slice(-3));
 await reply(P.id);await sl(200);await p.eval("document.querySelector('.cxQuote .cxClipX').click()");await sl(200);ok(await p.eval("!document.querySelector('.cxQuote')&&!document.querySelector('.cxAudience')"),'the cross takes it away again');
 await p.eval(`(()=>{const t=${cur};t.mode='team';t.team={planner:'${A.id}',builders:['${P.id}','${G.id}'],auditor:'${A.id}',fixes:1,approve:true};tandemTabs.persist(t);tandemTabs.paint()})()`);await sl(300);const had=(await msgs()).length;
 await say('@GPT SLOW are you there?');await sl(1000);await say('@Sonnet are you there?');await p.waitFor(`${cur}.msgs.slice(${had}).some(m=>m.who==='${P.id}'&&m.text&&!m.streaming)`,4000);m=await msgs();ok(m.slice(had).some(x=>x[0]===G.id&&x[2])&&!(await q()).length,'also in a chat that is set to Team',m.slice(had));await idle();await sl(500);
 }
 ok(!p.errors.length,'no errors on the page',p.errors)}catch(e){ok(false,'stopped',[e.message,await msgs().catch(()=>0),p.errors]);await p.screenshot('shots/join-fail.png').catch(()=>{})}
await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit();
