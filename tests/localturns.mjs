// Many turns in a row with a local model: the page must not run out of connections, and a long chat must still be accepted.
// A model server with ONE place, like a small llama.cpp: the next request waits until the one before is finished or cut.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {start} from './launch.mjs';import {open} from './page.mjs';const sl=ms=>new Promise(r=>setTimeout(r,ms)),cur='tandemTabs.find(tandemTabs.active)';
let passed=0,failed=0;const ok=(c,m,x)=>{c?passed++:failed++;console.log((c?"PASS ":"FAIL ")+m+(c?"":" "+JSON.stringify(x)))};let held=null,line=[],log=[],n=0;const next=()=>{held=null;const f=line.shift();if(f)f()};
const srv=http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d);q.on('end',async()=>{
  if(q.method==='GET'){s.writeHead(200,{'content-type':'application/json'});return s.end(JSON.stringify(/models/.test(q.url)?{data:[{id:'test-local'}]}:{status:'ok',default_generation_settings:{n_ctx:8192}}))}
  const j=JSON.parse(b||'{}'),id=++n;let over=false;const free=w=>{if(over)return;over=true;log.push(id+':'+w);if(held===id)next();else line=line.filter(f=>f.id!==id)};
  s.on('close',()=>free(s.writableFinished?'end':'cut'));
  const go=async()=>{held=id;const last=JSON.stringify(j.messages?.at(-1)?.content??'');const tag=/SAY\((\w+)\)/.exec([...(j.messages||[])].reverse().map(m=>JSON.stringify(m.content)).find(x=>/SAY\(/.test(x))||'')?.[1]||'x';
    s.writeHead(200,{'content-type':'text/event-stream'});const say=o=>s.write('data: '+JSON.stringify({id:'c'+id,object:'chat.completion.chunk',model:'test-local',choices:[{index:0,delta:o,finish_reason:null}]})+'\n\n');
    if(/THINK/.test(tag))for(let i=0;i<200&&!over;i++){say({reasoning_content:'hmm this is a long thought '.repeat(8)});await sl(5)}
    const slow=/SLOW/.test(tag)?60:3;for(let i=0;i<slow&&!over;i++){say({content:i?' w'+i:'R-'+tag});await sl(50)}if(over)return;
    s.write('data: '+JSON.stringify({id:'c'+id,object:'chat.completion.chunk',model:'test-local',choices:[{index:0,delta:{},finish_reason:'stop'}],usage:{prompt_tokens:20,completion_tokens:5,total_tokens:25}})+'\n\n');s.write('data: [DONE]\n\n');
    s.end()};go.id=id;if(held===null)go();else line.push(go)})});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const at='http://127.0.0.1:'+srv.address().port;
const t=await start({port:+(process.argv[2]||47990)});
const models=(await import('node:child_process')).spawnSync('cmd',['/c','dir','/s','/b',path.join(t.root,'..','custom-models.json')],{encoding:'utf8'}).stdout.trim().split(/\r?\n/)[0];
fs.writeFileSync(models,JSON.stringify([{id:'Test-Local',endpoint:true,origin:at,upstream:'test-local',agent:true}]));
const p=await open(t,{width:1200,height:800});
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await p.eval("localStorage.lcBase="+JSON.stringify(at+'/v1'));await p.reload();await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sl(1500);
 for(const [name,tools,say] of [['plain','off',i=>'SAY(P'+i+')'],['thinking','off',i=>'SAY(THINK'+i+')'],['stop then ask','off',i=>i%2?'SAY(SLOW'+i+')':'SAY(Q'+i+')'],['with tools (omp)','edit',i=>'SAY(T'+i+')']]){
  await p.eval('(()=>{tandemTabs.newChat();const t='+cur+";tandemTabs.setMembers(t,[{id:'local|test-local',kind:'model',provider:'local',model:'Test-Local',label:'TL',tools:'"+tools+"'}]);t.cwd="+JSON.stringify(t.project)+";t.tools='"+tools+"';tandemTabs.persist(t);tandemTabs.paint()})()");await sl(200);const r=[];log=[];
  for(let i=1;i<=(name==="plain"?24:10);i++){const a=Date.now(),x=say(i);await p.eval('tandemTabs.kit.send('+cur+",'"+x+"')");if(/SLOW/.test(x)){await sl(700);await p.eval("tandemTabs.kit.runs.get(tandemTabs.active)?.stop(true)");await sl(150)}
    let ok=true;try{await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)&&'+cur+".msgs.at(-1).who!=='you'",11000)}catch{ok=false}const m=await p.eval('(m=>[m.error,(m.text||"").slice(0,40)])('+cur+'.msgs.at(-1))');const tag=/\((\w+)/.exec(x)[1];
    r.push(ok&&(/SLOW/.test(x)?m[0]==='Stopped':!m[0]&&m[1].includes('R-'+tag))?'ok'+((Date.now()-a)/1000).toFixed(1):'BAD'+JSON.stringify(m)+' held='+held+' line='+line.length);if(!ok){await p.eval("tandemTabs.kit.runs.get(tandemTabs.active)?.stop(true)");await sl(500);break}}
  ok(r.length===(name==="plain"?24:10)&&r.every(x=>x.startsWith("ok")),name+": every turn is answered",r)}
}catch(e){ok(false,'localturns',e.message)}await p.close();await t.stop();srv.close();console.log(passed+" passed, "+failed+" failed");process.exit(failed?1:0);
