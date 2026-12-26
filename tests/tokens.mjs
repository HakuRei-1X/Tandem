// Connected AIs count on the profile: each new reply once, older ones from the saved chats.
import {start} from './launch.mjs';import {open} from './page.mjs';import http from 'node:http';
const sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x).slice(0,900)))};
const llm=http.createServer((q,s)=>{q.resume();q.on('end',()=>{if(/models$/.test(q.url)){s.setHeader('content-type','application/json');return s.end('{"data":[{"id":"boss","context_length":60000}]}')}s.setHeader('content-type','text/event-stream');s.write('data: '+JSON.stringify({id:'1',choices:[{index:0,delta:{role:'assistant',content:'Hello there.'}}]})+'\n\n');s.write('data: '+JSON.stringify({id:'1',choices:[{index:0,delta:{},finish_reason:'stop'}],usage:{prompt_tokens:900,completion_tokens:9,total_tokens:909}})+'\n\n');s.end('data: [DONE]\n\n')})}).listen(0,'127.0.0.1');await new Promise(r=>llm.once('listening',r));
const t=await start({port:+process.argv[2],tools:{omp:process.env.LOCALAPPDATA+'/omp/omp.exe'}}),c=await t.post('/connect',{action:'saveCustom',name:'Fake',base:'http://127.0.0.1:'+llm.address().port+'/v1',key:'k'});
const day=86400000,old=(id,x)=>({id,time:Date.now()-3*day,who:'cloud|deepseek:chat',label:'Chat',provider:'cloud',model:'deepseek:chat',prompt:'hi',text:'yes',...x});
await t.post('/chat-log',{action:'save',chat:{id:'oldchat1',type:'model',name:'Old',member:{id:'cloud|deepseek:chat',kind:'model',provider:'cloud',model:'deepseek:chat',label:'Chat'},created:Date.now()-3*day,updated:Date.now()-3*day,msgs:[old('m1',{use:{in:4000,out:50}}),old('m2',{ctx:{used:700,size:9000}}),old('m3',{time:Date.now()-200*day,use:{in:5,out:5}}),{...old('m4'),who:'claude|x',provider:'claude',model:'claude-sonnet-5-6',use:{in:9,out:9}}]}}).then(r=>ok(!r.error,'an older chat is saved',r));
const cloud=async()=>((await t.post('/activity',{action:'read'})).rows||[]).filter(r=>r.agent==='cloud');
const p=await open(t,{width:1500,height:950});
try{
  const a=await cloud();ok(a.length===2&&a.find(r=>r.msg==='m1')?.tokens===4050&&a.find(r=>r.msg==='m2')?.tokens===700,'older replies of connected AIs are found',a);
  ok(a.find(r=>r.msg==='m1')?.estimated===false&&a.find(r=>r.msg==='m2')?.estimated===true,'only guesses are marked as guesses',a);
  await p.waitFor("window.tandemTabs?.active&&TOKEN&&tandemConnect.models.length");await sl(600);
  const say=async(cwd,temp)=>{await p.eval("(()=>{tandemTabs.newChat();const t=tandemTabs.find(tandemTabs.active);tandemTabs.setMembers(t,[{id:'cloud|"+c.id+":boss',kind:'model',provider:'cloud',model:'"+c.id+":boss',label:'Boss'}]);t.cwd="+JSON.stringify(cwd)+";"+(temp?'t.temp=true;':'')+"tandemTabs.persist(t);tandemTabs.paint()})()");await sl(300);await p.click('.cxComposer textarea');await p.type('','hello');await p.key('Enter');await sl(500);await p.waitFor("document.querySelector('.cxStop').hidden",25000);await sl(500)};
  await say('');let b=(await cloud()).filter(r=>r.msg&&!/^m\d$/.test(r.msg));ok(b.length===1&&b[0].tokens===909&&!b[0].estimated&&b[0].model.endsWith(':boss'),'a new chat reply is counted once, with its real number',b);
  await say(t.project);b=(await cloud()).filter(r=>!/^m\d$/.test(r.msg));ok(b.length===2&&b[1].tokens>=909&&b[1].project,'so is one that works in a folder',b);
  await say('',true);ok((await cloud()).filter(r=>!/^m\d$/.test(r.msg)).length===2,'a temporary chat is not');
  await p.eval("showProfile('stats')");await p.waitFor("document.querySelectorAll('.pfModelCard').length>=2");await sl(400);
  const page=await p.eval("(()=>({split:document.querySelector('.pfSplitKey').innerText,cards:[...document.querySelectorAll('.pfModelCard .usageLine')].map(x=>x.innerText.replace(/\\s+/g,' ')),marks:document.querySelectorAll('.pfModelCard .aiMark').length,colors:[...document.querySelectorAll('.pfSplit i')].map(x=>getComputedStyle(x).backgroundColor)}))()");
  ok(/DeepSeek/.test(page.split)&&/Fake/.test(page.split)&&page.cards.some(x=>/DeepSeek 2 prompts · ≈ 4,750 tokens/.test(x))&&page.cards.some(x=>/Fake 2 prompts/.test(x)),'the profile shows each connection by name',page);
  ok(page.marks>0&&page.colors.every(x=>x!=='rgba(0, 0, 0, 0)'),'with its mark and color',page);
  await p.eval("document.querySelector('.pfSplit').scrollIntoView({block:'center'})");if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/tokens.png');
  ok(!p.errors.length,'no page errors',p.errors);
}catch(e){ok(false,'stopped',e.message)}
await p.close();await t.stop();llm.close();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
