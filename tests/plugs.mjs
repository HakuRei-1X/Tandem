// Plugins and connectors reach somebody who can use them: the planner knows who has what, Use picks a model that has it, ElevenLabs only needs a key.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {start} from './launch.mjs';import {open} from './page.mjs';
let good=0,bad=0;const ok=(x,w,i)=>{x?good++:bad++;console.log((x?'PASS ':'FAIL ')+w+(x?'':' '+JSON.stringify(i)?.slice(0,900)))},sl=ms=>new Promise(r=>setTimeout(r,ms)),cur="tandemTabs.find(tandemTabs.active)",part=process.argv[3]||'all';
const hits=[],api=http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{const k=q.headers['xi-api-key'];hits.push({url:q.url,k,b});const j=(c,o)=>{s.writeHead(c,{'content-type':'application/json'});s.end(JSON.stringify(o))};
  if(k!=='good-key-1'&&k!=='speech-only')return j(401,{detail:{status:'invalid_api_key',message:'Invalid API key'}});if(k==='speech-only'&&q.method==='GET')return j(401,{detail:{status:'missing_permissions',message:'The API key is missing a permission'}});
  if(q.url.startsWith('/v2/voices'))return j(200,{voices:[{name:'George - Warm Storyteller',voice_id:'JBFqnCBsd6RMkjVDRZzb',labels:{gender:'male',accent:'british'}},{name:'Georgina',voice_id:'aaaaaaaaaaaaaaaaaaaa'}]});if(q.url==='/v1/user/subscription')return j(200,{character_count:400,character_limit:10000});
  s.writeHead(200,{'content-type':'audio/mpeg'});s.end(Buffer.alloc(5000,1))})});await new Promise(r=>api.listen(0,'127.0.0.1',r));process.env.TANDEM_ELEVEN_URL='http://127.0.0.1:'+api.address().port;
