// omp versions: new ones are only told, never installed by themselves, and the one you have always still works. node ompver.mjs <port> rules|trial
import {createOmp,trial,newerOmp} from '../board/omp.mjs';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {createHash} from 'node:crypto';import {spawn,spawnSync} from 'node:child_process';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x)?.slice(0,700)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const top=fs.mkdtempSync(path.join(os.tmpdir(),'tandem-ompver-')),part=process.argv[3]||'rules',REAL=(process.env.LOCALAPPDATA||'')+'/omp/omp.exe';
const guard=path.resolve(import.meta.dirname,'../board/harness-guard.mjs'),env=()=>({...process.env}),kill=p=>spawnSync('taskkill',['/PID',String(p.pid),'/T','/F'],{windowsHide:true});
try{
if(part==='trial'){
  await trial(REAL,{guard,env,spawn,kill,tmp:top}).then(()=>ok(true,'the omp on this PC passes the trial'),e=>ok(false,'the omp on this PC passes the trial',e.message));
  // A version where Tandem's question no longer works must never get through.
  const open=path.join(top,'open-guard.mjs');fs.writeFileSync(open,fs.readFileSync(guard,'utf8').replace("do r=await say('/gate'","do r={allow:true}||await say('/gate'"));
  ok(fs.readFileSync(open,'utf8').includes('r={allow:true}'),'the broken gate is in place');
  await trial(REAL,{guard:open,env,spawn,kill,tmp:top}).then(()=>ok(false,'one that no longer asks is refused'),e=>ok(/did not ask/.test(e.message),'one that no longer asks is refused',e.message));
  await trial(process.execPath,{guard,env,spawn,kill,tmp:top,ms:20000}).then(()=>ok(false,'a program that is not omp is refused'),e=>ok(!!e.message,'a program that is not omp is refused'));
  await sl(500);ok(!fs.readdirSync(top).some(f=>/trial/.test(f)),'nothing of the trial stays behind',fs.readdirSync(top));
}else{
  const dir=path.join(top,'v'),ownFile=path.join(top,'own','omp.exe');fs.mkdirSync(path.dirname(ownFile));fs.writeFileSync(ownFile,'omp 19.1.0');const mark=()=>fs.readFileSync(ownFile,'utf8')+fs.statSync(ownFile).mtimeMs,was=mark();
  let chosen='',clock=1e12,calls=[],told=[],tested=0,fail='',wrong='',slow=0,offline=false,limited=false,newest='19.8.2';
  const body=v=>Buffer.from('omp '+v+' '.repeat(200000)),W='https://github.com/can1357/oh-my-pi/releases',rel=(v,o={})=>({tag_name:'v'+v,published_at:'2026-12-24T00:00:00Z',assets:[{name:'omp-windows-x64.exe',size:body(v).length,digest:'sha256:'+createHash('sha256').update(body(v)).digest('hex'),browser_download_url:W+'/download/v'+v+'/omp-windows-x64.exe',...o.asset}],...o});
  const get=async(u,o)=>{calls.push(u);if(offline)throw TypeError('fetch failed');if(u===W+'/latest')return new Response(null,{status:302,headers:{location:W+'/tag/v'+newest}});if(u.includes('api.github.com'))return limited?new Response('{}',{status:403}):Response.json([rel(newest),rel('19.8.1'),rel('19.7.0'),rel('19.9.0',{prerelease:true}),rel('19.6.0',{asset:{digest:''}}),rel('19.5.0',{asset:{browser_download_url:'https://evil.example/omp.exe'}})]);
    const v=/v([\d.]+)\/omp/.exec(u)[1],b=body(wrong||v);return new Response(new ReadableStream({async start(c){for(let i=0;i<b.length;i+=50000){if(slow)await sl(slow);if(o.signal?.aborted)return c.error(Error('aborted'));c.enqueue(b.subarray(i,i+50000))}c.close()}}))};
  const make=()=>createOmp({dir,choice:f=>{if(f===undefined)return fs.existsSync(chosen)?chosen:'';chosen=f},own:()=>fs.existsSync(ownFile)?ownFile:'',exec:async f=>({out:fs.readFileSync(f,'utf8').slice(0,20)}),test:async()=>{tested++;if(fail)throw Error(fail)},get,arch:'x64',news:v=>told.push(v),now:()=>clock});
  let o=make();const add=async v=>{await o.use(v);await o.ends();return o.state()},cur=async()=>(await o.overview()).version;
  ok(newerOmp('19.10.0','19.9.9')&&!newerOmp('19.1.0','19.1.0')&&!newerOmp('','1.0.0'),'versions are compared as numbers');
  await o.auto();await o.auto();ok(told.join()==='19.8.2'&&calls.length===1&&!chosen&&!fs.existsSync(path.join(dir,'19.8.2')),'a new version is only told, once, and nothing is installed',[told,calls]);
  clock+=864e5+1;await o.auto();ok(told.length===1&&calls.length===2,'it looks again a day later, without saying it twice');newest='19.8.3';clock+=864e5+1;await o.auto();ok(told.at(-1)==='19.8.3'&&told.length===2,'and says the next one');ok(o.newer('19.1.0')==='19.8.3'&&!o.newer('19.8.3'),'Set up Tandem can show it');
  let l=await o.overview();ok(l.list.map(x=>x.version).join()==='19.8.3,19.8.1,19.7.0,19.1.0'&&l.list.at(-1).current&&l.list.at(-1).kind==='own','no test versions, none without a published check, none from another address',l.list);
  wrong='19.0.0';let r=await add('19.8.3');ok(/does not match|larger/.test(r.error)&&/still use the omp you had/.test(r.error)&&await cur()==='19.1.0'&&!tested,'a changed download is thrown away before it runs',r);wrong='';
  fail='It ran a command after a no.';r=await add('19.8.3');ok(/did not pass the trial/.test(r.error)&&await cur()==='19.1.0'&&tested===1,'one that fails the trial is not used',r);ok(!fs.readdirSync(dir).some(f=>f!=='versions.json'),'and nothing of it stays',fs.readdirSync(dir));fail='';
  slow=60;
  const pair=await Promise.allSettled([o.use('19.8.3'),o.use(ownFile)]);
  ok(pair[0].status==='fulfilled'&&pair[1].status==='rejected'&&/Another version/.test(pair[1].reason.message),'two simultaneous selections cannot both start');
  await sl(100);let e='';await o.use('19.8.1').catch(x=>e=x.message);ok(/Another version/.test(e)&&o.state().got>0,'one at a time, with progress',o.state());o.cancel();await o.ends();ok(/Cancelled/.test(o.state().error)&&await cur()==='19.1.0','Cancel stops it',o.state());slow=0;
  r=await add('19.8.3');ok(r.done&&await cur()==='19.8.3'&&chosen===path.join(dir,'19.8.3','omp.exe'),'a good one is used',r);ok(o.mine(chosen)==='19.8.3'&&!o.mine(ownFile)&&!o.mine(path.join(dir,'..','x','omp.exe')),'it is known as one from Tandem');
  l=await o.overview();const own=l.list.find(x=>x.kind==='own');ok(own.last&&!own.current,'the one before is marked',l.list);
  offline=true;o=make();l=await o.overview();ok(l.offline&&l.list.length===2,'without internet, both on this PC are still there',l);await o.use(own.id);ok(await cur()==='19.1.0'&&chosen===''&&tested===2,'going back is immediate, also without internet');offline=false;
  e='';const id=path.join(dir,'19.8.3','omp.exe');await o.remove(id).catch(x=>e=x.message);ok(/go back/.test(e),'the version before cannot be removed',e);e='';await o.remove(ownFile).catch(x=>e=x.message);ok(/only removes versions it downloaded/.test(e)&&fs.existsSync(ownFile),'nor the one that was there first',e);
  o=make();await add('19.7.0');await add('19.8.1');await o.remove(id);ok(!fs.existsSync(id)&&await cur()==='19.8.1','an old one can be removed');e='';await o.remove(chosen).catch(x=>e=x.message);ok(/go back/.test(e),'the one in use cannot');
  fs.rmSync(path.join(dir,'19.8.1'),{recursive:true});ok(await cur()==='19.1.0','if the chosen file disappears, the first one is used');
  // A download can be cancelled while Windows is still reporting the version.
  let trials=0;
  const probe=createOmp({dir,choice:()=>'',own:()=>ownFile,arch:'x64',get,test:async()=>{trials++},exec:async f=>{
    if(f.includes('new-'))probe.cancel();
    return {out:fs.readFileSync(f,'utf8').slice(0,20)};
  }});
  await probe.use('19.8.3');await probe.ends();
  ok(!trials&&/Cancelled/.test(probe.state().error)&&!fs.existsSync(id),'Cancel during version detection skips the trial and keeps the previous version');
  // Large downloads must not leave an error listener behind after every write.
  const many=Buffer.alloc(2*1024*1024,32);many.write('omp 19.8.3');
  let warnings=0;
  const warn=w=>{if(w.name==='MaxListenersExceededWarning')warnings++};
  process.on('warning',warn);
  try{
    const big=createOmp({dir,choice:()=>'',own:()=>ownFile,arch:'x64',exec:async f=>({out:fs.readFileSync(f,'utf8').slice(0,20)}),test:async()=>{},get:async u=>{
      if(u.includes('api.github.com'))return Response.json([rel('19.8.3',{asset:{size:many.length,digest:'sha256:'+createHash('sha256').update(many).digest('hex')}})]);
      return new Response(new ReadableStream({start(c){for(let i=0;i<many.length;i+=131072)c.enqueue(many.subarray(i,i+131072));c.close()}}));
    }});
    await big.use('19.8.3');await big.ends();
    ok(big.state().done&&!warnings,'streaming a large download does not accumulate listeners',big.state());
  }finally{process.off('warning',warn)}
  limited=true;o=make();l=await o.overview();ok(/few checks an hour/.test(l.offline),'a GitHub limit is said plainly',l.offline);ok(mark()===was,'the omp that was there first was never changed');
}}catch(x){bad++;console.log('FAIL stopped',x.stack)}
fs.rmSync(top,{recursive:true,force:true});console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
