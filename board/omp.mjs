// Versions of omp. Tandem looks for new ones by itself and says so; it never installs one by itself.
// The omp you already have is never touched. A version from here gets a folder of its own, and is only used after it
// matched the published file and passed a trial. So the one you had, and the one before, always still work.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import http from 'node:http';import {createHash,randomBytes} from 'node:crypto';import {EventEmitter} from 'node:events';
import {pipeline} from 'node:stream/promises';
import {createHarness} from './harness.mjs';import {createAllow} from './allow.mjs';
const REPO='can1357/oh-my-pi',WEB='https://github.com/'+REPO+'/releases',VERSION=/^v?(\d+)\.(\d+)\.(\d+)$/,MAX=900e6,DAY=864e5;
const nums=v=>(VERSION.exec(v)||[]).slice(1).map(Number);
export const newerOmp=(a,b)=>{const x=nums(a),y=nums(b);if(!x.length||!y.length)return false;for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false};
const isFile=f=>{try{return fs.statSync(f).isFile()}catch{return false}},same=(a,b)=>path.resolve(a||'.').toLowerCase()===path.resolve(b||'.').toLowerCase();

// Runs omp the way Tandem really does, with a pretend model on this PC: no account, no cost, nothing online.
// "No" must keep a command from running, "yes" must run it, and the next message must still know the first one.
export async function trial(exe,{guard,env,spawn,kill,tmp=os.tmpdir(),ms=120000}){
  const at=fs.mkdtempSync(path.join(tmp,'tandem-omp-trial-')),cwd=path.join(at,'project');fs.mkdirSync(cwd);let steps=[],asked=[];
  const llm=http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{
    try{asked.push(JSON.parse(b||'{}'))}catch{}
    const x=steps.shift()||{text:'Finished'},say=o=>s.write('data: '+JSON.stringify({id:'1',object:'chat.completion.chunk',...o})+'\n\n');s.setHeader('content-type','text/event-stream');
    say({choices:[{index:0,delta:x.tool?{role:'assistant',tool_calls:[{index:0,id:'c'+randomBytes(6).toString('hex'),type:'function',function:{name:x.tool,arguments:JSON.stringify(x.args)}}]}:{role:'assistant',content:x.text}}]});
    say({choices:[{index:0,delta:{},finish_reason:x.tool?'tool_calls':'stop'}],usage:{prompt_tokens:900,completion_tokens:9,total_tokens:909}});s.end('data: [DONE]\n\n')})});
  await new Promise(r=>llm.listen(0,'127.0.0.1',r));
  const h=createHarness({allow:createAllow(path.join(at,'allowed.json')),dir:path.join(at,'state'),guard,exe:()=>exe,env,spawn,kill,about:'You are being tested.',connect:{},local:()=>({id:'trial',base:'http://127.0.0.1:'+llm.address().port,key:'x'})});
  const go=(list,say,session,text)=>new Promise((ok,no)=>{
    steps=list;asked=[];const ev=[],res=new EventEmitter(),t=setTimeout(()=>{res.destroyed=true;res.emit('close');no(Error('It did not answer in time.'))},ms);let run='';
    const done=()=>{if(res.writableEnded)return;res.writableEnded=true;clearTimeout(t);res.emit('finish');res.emit('close');ok(ev)};
    Object.assign(res,{destroyed:false,writableEnded:false,writeHead(){},end:done,write(s){for(const l of String(s).split('\n\n')){if(!l.startsWith('data: '))continue;const o=JSON.parse(l.slice(6));ev.push(o);if(o.run)run=o.run;if(o.ask)setTimeout(()=>h.answer({run,id:o.ask.id,say:say(o.ask)}),20)}return true}});
    h.turn({model:'trial',mode:'edit',chat:'trial',session},res,(o)=>{clearTimeout(t);no(Error(o.error||'It did not start.'))},{cwd,prompt:text,again:text,localSpec:{id:'trial',ctx:40000}}).catch(e=>{clearTimeout(t);no(e)});
  });
  const has=f=>isFile(path.join(cwd,f)),must=(x,why)=>{if(!x)throw Error(why)};
  try{
    const a=await go([{tool:'bash',args:{command:'echo no > refused.txt'}},{tool:'write',args:{path:'one.txt',content:'one\n'}},{tool:'read',args:{path:'one.txt'}},{tool:'edit',args:{path:'one.txt',old_string:'one',new_string:'two'}},{tool:'bash',args:{command:'cat one.txt > ran.txt'}}],x=>/refused/.test(x.text)?'no':'once','','Remember the word heron.');
    must(!a.at(-1)?.error,a.at(-1)?.error);must(a.at(-1)?.done,'It did not finish.');
    must(a.filter(e=>e.ask).length===2,'It did not ask before running commands.');must(!has('refused.txt'),'It ran a command after a no.');
    must(has('one.txt')&&fs.readFileSync(path.join(cwd,'one.txt'),'utf8').trim()==='two','It could not write and change a file.');must(has('ran.txt'),'It did not run an allowed command.');
    must(a.filter(e=>e.step).length===5&&a.some(e=>/Finished/.test(e.delta||'')),'Its steps or its answer did not arrive.');
    const id=a.find(e=>e.session)?.session,b=await go([],()=>'no',id,'And now?');must(b.at(-1)?.done&&b.find(e=>e.session)?.session===id&&JSON.stringify(asked[0]?.messages||'').includes('heron'),'It forgot the chat.');
  }finally{h.stop();llm.close();llm.closeAllConnections?.();for(let i=0;i<20;i++){try{fs.rmSync(at,{recursive:true,force:true});break}catch{await new Promise(r=>setTimeout(r,250))}}}
}