const t=await start({port:+process.argv[2]}),P=t.project;
const plug=(a,n,title,d)=>{const f=path.join(t.home,'.'+a,'plugins','cache','shop',n,'1.0.0','.'+a+'-plugin');fs.mkdirSync(f,{recursive:true});fs.writeFileSync(path.join(f,'plugin.json'),JSON.stringify({name:n,version:'1.0.0',description:d,interface:{displayName:title,shortDescription:d}}))};
plug('codex','audiogen','Sound','Generate sound');plug('codex','old-one','Old One','Switched off');plug('codex','computer-use','Computer Use','Drives the screen');plug('claude','house-style','House Style','Our writing style');
fs.writeFileSync(path.join(t.home,'.codex','config.toml'),'model = "gpt-test-a"\n\n[plugins."audiogen@shop"]\nenabled = true\n\n[plugins."old-one@shop"]\nenabled = false\n');
const p=await open(t),C=(action,x={})=>t.post('/connectors',{action,...x}),save=(k,x={})=>C('save',{name:'elevenlabs',where:'tandem:elevenlabs',keys:{ELEVENLABS_API_KEY:k},...x});
try{await p.waitFor("window.tandemTabs&&tandemTabs.active&&TOKEN&&window.tandemWork");await sl(900);
 if(part!=='team'){
  let r=await save('bad-key');ok(/Invalid API key/.test(r.error)&&!(await C('list')).list.length,'a wrong key is refused and not saved',r);r=await save('speech-only');ok(r.ok,'a key that may only make speech is fine',r);await C('remove',{name:'elevenlabs'});
  ok(!hits.some(h=>h.url.includes('text-to-speech')||h.url.includes('generation')),'trying a key spends nothing');
  await p.eval('tandemWork.connectors()');await sl(400);await p.click('.plDlg .btn','Connect');await sl(200);await p.screenshot('shots/eleven-key.png');ok(await p.eval("document.querySelector('.plDlg input').type")==='password','the key is typed hidden');
  await p.type('.plDlg input','good-key-1');await p.click('.plDlg .btn','Try it');await p.waitFor("/5 tools/.test(document.querySelector('.plDlg').textContent)",15000);await sl(300);await p.screenshot('shots/eleven-on.png');ok(!await p.eval("[...document.querySelectorAll('.plDlg .btn')].some(b=>b.textContent==='Connect')"),'ElevenLabs is connected with only a key');await p.eval("document.querySelector('.plDlg').close()");
  const f=fs.readFileSync(path.join(t.root,'board','connectors.json'),'utf8');ok(!f.includes('good-key-1')&&!f.includes('eleven.mjs'),'the key is not readable, and no path is saved that an update could break',f);
  const {createMcp}=await import('../board/mcp.mjs'),{spawn}=await import('node:child_process'),m=createMcp({file:path.join(t.run,'c.json'),dpapi:(a,v)=>v,spawn,kill:q=>q.kill(),env:()=>process.env,tmp:path.join(t.run,'tmpc')});r=await m.handle({action:'save',name:'elevenlabs',where:'tandem:elevenlabs',keys:{ELEVENLABS_API_KEY:'good-key-1'}});ok(r.ok,'the helper starts by itself',r);
  const {saveMedia}=await import('../board/save-media.mjs'),wav=Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVE','latin1'),Buffer.alloc(3000)]),U='https://sdmnt.oaiusercontent.com/f?sig=1',sv=(url,file,body=wav)=>saveMedia(P,{url,file},{get:async()=>new Response(body)}).catch(e=>'NO '+e.message);
  ok(/^Saved audio\/b\.wav/.test(await sv(U,'audio/b.wav'))&&fs.statSync(path.join(P,'audio','b.wav')).size===wav.length,'what a Codex plugin made is saved in the project');
  const no=await Promise.all([sv(U,'audio/b.wav'),sv('https://evil.com/f','c.wav'),sv('https://oaiusercontent.com.evil.com/f','c.wav'),sv('http://a.oaiusercontent.com/f','c.wav'),sv(U,'../c.wav'),sv(U,'C:/Windows/c.wav'),sv(U,'.git/c.wav'),sv(U,'c.exe'),sv(U,'c.wav','<html>no</html>')]);ok(no.every(x=>x.startsWith('NO'))&&!fs.existsSync(path.join(P,'c.wav')),'but nothing else: no other site, folder, kind of file, and never over a file',no);
  const use=(n,a)=>m.use('elevenlabs',n,a,P),at=path.join(P,'voice','one.mp3');r=await use('voices',{});ok(/George/.test(r.text),'voices are listed',r);
  r=await use('speak',{text:'The cave was quiet.',voice:'George',file:at});const h=hits.at(-1);ok(/saved/.test(r.text)&&fs.statSync(at).size===5000&&h.url.startsWith('/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb')&&JSON.parse(h.b).text==='The cave was quiet.','George speaks into a file, found by name',[r,h]);
  const direct=m.claude(P);
  try{
    const cfg=JSON.parse(fs.readFileSync(direct.file,'utf8')).mcpServers.elevenlabs;
    ok(cfg.args[1]===P,'direct Claude launches are pinned to this project');
  }finally{direct.done()}
  const linked=path.join(P,'linked');
  fs.symlinkSync(t.home,linked,'junction');
  try{
    ok(/^NO/.test(await sv(U,'linked/test.wav')),'linked folders are refused');
    const before=hits.length;
    const result=await use('sound_effect',{text:'rain',file:path.join(linked,'rain.mp3')});
    ok(/without links/.test(result.text)&&before===hits.length,'linked audio paths are refused before requesting audio');
  }finally{fs.unlinkSync(linked)}
  const before=hits.length;
  const outside=await use('speak',{text:'x',voice:'George',project:path.dirname(P),file:path.resolve(P,'../outside.mp3')});
  ok(/inside the project/.test(outside.text)&&before===hits.length,'the project comes from the chat and is checked before spending credits');
  ok(/^NO/.test(await sv(U,'wrong.mp3')),'a WAV cannot be passed off as an MP3');
  const n=hits.length;ok(/there already/.test((await use('speak',{text:'x',voice:'George',file:at})).text)&&/\.mp3/.test((await use('speak',{text:'x',voice:'George',file:path.join(P,'a.exe')})).text)&&/full path/.test((await use('speak',{text:'x',voice:'George',file:'\\\\host\\a\\b.mp3'})).text)&&hits.length===n,'it never replaces a file unasked, writes only .mp3, and spends nothing when it refuses');
  const partial=path.join(P,'b.mp3.part');fs.writeFileSync(partial,'existing');
  r=await use('sound_effect',{text:'bubbles',seconds:99,file:path.join(P,'b.mp3')});ok(/saved/.test(r.text)&&JSON.parse(hits.at(-1).b).duration_seconds===30,'sound effects',r);r=await use('music',{text:'slow drone',seconds:20,file:path.join(P,'m.mp3')});ok(/saved/.test(r.text)&&JSON.parse(hits.at(-1).b).music_length_ms===20000,'music',r);ok(fs.readFileSync(partial,'utf8')==='existing','an existing partial download stays intact');ok(/9600 of 10000/.test((await use('credits',{})).text),'credits left');m.stop();
 }
 if(part!=='key'){
  ok((await save('good-key-1')).ok,'connected');const O="{id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'}",G="{id:'codex|gpt-test-a',kind:'model',provider:'codex',model:'gpt-test-a',label:'GPT Test'}",A="{id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'}";
  const chat=(list,mode)=>p.eval("(()=>{tandemTabs.newChat();const t="+cur+",l=["+list+"];if(l.length)tandemTabs.setMembers(t,l);t.cwd="+JSON.stringify(P)+";"+(mode?"t.mode='team';t.tools='edit';t.team={planner:l[0].id,builders:l.slice(1).map(m=>m.id),auditor:l[0].id,fixes:0,approve:false};":'')+"tandemTabs.persist(t);tandemTabs.paint()})()"),box=()=>p.eval('tandemTabs.box.value'),clear=()=>p.eval("tandemTabs.box.value='';tandemTabs.box.dispatchEvent(new Event('input'))");
  const say=async x=>{await p.click('.cxComposer textarea');await p.type('',x);await sl(150);await p.key('Enter');await sl(250)};
  const use=async title=>{await p.click('#viewTabs [data-view=plugins]');await p.waitFor("document.querySelector('.pgList .pgUse')",15000);await p.eval("[...document.querySelectorAll('.pgRow')].find(r=>r.querySelector('b').textContent==="+JSON.stringify(title)+").querySelector('.pgUse').click()");await sl(400)};
  await chat(O+','+G,true);await use('Sound');ok(await box()==='@GPT Test Use the audiogen plugin. ','Use goes to the model that has it',await box());await clear();
  await use('House Style');let d=await p.eval("[...document.querySelectorAll('dialog[open]')].map(d=>d.innerText).join()");ok(/Nobody in this chat can use House Style/.test(d)&&/Add Claude/.test(d),'and says plainly when nobody has it',d);await p.screenshot('shots/plug-none.png');await p.key('Escape');await sl(200);ok(!await box(),'nothing is typed when you say no');
  await use('Old One');ok(!await box(),'a plugin that is switched off is not used');await clear();
  await say('ALLPASS SLOW make it');await p.waitFor("!tandemTabs.kit.runs.has(tandemTabs.active)",60000);const pl=t.calls().filter(c=>/\[Team planning/.test(c.prompt||'')).at(-1).prompt;
  ok(/GPT Test has the plugins: Sound \(Generate sound\)\. Nobody else/.test(pl)&&/elevenlabs \(voices, speak, sound_effect/.test(pl),'the orchestrator knows who has which plugins and connectors',pl.slice(0,2500));ok(!/Old One|House Style|Computer Use/.test(pl),'and only those the workers really have');ok(!/good-key/.test(JSON.stringify(t.calls())),'no model is shown the key');
  await chat(G);await use('Sound');ok(await box()==='Use the audiogen plugin. ','no @ when there is only one model',await box());await clear();
  await chat(O);await use('Sound');await p.eval("[...document.querySelectorAll('dialog[open] button')].find(b=>b.textContent==='Add Codex').click()");await sl(500);ok(await box()==='@Codex Use the audiogen plugin. '&&await p.eval("tandemTabs.kit.members("+cur+").length")===2,'one click adds the model that has it',await box());await clear();
  await chat(A+','+O);await use('House Style');ok(await box()==='@Claude Use the house-style plugin. ','Claude Code uses its own plugins',await box());await clear();
 }
 ok(!p.errors.length,'no page errors',p.errors);
}catch(e){bad++;console.log('FAIL stopped',e.message);await p.screenshot('shots/plugs-fail.png').catch(()=>{})}
await p.close();await t.stop();api.close();console.log(good+' passed, '+bad+' failed');process.exit()
