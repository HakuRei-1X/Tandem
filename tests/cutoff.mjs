// An answer that reaches its length limit says so: chat only and with tools (real omp, scripted service). node cutoff.mjs <port>
import http from 'node:http';import {start} from './launch.mjs';import {open} from './page.mjs';
const sl=ms=>new Promise(r=>setTimeout(r,ms)),cur='tandemTabs.find(tandemTabs.active)';let good=0,bad=0,broken=0,why='length';const ok=(v,n,x)=>{v?good++:bad++;console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+(JSON.stringify(x)||'').slice(0,700)))};
const llm=http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{if(/models$/.test(q.url)){s.setHeader('content-type','application/json');return s.end('{"data":[{"id":"boss","context_length":60000}]}')}s.setHeader('content-type','text/event-stream');const w=o=>s.write('data: '+JSON.stringify(o)+'\n\n');w({id:'1',choices:[{index:0,delta:{role:'assistant',content:'The three reasons are, first, that'}}]});if(why==='drop'||why==='once'&&!broken++)return setTimeout(()=>s.destroy(),300);w({id:'1',choices:[{index:0,delta:{},finish_reason:why}],usage:{prompt_tokens:90,completion_tokens:9,total_tokens:99}});s.end('data: [DONE]\n\n')})}).listen(0,'127.0.0.1');await new Promise(r=>llm.once('listening',r));
const t=await start({port:+process.argv[2]||52800,tools:{omp:process.env.LOCALAPPDATA+'/omp/omp.exe'}}),c=await t.post('/connect',{action:'saveCustom',name:'Fake',base:'http://127.0.0.1:'+llm.address().port+'/v1',key:'k'}),p=await open(t,{width:1200,height:800});
try{
  await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN&&tandemConnect.models.length');await sl(900);
  for(const mode of ['off','edit'])for(const w of ['length','stop','drop']){why=w;
    await p.eval("(()=>{tandemTabs.newChat();const t="+cur+";tandemTabs.setMembers(t,[{id:'cloud|"+c.id+":boss',kind:'model',provider:'cloud',model:'"+c.id+":boss',label:'Boss'}]);t.cwd="+JSON.stringify(t.project)+";t.tools='"+mode+"';tandemTabs.persist(t);tandemTabs.paint()})()");await sl(300);
    await p.click('.cxComposer textarea');await p.type('','why is the sky blue');await p.key('Enter');await sl(500);await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',40000);await sl(200);
    const m=await p.eval(cur+'.msgs.at(-1)');if(w==='drop'){ok(/connection to the model broke|Connection lost/.test(m.error),(mode==='off'?'chat only':'with tools')+': a broken connection is said',[m.text,m.error]);console.log('  '+m.error);continue}
    ok(/first, that/.test(m.text)&&!m.error&&/length limit/.test(m.text)===(w==='length'),(mode==='off'?'chat only':'with tools')+': '+(w==='length'?'a cut answer says so':'a complete answer stays as it is'),[m.text,m.error]);
  }
  {why='once';broken=0;await p.click('.cxComposer textarea');await p.type('','and once more');await p.key('Enter');await sl(500);await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',40000);await sl(200);const m=await p.eval(cur+'.msgs.at(-1)');ok(broken>1&&!m.error&&/first, that/.test(m.text),'with tools: a break that omp gets over is no error',[broken,m.text,m.error])}
  {const e=p.errors.filter(x=>!/Failed to load resource/.test(x));ok(!e.length,'no errors on the page',e)};
}catch(e){ok(false,'stopped',e.message)}
await p.close();await t.stop();llm.close();console.log(good+' passed, '+bad+' failed');process.exit(bad?1:0);
