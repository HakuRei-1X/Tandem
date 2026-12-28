// Saved versions of a project folder, kept in ordinary Git so any other tool can use them. Nothing leaves the PC unless
// the user presses "Put on GitHub". A fork is a full copy of the project in its own folder, to try things safely.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const IGNORE='# Not saved in versions\nnode_modules/\n.venv/\nvenv/\n__pycache__/\ndist/\nbuild/\ntarget/\n.next/\n*.log\nThumbs.db\ndesktop.ini\n\n# Secrets\n.env\n.env.*\n!.env.example\n*.pem\n*.key\n*.pfx\n';
const SECRET=/(^|\/)(\.env(\.(?!example$|sample$|template$)[^/]+)?|[^/]+\.(pem|key|pfx))$/i;
const HASH=/^[0-9a-f]{40}$/,BIG=95*1048576;
const line=(s,n=100)=>String(s||'').replace(/[\r\n\t]+/g,' ').trim().slice(0,n);
const same=(a,b)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();

export function createVersions({run}){
  const queue=new Map();
  // One Git job at a time per folder.
  const lined=(cwd,fn)=>{const k=path.resolve(cwd).toLowerCase(),next=(queue.get(k)||Promise.resolve()).then(fn,fn);queue.set(k,next.catch(()=>{}));return next};
  const git=(cwd,...args)=>run('git',['-c','core.quotepath=false','-c','core.longpaths=true',...args],cwd);
  async function need(cwd,...args){const r=await git(cwd,...args);if(r.code!==0)throw Error(line(r.err||r.out||'Git could not do that.',300));return r.out}
  const cfg=async(cwd,k)=>{const r=await git(cwd,'config','--local','--get-all',k);const old=k.startsWith('tandem.')?await cfg(cwd,k.replace('tandem.','orbitry.')):[];return [...(r.code?[]:r.out.split(/\r?\n/).filter(Boolean)),...old]}; // The setting made under the name Orbitry is the newer one until it is changed here.
  function folder(cwd){
    if(typeof cwd!=='string'||!path.isAbsolute(cwd)||!fs.statSync(cwd,{throwIfNoEntry:false})?.isDirectory())throw Error('Choose a project folder for this chat first.');
    const p=path.resolve(cwd).toLowerCase(),home=os.homedir().toLowerCase();
    if(p===path.parse(p).root.toLowerCase()||home===p||home.startsWith(p+path.sep)||['documents','desktop','downloads'].some(x=>p===path.join(home,x)))throw Error('This folder is too broad. Choose the folder of one project.');
    return path.resolve(cwd);
  }
  const dirty=async cwd=>{const o=await need(cwd,'status','--porcelain','--untracked-files=all','--','.');return o?o.split(/\r?\n/).length:0};
  async function status(raw){
    const cwd=folder(raw);if((await run('git',['--version'],cwd)).code!==0)return {git:false};
    const top=await git(cwd,'rev-parse','--show-toplevel');if(top.code)return {git:true,repo:false};
    const [br,n,log,auto,from,forks,remote,ahead]=await Promise.all([git(cwd,'branch','--show-current'),dirty(cwd),git(cwd,'log','-40','--format=%H%x1f%ct%x1f%s','--','.'),cfg(cwd,'tandem.autosave'),cfg(cwd,'tandem.forkof'),cfg(cwd,'tandem.fork'),git(cwd,'remote','get-url','--push','--all','origin'),git(cwd,'rev-list','--count','@{u}..HEAD')]);
    return {git:true,repo:true,inside:same(top.out,cwd)?'':path.resolve(top.out),branch:br.out,dirty:n,auto:auto.at(-1)==='true',forkOf:from.at(-1)||'',forks:forks.filter(f=>fs.existsSync(f)),
      remote:remote.code||path.isAbsolute(remote.out.split(/\r?\n/)[0])?'':remote.out.split(/\r?\n/).filter(Boolean).map(r=>r.replace(/\/\/[^/@]*@/,'//')).join(' and '),ahead:ahead.code?null:+ahead.out,
      log:log.code?[]:log.out.split(/\r?\n/).filter(Boolean).map(l=>{const [id,t,s]=l.split('\x1f');return {id,time:+t*1000,text:s}})};
  }
  async function busyMerge(cwd){const d=await need(cwd,'rev-parse','--absolute-git-dir');for(const f of ['MERGE_HEAD','rebase-merge','rebase-apply','CHERRY_PICK_HEAD'])if(fs.existsSync(path.join(d,f)))throw Error('Git is in the middle of a merge or rebase in this folder. Finish that first.')}
  // Uses the user's own Git name; without one, commits are signed "Tandem" on this PC only.
  async function commit(cwd,msg,...extra){
    const [n,e]=await Promise.all([git(cwd,'config','user.name'),git(cwd,'config','user.email')]),who=n.out&&e.out?[]:['-c','user.name=Tandem','-c','user.email=tandem@localhost'];
    return need(cwd,...who,'commit','-q','-m',msg,...extra);
  }
  // Files GitHub would refuse (and that bloat history) stay out of versions. So do passwords and keys, also when the project has its own .gitignore.
  async function skipBig(cwd){
    const o=await git(cwd,'ls-files','--others','--exclude-standard','-z','--','.');const big=o.out.split('\0').filter(f=>f&&(SECRET.test(f)||(fs.statSync(path.join(cwd,f),{throwIfNoEntry:false})?.size||0)>BIG));
    if(big.length){const d=await need(cwd,'rev-parse','--absolute-git-dir'),pre=(await need(cwd,'rev-parse','--show-prefix'));const ex=path.join(d,'info','exclude');let have='';try{have=fs.readFileSync(ex,'utf8')}catch{}const there=new Set(have.split(/\r?\n/)),add=big.map(f=>'/'+(pre+f).replace(/([\\*?[\]!# ])/g,'\\$1')).filter(f=>!there.has(f));if(add.length){fs.mkdirSync(path.dirname(ex),{recursive:true});fs.appendFileSync(ex,'\n'+add.join('\n')+'\n')}}
    return big;
  }
  // "commit -- ." takes files as they are on disk, so what stays out has to be named again.
  const but=l=>l.map(f=>':(exclude)'+f.replace(/([\\*?[\]])/g,'\\$1'));
  async function saveNow(cwd,text){
    await busyMerge(cwd);const skipped=await skipBig(cwd);await need(cwd,'add','-A','--','.');
    // A project's own .gitignore can say that such a file belongs in (!.env). It still stays out.
    for(let i=0;i<skipped.length;i+=100)await need(cwd,'--literal-pathspecs','rm','--cached','-q','-f','--ignore-unmatch','--',...skipped.slice(i,i+100));
    // A file that is in versions already and grew too large: the versions keep the last one that fits, and the project keeps the new one.
    const grown=[];if((await git(cwd,'rev-parse','-q','--verify','HEAD')).code===0)for(const f of (await need(cwd,'diff','--cached','--name-only','--relative','--no-renames','--diff-filter=MT','-z','--','.')).split('\0').filter(Boolean))if((fs.statSync(path.join(cwd,f),{throwIfNoEntry:false})?.size||0)>BIG&&+(await git(cwd,'cat-file','-s',':./'+f)).out>BIG)grown.push(f);
    for(let i=0;i<grown.length;i+=100)await need(cwd,'--literal-pathspecs','reset','-q','--',...grown.slice(i,i+100));skipped.push(...grown);
    if((await git(cwd,'diff','--cached','--quiet','--','.')).code===0)return {ok:true,nothing:true,skipped,grown};
    await commit(cwd,line(text)||'Saved version','--','.',...but(grown));return {ok:true,skipped,grown};
  }
  const act={
    async on(cwd){
      if((await git(cwd,'rev-parse','--show-toplevel')).code){
        await need(cwd,'init','-q','-b','main');const f=path.join(cwd,'.gitignore');if(!fs.existsSync(f))fs.writeFileSync(f,IGNORE);
        await git(cwd,'config','--local','--unset-all','orbitry.autosave');await need(cwd,'config','--local','tandem.autosave','true');
      }
      const r=await saveNow(cwd,'First version');if(r.nothing&&(await git(cwd,'rev-parse','HEAD')).code)await commit(cwd,'First version','--allow-empty');return r;
    },
    save:(cwd,b)=>saveNow(cwd,b.text),
    async auto(cwd,b){if((await cfg(cwd,'tandem.autosave')).at(-1)!=='true')return {ok:true,off:true};return saveNow(cwd,b.text)},
    async setauto(cwd,b){await git(cwd,'config','--local','--unset-all','orbitry.autosave');await need(cwd,'config','--local','tandem.autosave',b.on?'true':'false');return {ok:true}},
    // Going back is itself a new version, and unsaved work is saved first, so nothing is ever lost.
    async back(cwd,b){
      if(!HASH.test(String(b.id||'')))throw Error('Unknown version.');const text=await need(cwd,'log','-1','--format=%s',b.id);
      const {grown}=await saveNow(cwd,'Before going back to: '+line(text,60));
      // A file that versions leave out, such as .env, was not saved just now. An old version that still has one must not overwrite it.
      const [had,has]=(await Promise.all([need(cwd,'ls-tree','-r','--name-only','-z',b.id,'--','.'),need(cwd,'ls-files','-z','--','.')])).map(o=>o.split('\0').filter(Boolean)),known=new Set(has),
        // Also when a file of yours sits where a folder of that version has to be.
        blocked=f=>{const l=f.split('/');for(let i=1;i<l.length;i++){const p=l.slice(0,i).join('/'),s=fs.lstatSync(path.join(cwd,p),{throwIfNoEntry:false});if(!s)return false;if(!s.isDirectory())return !known.has(p)}return fs.existsSync(path.join(cwd,f))},
        mine=[...new Set([...had.filter(f=>!known.has(f)&&blocked(f)),...grown])];
      if(mine.length>200)throw Error('Going back would overwrite '+mine.length+' files that versions leave out. Move them away first. Nothing was changed.');
      await need(cwd,'restore','--source='+b.id,'--staged','--worktree','--','.',...but(mine));
      if((await git(cwd,'diff','--cached','--quiet','--','.')).code!==0)await commit(cwd,'Back to: '+line(text,80),'--','.',...but(grown));return {ok:true,kept:mine};
    },
    async fork(cwd,b){
      const top=path.resolve(await need(cwd,'rev-parse','--show-toplevel'));if(!same(top,cwd))throw Error('This folder is part of '+top+'. Open that folder in a chat to fork it.');
      const name=line(b.name,40).replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/[. ]+$/,'');if(!name||/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name))throw Error('Give the fork a name.');
      const dir=path.join(path.dirname(cwd),path.basename(cwd)+' - '+name);if(fs.existsSync(dir))throw Error('A folder with that name already exists: '+dir);
      const {grown}=await saveNow(cwd,'Before fork: '+name);await need(cwd,'clone','-q','--no-hardlinks','--',cwd,dir);
      for(const f of grown)await fs.promises.copyFile(path.join(cwd,f),path.join(dir,f)); // Too large for versions, but the fork gets the file as it is now.
      const branch='fork/'+(name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'copy');await need(dir,'switch','-q','-c',branch);
      await need(dir,'remote','remove','origin');await need(dir,'config','--local','tandem.forkof',cwd);await need(dir,'config','--local','tandem.autosave','true');await need(cwd,'config','--local','--add','tandem.fork',dir);
      return {ok:true,cwd:dir};
    },
    // Bring a fork's work back. If both changed the same lines, everything is put back and the user is told.
    async merge(cwd,b){
      const top=path.resolve(await need(cwd,'rev-parse','--show-toplevel'));if(!same(top,cwd))throw Error('This folder is part of '+top+'. Open that folder in a chat to bring the changes there.');
      const from=(await cfg(cwd,'tandem.fork')).find(f=>f===b.from);if(!from||!fs.existsSync(from))throw Error('That fork is gone.');
      const {grown:left}=await lined(from,()=>saveNow(from,'Saved before bringing back'));await saveNow(cwd,'Before bringing back '+path.basename(from));
      await need(cwd,'fetch','-q','--no-tags',from,'HEAD');if((await git(cwd,'merge-base','--is-ancestor','FETCH_HEAD','HEAD')).code===0)return {ok:true,nothing:true,left};
      const [n]=await Promise.all([git(cwd,'config','user.name')]),who=n.out?[]:['-c','user.name=Tandem','-c','user.email=tandem@localhost'];
      const r=await git(cwd,...who,'merge','--no-ff','-q','-m','Brought back '+path.basename(from),'FETCH_HEAD');
      if(r.code!==0){const f=(await git(cwd,'diff','--name-only','--diff-filter=U')).out.split(/\r?\n/).filter(Boolean);await git(cwd,'merge','--abort');throw Error(f.length?'Both copies changed the same lines in '+f.slice(0,5).join(', ')+'. Nothing was changed here. Ask an agent to combine them.':line(r.err||r.out,300))}
      return {ok:true,left};
    },
    // The user confirms this in the app each time. New repositories are always private.
    async upload(cwd,b={}){
      const s=await status(cwd);if(s.inside)throw Error('This folder is part of '+s.inside+'. Upload it from there.');
      if(typeof b.to==='string'&&b.to!==s.remote)throw Error('This project uploads to another address now'+(s.remote?': '+s.remote:'')+'. Nothing was uploaded. Look again, then upload.');
      await saveNow(cwd,'Saved before upload');
      // Every version that goes along counts, also one whose file was deleted later.
      // What is there already is asked at the address itself, because this project may have had another one before.
      let there=null;if(s.remote)for(const u of (await git(cwd,'remote','get-url','--push','--all','origin')).out.split(/\r?\n/).filter(Boolean)){const l=await git(cwd,'ls-remote','--heads','--',u),h=l.code?[]:l.out.split(/\r?\n/).map(x=>x.slice(0,40)).filter(x=>HASH.test(x));there=there?there.filter(x=>h.includes(x)):h}
      const known=(await Promise.all((there||[]).slice(0,200).map(async h=>(await git(cwd,'cat-file','-e',h+'^{commit}')).code===0&&h))).filter(Boolean),at=await need(cwd,'rev-parse','HEAD');
      const keys=[...new Set((await need(cwd,'log','-m','--format=','--name-only','--no-renames','--diff-filter=AM','-z',at,...(known.length?['--not',...known]:[]))).split(/[\0\n]+/).filter(f=>f&&SECRET.test(f)))];if(keys.length&&(b.sure!==true||typeof b.at==='string'&&b.at!==at))return {ask:true,at,keys:keys.slice(0,8),more:Math.max(0,keys.length-8)};
      if(s.remote){
        // Always to the address in the question, whatever else this project is set to.
        const branch=(await git(cwd,'branch','--show-current')).out;if(!branch)throw Error('This project is not on a branch right now. Switch to one first.');
        const up=await git(cwd,'rev-parse','@{u}');await need(cwd,'push',...(up.code?['-u']:[]),'origin',at+':refs/heads/'+branch);return {ok:true,remote:s.remote}}
      const name=path.basename(cwd).replace(/[^\w.-]+/g,'-').replace(/^[-.]+|[-.]+$/g,'')||'project',r=await run('gh',['repo','create',name,'--private','--source',cwd,'--remote','origin','--push'],cwd);
      if(r.code!==0)throw Error(r.code===-1?'Connect GitHub in Tandem first.':line(r.err||r.out,300));
      return {ok:true,created:true,remote:(await status(cwd)).remote};
    }
  };
  return async b=>{
    const cwd=folder(b.cwd);if(b.action==='status')return lined(cwd,()=>status(cwd));
    if(!Object.hasOwn(act,b.action))throw Error('Unknown action.');
    if((await run('git',['--version'],cwd)).code!==0)throw Error('Git is not installed. Get it from git-scm.com, then try again.');
    if(b.action!=='on'&&(await git(cwd,'rev-parse','--show-toplevel')).code){if(b.action==='auto')return {ok:true,off:true};throw Error('Turn on versions first.')}
    return lined(cwd,()=>act[b.action](cwd,b));
  };
}
