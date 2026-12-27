// A power cut or a full disk can leave any saved file empty, cut off or full of zeros. Tandem must still open, and must not lose what is fine.
import {start} from './launch.mjs';import fs from 'node:fs';import path from 'node:path';
let n=0,bad=0;const ok=(v,name,more)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+name+(v||more===undefined?'':' '+JSON.stringify(more).slice(0,900)))};
const base=+process.argv[2]||48821,FILES=['state','history','history-meta','activity','allow-rules','allowed-commands','profiles','connections','connectors','tools','opencode-keys','discord','devices','learned','claude-usage','codex-usage','nda','kept','changes','team','teams'].map(x=>x+'.json').concat('chats/broken.json','chats/index.json','local-chats/broken.json');
const SHAPES={empty:'',zeros:'\0'.repeat(400),'cut off':'{"codex":{"model":"x","que','nothing':'null','a list':'[]','a list of nothing':'[null,5,"x"]',words:'"hello"',number:'5','wrong inside':JSON.stringify({codex:null,claude:5,commands:null,parents:null,names:null,notes:null,items:null,jobs:5,files:null,v:1,gpt:{models:5}}),'odd entries':JSON.stringify({codex:[null,5],claude:[{}],commands:[null],items:[null],notes:[null],files:[null],'*':null,deepseek:null,custom1:{custom:true}})};
const ASK=[['/connect',{action:'list'}],['/harness',{action:'status'}],['/harness',{action:'allowed'}],['/allowrules',{}],['/connectors',{action:'list'}],['/learn',{action:'list'}],['/profiles',{action:'list'}],['/setup',{action:'status',only:'git'}],['/activity',{}],['/history',{}],['/chats',{action:'list'}],['/plugins',{action:'list'}]];
async function one([name,text],i){
  let t;try{t=await start({port:base+i*8,damage:Object.fromEntries(FILES.map(f=>[f,text]))})}catch(e){return ok(false,name+': opens',e.message)}
  const wrong=[];try{
    for(const [r,b] of ASK){const x=await t.raw(r,b).catch(e=>{throw Error(r+': '+(e.cause?.code||e.message))});const s=await x.text();if(x.status>=500)wrong.push(r+' '+x.status+' '+s.slice(0,160))}
    const s=await t.snapshot();if(!s?.agents)wrong.push('no first picture');
    await new Promise(r=>setTimeout(r,1500));const alive=await fetch(t.base+'/ping').then(r=>r.ok,()=>false);if(!alive)wrong.push('stopped');
    const log=fs.readFileSync(path.join(t.run,'server.log'),'utf8');const e=log.split('\n').filter(l=>/TypeError|ReferenceError|Uncaught|at file:/.test(l)).slice(0,6);if(e.length)wrong.push(...e);
  }catch(e){wrong.push(e.message)}finally{await t.stop()}
  ok(!wrong.length,name+': opens and answers',wrong);
}
const list=Object.entries(SHAPES).filter(([k])=>!process.argv[3]||k===process.argv[3]);let i=0;await Promise.all([1,2].map(async()=>{while(i<list.length){const k=i++;await one(list[k],k)}}));
console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
