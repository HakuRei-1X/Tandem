// Bugs found on 29 December. node found30.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {pathToFileURL} from 'node:url';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,600)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1200,height:800});
try{await p.waitFor('window.tandemTabs&&tandemTabs.active&&window.tandemDraw',30000);
  // Drawings.
  const pie=await p.eval("tandemDraw.diagram('pie\\n\"Done\" : 10')"),d=/A90 90 0 1 1 ([\d.]+ [\d.]+)Z/.exec(String(pie?.outerHTML||pie)),from=/L([\d.]+ [\d.]+)A/.exec(String(pie?.outerHTML||pie));ok(d&&from&&d[1]!==from[1],'one slice of 100% can be seen',String(pie).slice(0,300));
  const m=String(await p.eval("(x=>x?.outerHTML||x)(tandemDraw.math('\\\\text{a b}+\\\\text{ab}'))"));ok(m.includes('<mtext>a b</mtext>')&&m.includes('<mtext>ab</mtext>'),'each text in a formula keeps its own spaces',m.slice(0,400));
  // Local models.
  process.env.TANDEM_MODELS_DIR=path.join(t.run,'m2');fs.mkdirSync(process.env.TANDEM_MODELS_DIR,{recursive:true});const L=await import(pathToFileURL(path.join(t.root,'board/local-chat.mjs')).href),g=path.join(t.run,'big.gguf');fs.writeFileSync(g,'');fs.truncateSync(g,2e8);
  L.localModels({action:'add',kind:'endpoint',id:'Mine',base:'http://127.0.0.1:1240/v1',model:'x'});const a=L.localModels({action:'add',id:'A',path:g});const list=()=>JSON.parse(fs.readFileSync(path.join(process.env.TANDEM_MODELS_DIR,'custom-models.json'),'utf8'));
  ok(a.model&&list().find(x=>x.id==='A').port===1241,'a new model never gets the port of a connected server',[a,list()]);
  const other=http.createServer((q,r)=>r.end('{}'));await new Promise(r=>other.listen(1241,'127.0.0.1',r).on('error',r));
  L.localModels({action:'remove',id:'A'});L.localModels({action:'add',id:'B',path:g});ok(list().find(x=>x.id==='B').port===1242,'the port of a removed model is not given away while it is being stopped',list());await sl(3500);
  ok(await fetch('http://127.0.0.1:1241/').then(r=>r.ok).catch(()=>false),'a program that is not a model of Tandem is left alone');other.close();
  const file=path.join(process.env.TANDEM_MODELS_DIR,'custom-models.json');fs.mkdirSync(file+'.tmp');let e='';try{L.localModels({action:'add',id:'C',path:g})}catch(x){e=x.code}ok(e&&!L.localModels({action:'list'}).models.some(x=>x.id==='C'),'a model that could not be saved is not shown as added',e);
  let e2='';try{L.localModels({action:'remove',id:'B'})}catch(x){e2=x.code}ok(e2&&L.localModels({action:'list'}).models.some(x=>x.id==='B'),'a removal that could not be saved is taken back',e2);
  ok(!p.errors.length,'no page errors',p.errors);
}catch(e){ok(false,'ran to the end',e.stack)}await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
