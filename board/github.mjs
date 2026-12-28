// GitHub for Tandem itself: the profile picture, and new versions published as releases.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import crypto from 'node:crypto';
// Versions before 1.5.0 were published under the old file name.
const setupFile=l=>(l||[]).find(x=>x.name==='TandemSetup.exe')||(l||[]).find(x=>x.name==='OrbitrySetup.exe');
const NAME=/^[a-z\d](?:[a-z\d-]{0,38})$/i,VERSION=/^v?(\d+)\.(\d+)\.(\d+)$/,MAX=400e6;
export const newer=(a,b)=>{const x=VERSION.exec(a),y=VERSION.exec(b);if(!x||!y)return false;for(let i=1;i<4;i++)if(+x[i]!==+y[i])return +x[i]>+y[i];return false};
export function makeGitHub({root,board,run,get=fetch,tmp=os.tmpdir(),working=()=>false}){
  const {version,repo}=JSON.parse(fs.readFileSync(path.join(board,'version.json'),'utf8'));
  // The folder Tandem is built from is updated by hand; setup would overwrite unpublished work there.
  const source=fs.existsSync(path.join(root,'AgentBoard.cs'));
  const ask=(url,ms=15000)=>get(url,{headers:{'user-agent':'Tandem',accept:url.includes('api.github.com')?'application/vnd.github+json':'*/*'},signal:AbortSignal.timeout(ms)});
  async function photo(login){
    if(!NAME.test(login||''))throw Error('Connect GitHub first.');
    const r=await ask('https://github.com/'+login+'.png?size=460');
    if(!r.ok)throw Error(r.status===404?'GitHub has no user @'+login+'.':'GitHub did not send the picture ('+r.status+').');
    const type=(r.headers.get('content-type')||'').split(';')[0],data=Buffer.from(await r.arrayBuffer());
    if(!/^image\/(png|jpeg|gif|webp)$/.test(type)||!data.length||data.length>8e6)throw Error('GitHub sent something that is not a picture.');
    return {login,type,data:data.toString('base64'),hash:crypto.createHash('sha256').update(data).digest('hex')};
  }
  let last=null,at=0,busy=false,ready=null; // ready: a checked download that waits until no AI is working
  const owner=repo.split('/')[0].toLowerCase(),mine=x=>String(x?.login||'').toLowerCase()===owner,web='https://github.com/'+repo+'/releases';
  // GitHub answers 60 questions an hour for everyone on one internet connection. When they are used up, the GitHub CLI
  // asks with the user's own sign-in, if it is there. Tandem never sees that sign-in.
  async function api(what){
    const r=await ask('https://api.github.com/repos/'+repo+what);
    if(r.status===404)return null;if(r.ok)return r.json();
    if(r.status!==403&&r.status!==429)throw Error('GitHub answered '+r.status+'.');
    const g=await run('gh',['api','repos/'+repo+what]).catch(()=>({code:1}));if(g.code===0&&g.out)try{return JSON.parse(g.out)}catch{}
    const back=+r.headers.get('x-ratelimit-reset')*1000,t=back>Date.now()?new Date(back):null;
    throw Object.assign(Error('GitHub allows only a few checks an hour, and they are used up. Try again '+(t?'after '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0'):'later')+'.'),{limited:true});
  }
  // The newest version by the address GitHub forwards to. This has no hourly limit, so it is asked first.
  // A connection that does not come through is tried once more after 5 seconds, because the second one mostly does.
  async function newestTag(){
    const once=()=>get(web+'/latest',{redirect:'manual',headers:{'user-agent':'Tandem'},signal:AbortSignal.timeout(5000)}),r=await once().catch(once);await r.body?.cancel().catch(()=>{});
    const t=/\/releases\/tag\/([^/?#]+)$/.exec(r.headers.get('location')||'')?.[1]||'';return VERSION.test(t)?t.replace(/^v/,''):'';
  }
  // Who published it, by the public feed. Good enough to show a note; installing always needs the full answer.
  async function byOwner(v){
    const r=await ask(web+'.atom');if(!r.ok)return false;
    return (await r.text()).split('<entry>').slice(1).some(e=>e.includes('/releases/tag/v'+v+'"')&&(/<author>\s*<name>([^<]+)<\/name>/.exec(e)?.[1]||'').toLowerCase()===owner);
  }
  async function check(force){
    if(!force&&last&&Date.now()-at<20*60e3)return last;
    const info={version,source,repo,latest:'',newer:false},tag=await newestTag().catch(()=>'');
    if(tag&&!newer(tag,version))info.latest=tag;
    else try{
      const j=await api('/releases/latest');
      if(j){
        const a=setupFile(j.assets);
        info.latest=String(j.tag_name||'').replace(/^v/,'');// Only the owner of the repository can publish an update. A release or file from anyone else is ignored.
        info.newer=!!a&&mine(j.author)&&mine(a.uploader)&&newer(info.latest,version);info.notes=String(j.body||'').slice(0,4000);
        info.asset=a?{url:a.browser_download_url,digest:a.digest||'',size:a.size}:null;
      }
    }catch(e){if(!e.limited||!tag||!await byOwner(tag))throw e;Object.assign(info,{latest:tag,newer:true,limited:e.message})}
    last=info;at=Date.now();return info;
  }
  // Every version the owner published, also test versions, to choose from by hand.
  async function all(){
    return (await api('/releases?per_page=20')||[]).map(j=>{const a=setupFile(j.assets),latest=String(j.tag_name||'').replace(/^v/,'');return !j.draft&&a&&VERSION.test(latest)&&mine(j.author)&&mine(a.uploader)?{latest,test:!!j.prerelease,time:Date.parse(j.published_at),newer:newer(latest,version),asset:{url:a.browser_download_url,digest:a.digest||'',size:a.size}}:null}).filter(Boolean);
  }
  const releases=async()=>({version,source,list:(await all()).map(x=>({version:x.latest,test:x.test,time:x.time,newer:x.newer}))});
  const about=i=>({version:i.version,latest:i.latest,newer:i.newer,source:i.source,notes:i.notes,repo:i.repo});
  // Runs only when the user agrees to this exact version. Nothing calls it on a timer. It only downloads and checks; apply() starts setup.
  async function install(agreed,any=false){
    if(source)throw Error('This is the folder Tandem is built from, so it does not update itself.');
    if(busy)throw Error('The update is already downloading.');
    if(ready?.version===agreed&&fs.existsSync(ready.file))return {ok:true,ready:agreed};
    busy=true;ready=null;let file='';
    try{
      const i=any?(await all()).find(x=>x.latest===agreed):await check(true);if(!i)throw Error('That version is not on GitHub.');if(!any&&!i.newer)throw Error('Tandem is up to date.');if(i.limited)throw Error(i.limited);
      if(agreed!==i.latest)throw Error('A different version is on GitHub now. Check for updates again.');
      const want=/^sha256:([\da-f]{64})$/i.exec(i.asset.digest)?.[1].toLowerCase();
      if(!want||!i.asset.url.startsWith('https://github.com/'+repo+'/releases/download/')||i.asset.size>MAX)throw Error('This release cannot be verified, so it was not installed.');
      const r=await ask(i.asset.url,15*60e3);if(!r.ok)throw Error('The download failed ('+r.status+').');
      for(const n of fs.readdirSync(tmp))if(/^tandem-update-\w{6}$/.test(n))try{fs.rmSync(path.join(tmp,n),{recursive:true,force:true})}catch{} // Earlier downloads.
      const dir=fs.mkdtempSync(path.join(tmp,'tandem-update-'));file=path.join(dir,'TandemSetup.exe');
      const hash=crypto.createHash('sha256'),out=await fs.promises.open(file,'w');let size=0;
      try{for await(const c of r.body){size+=c.length;if(size>MAX)throw Error('The download is too large.');hash.update(c);await out.writeFile(c)}}
      catch(e){throw e.code==='ENOSPC'?Error('There is not enough free space on this PC for the update.'):e}
      finally{await out.close()}
      if(hash.digest('hex')!==want)throw Error('The download did not match the published file, so it was not installed.');
      ready={version:i.latest,file};return {ok:true,ready:i.latest};
    }catch(e){if(file)fs.rmSync(path.dirname(file),{recursive:true,force:true});throw e}finally{busy=false}
  }
  // Setup closes Tandem, so it starts only while no AI is working.
  async function apply(){
    if(busy||!ready)throw Error('No update is ready.');
    if(working())return {waiting:true};
    const {file,version:v}=ready;busy=true;
    try{
      // Everything Tandem starts closes with it, and setup has to outlive Tandem, so Windows starts it instead.
      const q=s=>"'"+s.replaceAll("'","''")+"'",cmd='"'+file+'" --update --dir "'+root+'"'; // --update: the user already agreed in Tandem.
      const p=await run('powershell.exe',['-NoProfile','-NonInteractive','-Command','exit (Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine='+q(cmd)+'}).ReturnValue']);
      if(p.code)throw Error('Windows could not start the update.');
      ready=null;return {ok:true,version:v};
    }finally{busy=false}
  }
  function cancel(){if(ready&&!busy){fs.rmSync(path.dirname(ready.file),{recursive:true,force:true});ready=null}return {ok:true}}
  return {photo,releases,check:async f=>({...about(await check(f)),ready:ready?.version||''}),install,apply,cancel};
}
