// First-run setup: finds Codex, Claude Code, Git and the GitHub CLI, and runs their own installer or sign-in, shown line by line in Tandem.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {execFile,execFileSync,spawn,spawnSync} from 'node:child_process';import {StringDecoder} from 'node:string_decoder';
// A link counts, also one Windows does not let us look through, but not one whose program is gone.
const isFile=f=>{try{const s=fs.lstatSync(f);if(s.isFile())return true;if(!s.isSymbolicLink())return false;try{return fs.statSync(f).isFile()}catch(e){return e.code!=='ENOENT'}}catch{return false}};
const PACKAGE={codex:'@openai',claude:'@anthropic-ai',opencode:'opencode-ai'};
// npm puts a .cmd on PATH, which cannot be started directly. The real program sits inside the package.
function insidePackage(dir,file,depth=8){
  let list=[];try{list=fs.readdirSync(dir,{withFileTypes:true})}catch{return ''}
  if(list.some(e=>e.isFile()&&e.name.toLowerCase()===file))return path.join(dir,file);
  if(depth)for(const e of list)if(e.isDirectory()){const f=insidePackage(path.join(dir,e.name),file,depth-1);if(f)return f}
  return '';
}
const seen=new Map(),missed=new Map();
export const codexHome=(env=process.env)=>env.CODEX_HOME?.trim()||path.join(env.USERPROFILE||os.homedir(),'.codex');
// The Codex app from the Microsoft Store carries the same codex.exe. Windows keeps its folder, which changes with every update, in the registry.
const APPS='HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\Repository\\Packages';let store={at:0,exe:''};
function storeCodex(env){
  if(env.TANDEM_STORE_CODEX!==undefined)return env.TANDEM_STORE_CODEX; // Tests
  if(store.exe&&isFile(store.exe))return store.exe;if(Date.now()-store.at<4000)return '';store={at:Date.now(),exe:''};
  try{const out=execFileSync('reg.exe',['query',APPS,'/s','/f','OpenAI.Codex_','/k'],{encoding:'utf8',windowsHide:true,timeout:4000,stdio:['ignore','pipe','ignore']});
    for(const k of [...new Set(out.match(/HKEY_CURRENT_USER\\.*\\OpenAI\.Codex_[^\\\r\n]+/g)||[])].reverse()){
      const dir=/REG_SZ\s+(.+)/.exec(execFileSync('reg.exe',['query',k,'/v','PackageRootFolder'],{encoding:'utf8',windowsHide:true,timeout:4000,stdio:['ignore','pipe','ignore']}))?.[1].trim(),exe=dir&&path.join(dir,'app','resources','codex.exe');
      if(exe&&isFile(exe)){store.exe=exe;break}
    }}catch{}
  return store.exe;
}
// Editors made from VS Code and the makers' own apps bring a copy of the tool with them. Newest first.
const newest=(at,rx=/./)=>{try{return fs.readdirSync(at).filter(n=>rx.test(n)).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true})).map(n=>path.join(at,n))}catch{return []}};
function carried(name,env,home,local,roaming){
  if(name==='opencode')return [path.join(home,'.opencode','bin','opencode.exe'),path.join(local,'Programs','ai.opencode.desktop','resources','opencode-cli.exe'),path.join(local,'OpenCode','opencode-cli.exe')].find(isFile)||'';
  if(name==='agy')return [path.join(local,'agy','bin','agy.exe')].find(isFile)||'';
  if(!['codex','claude'].includes(name))return '';
  const app=name==='codex'?storeCodex(env):[...newest(path.join(local,'Claude-Data'),/^claude_/i).map(d=>path.join(d,'claude-code')),path.join(roaming,'Claude','claude-code'),...newest(path.join(local,'Packages'),/^Claude_/i).map(d=>path.join(d,'LocalCache','Roaming','Claude','claude-code'))].flatMap(d=>newest(d,/^\d/)).map(d=>insidePackage(d,'claude.exe',2)).find(Boolean);
  if(app)return app;
  for(const d of ['.vscode','.vscode-insiders','.cursor','.windsurf'])for(const e of newest(path.join(home,d,'extensions'),name==='codex'?/^openai\.chatgpt-/i:/^anthropic\.claude-code-/i)){const f=insidePackage(path.join(e,name==='codex'?'bin':'resources'),name+'.exe',3);if(f)return f}
  return '';
}
const cameFrom=exe=>/[\\/](?:WindowsApps[\\/]OpenAI\.Codex_|claude-code[\\/]\d)/i.test(exe)?'app':/[\\/]extensions[\\/]/i.test(exe)?'editor':'';
// The full path of a tool, or its bare name when it is nowhere to be found.
export function findTool(name,env=process.env){
  const keep=env===process.env,old=keep&&seen.get(name);if(old&&isFile(old))return old;if(keep&&Date.now()-(missed.get(name)||0)<3000)return name;
  const home=env.USERPROFILE||os.homedir(),local=env.LOCALAPPDATA||path.join(home,'AppData','Local'),roaming=env.APPDATA||path.join(home,'AppData','Roaming');
  const dirs=[...new Set([...(env.PATH||env.Path||'').split(';').map(d=>d.trim().replace(/^"|"$/g,'')).filter(Boolean),path.join(local,'Microsoft','WinGet','Links')])];
  let hit=[path.join(home,'.local','bin',name+'.exe'),...(name==='codex'?[...(env.CODEX_INSTALL_DIR?[path.join(env.CODEX_INSTALL_DIR,'codex.exe')]:[]),path.join(local,'Programs','OpenAI','Codex','bin','codex.exe'),...['bin','.'].map(d=>path.join(codexHome(env),'packages','standalone','current',d,'codex.exe'))]:[]),...dirs.map(d=>path.join(d,name+'.exe'))].find(isFile)||'';
  if(!hit&&PACKAGE[name])for(const d of [path.join(roaming,'npm'),...dirs])if(isFile(path.join(d,name+'.cmd'))&&(hit=insidePackage(path.join(d,'node_modules',PACKAGE[name]),name+'.exe')))break;
  if(!hit)hit=carried(name,env,home,local,roaming);
  if(keep){if(hit)seen.set(name,hit);else{seen.delete(name);missed.set(name,Date.now())}}
  return hit||name;
}
// Programs installed while Tandem is open are on the saved PATH, not on the one Tandem started with.
async function freshPath(exec,env){
  if(env.TANDEM_STORE_CODEX!==undefined)return; // Tests
  const key=Object.keys(env).find(k=>k.toUpperCase()==='PATH')||'PATH',have=new Set((env[key]||'').split(';').map(x=>x.toLowerCase().replace(/\\$/,'')));
  for(const k of ['HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment','HKCU\\Environment']){
    const r=await exec('reg.exe',['query',k,'/v','Path']),v=/REG_(?:EXPAND_)?SZ\s+(.*)/.exec(r.out)?.[1]||'';
    for(const d of v.trim().replace(/%([^%]+)%/g,(m,n)=>env[n]??env[Object.keys(env).find(x=>x.toLowerCase()===n.toLowerCase())]??m).split(';').filter(Boolean)){
      const id=d.toLowerCase().replace(/\\$/,'');if(!have.has(id)){have.add(id);env[key]=(env[key]?env[key].replace(/;$/,'')+';':'')+d}
    }
  }
}
// Each tool's own installer: the commands OpenAI and Anthropic publish, and winget for the other two.
const INSTALL={
  codex:{line:'irm https://chatgpt.com/codex/install.ps1 | iex',title:'Install Codex'},
  claude:{line:'irm https://claude.ai/install.ps1 | iex',title:'Install Claude Code'},
  omp:{line:'irm https://omp.sh/install.ps1 | iex',title:'Install omp'},
  git:{line:'winget install --id Git.Git -e --source winget',title:'Install Git',winget:true,page:'https://git-scm.com/downloads/win'},
  gh:{line:'winget install --id GitHub.cli -e --source winget',title:'Install GitHub CLI',winget:true,page:'https://cli.github.com'},
};
INSTALL.ffmpeg={line:'winget install --id Gyan.FFmpeg -e --source winget',title:'Install FFmpeg',winget:true,page:'https://ffmpeg.org/download.html'};
INSTALL.blender={line:'winget install --id BlenderFoundation.Blender -e --source winget',title:'Install Blender',winget:true,page:'https://www.blender.org/download/'};
INSTALL.opencode={line:'npm install -g opencode-ai',title:'Install OpenCode',npm:true,page:'https://opencode.ai/download'};
// Google's own installer for Antigravity's command line program: https://antigravity.google/docs/getting-started
INSTALL.agy={line:'irm https://antigravity.google/cli/install.ps1 | iex',title:'Install Antigravity'};
const LOGIN={agy:['acp','--login'],opencode:['auth','login'],codex:['login'],claude:['auth','login'],gh:['auth','login','--web','-h','github.com','-p','https']};
// ---------- Tandem's own folder window: which folders are there, and making a new one ----------
const within=(p,ms)=>Promise.race([p.catch(()=>null),new Promise(ok=>setTimeout(()=>ok(null),ms))]); // A lost network drive must not hold up the rest.
const isDir=f=>fs.promises.stat(f).then(s=>s.isDirectory(),()=>false);
async function places(env){
  const home=env.USERPROFILE||os.homedir(),one=env.OneDrive,out=[],have=new Set();
  const add=async(name,p,kind)=>{if(p&&!have.has(p.toLowerCase())&&await within(isDir(p),1500)){have.add(p.toLowerCase());out.push({name,path:p,kind})}};
  for(const n of ['Desktop','Documents','Downloads','Pictures']){const cloud=one&&path.join(one,n);await add(n,cloud&&await within(isDir(cloud),1500)?cloud:path.join(home,n),'place')}
  await add(path.basename(home),home,'place');if(one)await add('OneDrive',one,'place');
  const drives=await Promise.all([...'CDEFGHIJKLMNOPQRSTUVWXYZAB'].map(async l=>await within(isDir(l+':\\'),1500)?l:''));
  for(const l of drives.filter(Boolean).sort())out.push({name:l+':',path:l+':\\',kind:'drive'});
  return out;
}
async function folders(p,env){
  p=String(p||'').trim().replace(/^"|"$/g,'');if(!p)return {path:'',parent:'',dirs:await places(env)};
  if(/^[a-z]:$/i.test(p))p+='\\';
  if(!/^(?:[a-z]:[\\/]|\\\\[^\\/]+[\\/][^\\/]+)/i.test(p))return {error:'Type a full path, like D:\\Projects\\app.'};
  p=path.resolve(p);let list;
  try{list=await fs.promises.readdir(p,{withFileTypes:true})}catch(e){return {error:e.code==='ENOENT'?'That folder does not exist.':e.code==='ENOTDIR'?'That is a file, not a folder.':'Windows does not let Tandem open that folder.'}}
  const dirs=(await Promise.all(list.filter(e=>!/^\$|^System Volume Information$/i.test(e.name)).map(async e=>e.isDirectory()||e.isSymbolicLink()&&await within(isDir(path.join(p,e.name)),1500)?e.name:''))).filter(Boolean).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const up=path.dirname(p);return {path:p,parent:up===p?'':up,more:dirs.length>1000,dirs:dirs.slice(0,1000).map(name=>({name,path:path.join(p,name)}))};
}
// The same for files. away: only in the cloud (OneDrive), nothing of it is on this PC. ext: which endings to show, or none for all. Newest first.
async function files(p,ext,env){
  const typed=String(p||'').trim().replace(/^"|"$/g,'');
  if(/^[a-z]:[\\/]./i.test(typed)){const s=await within(fs.promises.stat(typed),1500);if(s?.isFile())return {file:{name:path.basename(typed),path:path.resolve(typed),size:s.size}}}
  const d=await folders(typed,env);if(d.error||!d.path)return {...d,files:[]};
  const want=new Set((Array.isArray(ext)?ext:[]).map(x=>String(x).toLowerCase())),out=[];
  let list=[];try{list=await fs.promises.readdir(d.path,{withFileTypes:true})}catch{}
  await Promise.all(list.filter(e=>!e.isDirectory()&&!/^(?:desktop\.ini|thumbs\.db|ntuser\.)/i.test(e.name)&&(!want.size||want.has(path.extname(e.name).slice(1).toLowerCase()))).slice(0,5000).map(async e=>{
    const f=path.join(d.path,e.name),s=await within(fs.promises.stat(f),1500);if(s?.isFile())out.push({name:e.name,path:f,size:s.size,time:s.mtimeMs,...(s.size>4096&&s.blocks===0?{away:true}:{})})}));
  out.sort((a,b)=>b.time-a.time);return {...d,moreFiles:out.length>500,files:out.slice(0,500)};
}
async function newFolder(p,name){
  name=String(name||'').trim().replace(/[. ]+$/,'');
  if(!name||name.length>100||/[<>:"/\\|?*\x00-\x1f]/.test(name)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name))return {error:'Windows does not allow that name.'};
  if(!path.isAbsolute(String(p||''))||!await isDir(p))return {error:'Open a folder first.'};
  const to=path.join(p,name);try{await fs.promises.mkdir(to);return {folder:to}}catch(e){return {error:e.code==='EEXIST'?'There is already something with that name.':'Windows does not let Tandem make a folder here.'}}
}
const execute=env=>(cmd,args,ms=45000)=>new Promise(ok=>execFile(cmd,args,{env,windowsHide:true,timeout:ms,encoding:'utf8',maxBuffer:4e6},(e,out,err)=>ok({code:e?(typeof e.code==='number'?e.code:-1):0,missing:e?.code==='ENOENT',out:String(out||''),err:String(err||'')})).stdin?.end());
// ---------- installers and sign-ins, shown in Tandem ----------
const plain=s=>s.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g,'').replace(/\x1b\[[0-?]*[ -\/]*[@-~]/g,'').replace(/\x1b[@-_]/g,'')
  .split('\n').map(l=>l.replace(/\r+$/,'').split('\r').pop().trimEnd()).filter((l,i,a)=>!/^[\s\-\\|\/]+$/.test(l)&&(l||a[i-1])).join('\n').replace(/[\x00-\x08\x0b-\x1f]/g,'');
export function createJobs(){
  const all=new Map();let n=0;
  const kill=j=>{if(!j.done&&j.p?.pid)try{spawnSync('taskkill',['/PID',String(j.p.pid),'/T','/F'],{windowsHide:true})}catch{}};
  // steps: programs that run one after another, as long as each one succeeds.
  // input: what the first program reads, such as a key. It is never kept or shown.
  function start(key,steps,env,input){
    const old=[...all.values()].find(j=>j.key===key&&!j.done);if(old)return old.id;
    const j={id:String(++n),key,raw:'',done:false,code:null,p:null,stopped:false};all.set(j.id,j);
    const end=code=>{if(j.done)return;j.done=true;j.code=code;clearTimeout(limit);setTimeout(()=>all.delete(j.id),600000).unref()},limit=setTimeout(()=>{j.stopped=true;kill(j);end(-1)},1800000);limit.unref();
    const run=i=>{
      const [exe,args]=steps[i];let p;try{p=j.p=spawn(exe,args,{env,windowsHide:true,stdio:'pipe'})}catch(e){j.raw+=e.message;return end(-1)}
      for(const o of [p.stdout,p.stderr]){const d=new StringDecoder('utf8');o.on('data',b=>{j.raw=(j.raw+d.write(b)).slice(-200000)})}
      p.stdin.on('error',()=>{});if(input!==undefined&&!i)p.stdin.end(input+'\n');p.once('error',e=>{j.raw+=e.code==='ENOENT'?'This program is not on this PC.':e.message;end(-1)});
      p.once('close',code=>{if(code===0&&!j.stopped&&i+1<steps.length)return run(i+1);end(j.stopped?-1:code??-1)});
    };
    run(0);return j.id;
  }
  const links=t=>[...new Set(t.match(/https:\/\/[^\s"'<>]+/g)||[])].map(x=>x.replace(/[.,)]+$/,''));
  return {start,running:key=>[...all.values()].some(j=>j.key===key&&!j.done),
    look(id){const j=all.get(String(id));if(!j)return {error:'That has already ended.'};const text=plain(j.raw).trim();return {text:text.slice(-20000),links:links(text),code:/\b[A-Z0-9]{4}-[A-Z0-9]{4,5}\b/.exec(text)?.[0]||'',done:j.done,ok:j.code===0,stopped:j.stopped}},
    answer(id,text){const j=all.get(String(id));if(!j||j.done)return {error:'That has already ended.'};j.p.stdin.write(String(text??'').slice(0,4000).replace(/[\r\n]+/g,'')+'\r\n');return {ok:true}},
    stop(id){const j=all.get(String(id));if(j&&!j.done){j.stopped=true;kill(j)}return {ok:true}},
    // Only an address the program itself printed, in the user's own browser.
    link(id,url,env){const j=all.get(String(id));if(!j||!links(plain(j.raw)).includes(url))return {error:'That link is not part of this step.'};spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{env,detached:true,stdio:'ignore',windowsHide:true}).on('error',()=>{}).unref();return {ok:true}},
  };
}
// The same in a window of its own, for when a program insists on one.
const visible=env=>(title,line)=>new Promise((ok,no)=>{
  const p=spawn('cmd.exe',['/d','/s','/c','"start "'+title+'" powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "'+line+'""'],{env,detached:true,stdio:'ignore',windowsVerbatimArguments:true,windowsHide:true});
  p.once('error',no);p.once('spawn',()=>{p.unref();ok()});
});
export function createSetup({agy=async()=>({installed:false}),choice={get:()=>'',set(){}},tools,cloud,local,env=process.env,cleanEnv=x=>x,exec=execute(env),open}){
  const outside=()=>Object.fromEntries(Object.entries(cleanEnv(env)).filter(([k])=>!/^TANDEM_/i.test(k)));
  const show=(...a)=>(open||visible(outside()))(...a),jobs=createJobs();
  // A tool that is on disk counts as installed even when its first start is too slow to answer (virus scans can take 15 s or more).
  const version=async exe=>{const r=await exec(exe,['--version']);return {ok:path.isAbsolute(exe)&&isFile(exe)||!r.missing&&r.code===0,version:/\d+(?:\.\d+)+/.exec(r.out)?.[0]||''}};
  // signedIn: true, false, or null when the tool is too old to say. Account details stay in the tool's own answer.
  const checks={
    async codex(){makeHome();const exe=tools().codex,from=where('codex',exe),[v,r]=await Promise.all([version(exe),exec(exe,['login','status'])]);if(!v.ok)return {installed:false};const t=r.out+r.err;return {installed:true,from,version:v.version,signedIn:/not logged in/i.test(t)?false:r.code===0?true:null}},
    async claude(){const exe=tools().claude,from=where('claude',exe),[v,r]=await Promise.all([version(exe),exec(exe,['auth','status'])]);if(!v.ok)return {installed:false};let j=null;try{j=JSON.parse(r.out)}catch{}return {installed:true,from,version:v.version,signedIn:typeof j?.loggedIn==='boolean'?j.loggedIn:null}},
    async omp(){const exe=tools().omp;if(!exe)return {installed:false};const v=await version(exe);return {installed:v.ok,from:where('omp',exe),version:v.version}},
    async agy(){const exe=tools().agy;if(!exe)return {installed:false};const [v,s]=await Promise.all([version(exe),agy()]);return {installed:v.ok&&s.installed,from:where('agy',exe),version:v.version,signedIn:s.signedIn}},
    // Some of its models need no account, so there is nothing to sign in to.
    async opencode(){const exe=tools().opencode;if(!exe)return {installed:false};const v=await version(exe);return v.ok?{installed:true,from:where('opencode',exe),version:v.version,signedIn:null}:{installed:false}},
    async git(){const v=await version(findTool('git',env));return {installed:v.ok,version:v.version}},
    async gh(){const exe=findTool('gh',env),[v,r]=await Promise.all([version(exe),exec(exe,['api','user','--jq','.login'])]);if(!v.ok)return {installed:false};return {installed:true,version:v.version,signedIn:r.code===0?true:/gh auth login|HTTP 401/i.test(r.err)||r.code===4?false:null,login:r.code===0?r.out.trim():''}},
    async local(){return local()},
    async cloud(){return {names:await cloud()}},
  };
  // Codex refuses to start when CODEX_HOME names a folder that is not there yet.
  const makeHome=()=>{if(env.CODEX_HOME?.trim())try{fs.mkdirSync(env.CODEX_HOME.trim(),{recursive:true})}catch{}};
  const where=(id,exe)=>choice.get(id)?'chosen':cameFrom(exe);
  // The file the user points at: the program itself, or the app that has it inside. An app is never started to ask its version.
  const NAME={codex:'Codex',claude:'Claude Code',opencode:'OpenCode',omp:'omp',agy:'Antigravity'};
  async function useTool(id,p){
    if(!p){choice.set(id,'');return {ok:true}}
    p=path.resolve(String(p));const res=path.join(path.dirname(p),'resources'),inside=path.join(res,id==='opencode'?'opencode-cli.exe':id+'.exe');
    if(isFile(inside))p=inside;else if(isFile(path.join(res,'app.asar')))return {error:'That is a desktop app. Choose '+id+'.exe, the '+NAME[id]+' program for the command line.'};
    if(!new RegExp('^'+id+'[\\w.-]*\\.exe$','i').test(path.basename(p))||!isFile(p))return {error:'Choose the file '+id+'.exe.'};
    const r=await exec(p,['--version']),says=r.out+r.err;if(r.code!==0||!(id==='codex'?/codex/i:id==='claude'?/claude code/i:/\d+\.\d+/).test(says))return {error:'That file did not answer as '+NAME[id]+'. Choose another '+id+'.exe.'};
    choice.set(id,p);return {ok:true};
  }
  const quote=s=>"'"+s.replaceAll("'","''")+"'",stay="; Write-Host ''; Read-Host 'Finished. Press Enter to close this window'";
  return async function setup(b){
    if(b.action==='status'){
      const ids=Object.hasOwn(checks,b.only||'')?[b.only]:Object.keys(checks);await freshPath(exec,env);for(const id of ids){seen.delete(id);missed.delete(id)}
      return Object.fromEntries(await Promise.all(ids.map(async id=>[id,await checks[id]().catch(()=>({installed:false}))])));
    }
    if(b.action==='install'&&Object.hasOwn(INSTALL,b.id||'')){
      const i=INSTALL[b.id];
      if(i.winget&&(await exec('winget.exe',['--version'])).code!==0)return {page:i.page};
      if(i.npm&&(await exec('where.exe',['npm.cmd'])).code!==0)return {page:i.page};
      if(b.window){await show(i.title,i.line+stay);return {ok:true}}
      return {ok:true,title:i.title,job:jobs.start('install '+b.id,[['powershell.exe',['-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-Command',"[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ProgressPreference='SilentlyContinue'; "+i.line]]],outside())};
    }
    if(b.action==='use'&&Object.hasOwn(NAME,b.id||''))return useTool(b.id,b.path);
    if(b.action==='login'&&Object.hasOwn(LOGIN,b.id||'')){
      const exe=b.id==='gh'?findTool('gh',env):tools()[b.id];
      if(b.id==='codex')makeHome();
      const codex=b.id==='codex'&&b.way;
      if(codex==='key'){const key=String(b.key||'').trim();if(!/^[\x21-\x7e]{20,400}$/.test(key))return {error:'Paste the whole API key.'};if(jobs.running('login codex key'))return {error:'Another key is being saved right now. Wait a moment, then try again.'};return {ok:true,title:'Connect Codex with an API key',job:jobs.start('login codex key',[[exe,['login','--with-api-key']]],outside(),key)}}
      const line=codex==='code'?['login','--device-auth']:LOGIN[b.id];
      if(!b.window)return {ok:true,title:'Sign in to '+({agy:'Antigravity',opencode:'OpenCode',codex:'ChatGPT',claude:'Claude',gh:'GitHub'})[b.id],job:jobs.start('login '+b.id+(codex||''),[[exe,line],...(b.id==='gh'?[[exe,['auth','setup-git']]]:[])],outside())};
      await show('Sign in','& '+quote(exe)+' '+line.join(' ')+(b.id==='gh'?'; if($?){ & '+quote(exe)+' auth setup-git }':'')+stay);return {ok:true};
    }
    if(b.action==='job')return jobs.look(b.job);
    if(b.action==='answer')return jobs.answer(b.job,b.text);
    if(b.action==='stop')return jobs.stop(b.job);
    if(b.action==='link')return jobs.link(b.job,b.url,env);
    if(b.action==='files')return files(b.path,b.ext,env);
    if(b.action==='folders')return folders(b.path,env);
    if(b.action==='newFolder')return newFolder(b.path,b.name);
    return {error:'Unknown action.'};
  };
}