// own(): the omp this PC has without Tandem's choice. choice: the program the user picked, '' for own.
export function createOmp({dir,choice,own,exec,test,get=fetch,arch=process.arch,busy=()=>false,news=()=>{},now=Date.now}){
  const FILE=path.join(dir,'versions.json'),ASSET='omp-windows-'+(arch==='arm64'?'arm64':'x64')+'.exe';
  let mem={};try{mem=JSON.parse(fs.readFileSync(FILE,'utf8'))||{}}catch{}
  const save=()=>{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(FILE+'.new',JSON.stringify(mem));fs.renameSync(FILE+'.new',FILE)};
  const place=v=>path.join(dir,v,'omp.exe'),mine=f=>{const r=path.relative(dir,f||'').split(path.sep);return r.length===2&&VERSION.test(r[0])&&r[1].toLowerCase()==='omp.exe'?r[0]:''};
  const known=new Map();
  async function version(f){if(!isFile(f))return '';const s=fs.statSync(f),k=f+s.size+s.mtimeMs;if(!known.get(k)){const r=await exec(f,['--version']);known.set(k,/\d+\.\d+\.\d+/.exec(r.out)?.[0]||'')}return known.get(k)}
  const current=()=>choice()||own();
  // What is on this PC: the one Tandem found, the ones from here, one picked by hand, and the one used before.
  async function here(){
    const out=[],add=async(f,kind)=>{if(!f||!isFile(f)||out.some(x=>same(x.path,f)))return;out.push({path:f,version:await version(f)||mine(f),kind})};
    await add(own(),'own');await add(choice(),mine(choice())?'tandem':'picked');await add(mem.last,mine(mem.last)?'tandem':'picked');
    let l=[];try{l=fs.readdirSync(dir)}catch{}for(const v of l.filter(v=>VERSION.test(v)))await add(place(v),'tandem');return out;
  }
  const ask=(url,o={})=>get(url,{headers:{'user-agent':'Tandem',accept:url.includes('api.github.com')?'application/vnd.github+json':'*/*'},signal:AbortSignal.timeout(20000),...o});
  // The address GitHub forwards to names the newest version. It has no hourly limit.
  async function look(force){
    if(!force&&mem.at&&now()-mem.at<DAY)return mem.latest||'';
    const r=await ask(WEB+'/latest',{redirect:'manual'});await r.body?.cancel().catch(()=>{});
    const v=(/\/releases\/tag\/([^/?#]+)$/.exec(r.headers.get('location')||'')?.[1]||'').replace(/^v/,'');if(!VERSION.test(v))throw Error('GitHub did not say which omp is the newest.');
    mem.latest=v;mem.at=now();save();return v;
  }
  let list=null,listed=0;
  async function published(force){
    if(!force&&list&&now()-listed<20*60e3)return list;
    const r=await ask('https://api.github.com/repos/'+REPO+'/releases?per_page=30');
    if(!r.ok)throw Error(r.status===403||r.status===429?'GitHub allows only a few checks an hour. Try again later.':'GitHub answered '+r.status+'.');
    list=(await r.json()).flatMap(j=>{const v=String(j.tag_name||'').replace(/^v/,''),a=j.assets?.find(a=>a.name===ASSET),sha=/^sha256:([\da-f]{64})$/i.exec(a?.digest||'')?.[1].toLowerCase();
      return VERSION.test(v)&&!j.draft&&!j.prerelease&&sha&&a.size<MAX&&a.browser_download_url===WEB+'/download/'+j.tag_name+'/'+ASSET?[{version:v,time:Date.parse(j.published_at),size:a.size,url:a.browser_download_url,sha}]:[]});
    listed=now();return list;
  }
  async function overview(force){
    const [mineNow,online]=await Promise.all([here(),published(force).catch(e=>({error:e.message}))]),cur=current(),at=mineNow.find(x=>same(x.path,cur));
    const rows=mineNow.map(x=>({id:x.path,version:x.version,kind:x.kind,have:true,current:x===at,last:!!mem.last&&same(x.path,mem.last)&&x!==at,...(online.error?{}:{time:online.find(o=>o.version===x.version)?.time})}));
    if(!online.error)for(const o of online)if(!rows.some(r=>r.version===o.version))rows.push({id:o.version,version:o.version,time:o.time,size:o.size});
    rows.sort((a,b)=>newerOmp(a.version,b.version)?-1:newerOmp(b.version,a.version)?1:(a.kind==='own'?-1:1));
    if(!online.error&&online.length){const top=online.reduce((a,b)=>newerOmp(b.version,a.version)?b:a);mem.latest=top.version;mem.at=now();save()}
    return {version:at?.version||'',list:rows,...(online.error?{offline:online.error}:{}),work:state()};
  }
  let work=null;const state=()=>work&&{version:work.version,step:work.step,got:work.got,size:work.size,done:work.done,error:work.error};
  // Only the choice changes. Replies that are running keep the omp they started with.
  function pick(f){const was=current();if(same(f,was))return;if(isFile(was))mem.last=was;save();choice(same(f,own())?'':f)}
  async function download(o,w){
    const hold=path.join(dir,'new-'+o.version);
    try{
      fs.mkdirSync(dir,{recursive:true});for(const n of fs.readdirSync(dir))if(/^new-\d/.test(n))fs.rmSync(path.join(dir,n),{recursive:true,force:true}); // Downloads that were cut off.
      const disk=fs.statfsSync(dir);if(disk.bavail*disk.bsize<o.size+1e9)throw Error('There is not enough free space for this version.');
      fs.mkdirSync(hold);const file=path.join(hold,'omp.exe'),r=await ask(o.url,{signal:AbortSignal.any([w.stop.signal,AbortSignal.timeout(60*60e3)])});if(!r.ok)throw Error('The download failed ('+r.status+').');
      const hash=createHash('sha256'),signal=w.stop.signal;
      await pipeline(r.body,async function* (source){
        for await(const chunk of source){
          w.got+=chunk.length;
          if(w.got>o.size)throw Error('The download is larger than the published file.');
          hash.update(chunk);
          yield chunk;
        }
      },fs.createWriteStream(file),{signal});
      if(w.got!==o.size||hash.digest('hex')!==o.sha)throw Error('The download does not match the published file.');
      signal.throwIfAborted();
      w.step='trial';if(await version(file)!==o.version)throw Error('This version does not start on this PC.');
      signal.throwIfAborted();
      await test(file).catch(e=>{throw Error('It did not pass the trial: '+e.message)});
      // Windows can hold a program for a moment after it ran.
      for(let i=0;;i++){
        signal.throwIfAborted();
        try{fs.renameSync(hold,path.join(dir,o.version));break}
        catch(e){if(i>=20)throw e;await new Promise(r=>setTimeout(r,250))}
      }
      pick(place(o.version));w.done=true;
    }catch(e){w.error=(w.stop.signal.aborted?'Cancelled.':e.message)+' You still use the omp you had.';for(let i=0;i<20;i++)try{fs.rmSync(hold,{recursive:true,force:true});break}catch{await new Promise(r=>setTimeout(r,250))}}
    finally{w.over=true}
  }
  // Reserve the selection before the first asynchronous probe. Both requests
  // can otherwise pass the busy check and one can erase the other's download.
  let selecting=false;
  const exclusive=action=>async id=>{
    if(selecting||work&&!work.over)throw Error('Another version is being added. Wait for it, or cancel it.');
    selecting=true;
    try{return await action(id)}finally{selecting=false}
  };
  async function use(id){
    const got=(await here()).find(x=>x.path===id);if(got){pick(got.path);return {ok:true,version:got.version}}
    const o=(await published()).find(x=>x.version===id);if(!o)throw Error('That version is not there any more.');
    work={version:o.version,step:'download',got:0,size:o.size,stop:new AbortController()};work.ends=download(o,work);return {ok:true,work:state()};
  }
  // Only what Tandem downloaded itself, and never the one in use or the one before it.
  async function remove(id){
    const x=(await here()).find(x=>x.path===id);if(!x||!mine(x.path))throw Error('Tandem only removes versions it downloaded.');
    if(same(x.path,current())||mem.last&&same(x.path,mem.last))throw Error('This one stays, so you can always go back.');
    if(busy())throw Error('Wait until your models finish.');fs.rmSync(path.dirname(x.path),{recursive:true,force:true});return {ok:true};
  }
  // Once a day. Says it once for each version.
  async function auto(){
    if(!current())return;try{const v=await look(),cur=await version(current());if(newerOmp(v,cur)&&mem.told!==v){mem.told=v;save();news(v)}}catch{}
  }
  return {mine,overview,use:exclusive(use),remove:exclusive(remove),auto,look,state,ends:()=>work?.ends,cancel(){if(work&&!work.over)work.stop.abort();return {ok:true}},newer:v=>newerOmp(mem.latest||'',v||'')?mem.latest:''};
}
