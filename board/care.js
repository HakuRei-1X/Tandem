'use strict';
// Safety net, backups, check-up, problem report, what's new and other versions of Tandem.
(()=>{
  const P=window.tandemPlus,{el,btn,dialog}=P,call=async(b,to='/care')=>{try{return await(await post(to,b)).json()}catch{return {error:'Cannot reach Tandem.'}}};
  const mb=n=>n>=1e9?(n/1e9).toFixed(1)+' GB':n>=1e6?Math.round(n/1e6)+' MB':Math.max(1,Math.round(n/1e3))+' KB',when=t=>new Date(t).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const row=(s,title,text,...acts)=>{const r=el('div','plRow'),w=el('span','plText');w.append(el('b','',title),el('small','',text));r.append(w,...acts);s.append(r);return r};
  async function safety(){
    const s=dialog('Safety net');s.append(el('p','plNote','With "Never ask" on, Tandem saves the project just before each risky command, such as deleting files. Undo puts the project folder back. Large files, node_modules and anything outside the project folder are not covered.'));
    const d=await call({action:'safety'});if(!d.list?.length)return s.append(el('p','plNote',d.error||'No risky command has run without asking yet.'));
    for(const x of d.list)row(s,x.command,(x.who?x.who+' · ':'')+when(x.time)+' · '+x.cwd,...(x.hash?[btn('Undo',async()=>{if(!await askUser('Every file in '+x.cwd+' goes back to how it was at '+when(x.time)+'. Later changes in that folder are taken back too. You can undo this.','Put the files back?','Put back'))return;const r=await call({action:'undo',id:x.id});toast(r.error||'The files are back.');if(r.undo)s.append(btn('Take that back',async e=>{const b=await call({action:'redo',cwd:r.cwd,hash:r.undo});toast(b.error||'Undone.');if(!b.error)e.target.remove()}))})]:[el('small','plNote','No copy')]));
  }
  const settings=()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/^(tandem|cx)/.test(k)).map(k=>[k,localStorage[k]]));
  async function backup(){
    const s=dialog('Backup'),draw=async()=>{
      const d=await call({action:'backups'});s.replaceChildren(el('p','plNote','Saves your chats, memory, skills and settings as one zip file in '+d.folder+'. API keys, sign-ins and project files are not in it. The file is not locked, so keep it private. Tandem also makes one by itself each day and keeps the last three.'));
      const go=btn('Back up now',async()=>{go.disabled=true;go.textContent='Saving…';await window.tandemTabs.flush?.();const r=await call({action:'backup',settings:settings()});toast(r.error||'Backup saved ('+mb(r.size)+').');draw()},'btn go');s.append(go);
      for(const x of d.list||[])row(s,x.name.replace(/\.zip$/,''),mb(x.size),btn('Bring back chats',async()=>{if(!await askUser('Chats that are missing here, or newer in this backup, come back. Nothing is removed.','Bring back chats?','Bring back'))return;const r=await call({action:'bring',name:x.name});if(r.error)return toast(r.error);if(r.left)toast(r.left+' chats could not come back: Tandem keeps 300 at most. Delete some, then try again.');
        const add=Object.entries(r.settings||{}).map(([k,v])=>[k.replace(/^orbitry/,'tandem'),v]).filter(([k])=>/^(tandem|cx)/.test(k)&&localStorage[k]===undefined);for(const [k,v] of add)localStorage[k]=v;toast(r.chats+(r.chats===1?' chat':' chats')+' brought back.');if(r.chats||add.length)setTimeout(()=>location.reload(),900)}));
      if(d.list?.length)s.append(btn('Open the folder',()=>post('/openext',{target:d.folder})));
    };draw();
  }
  async function checkup(){
    const s=dialog('Check-up');s.append(el('p','plNote','Looking…'));
    const [st,h,sp]=await Promise.all([call({action:'status'},'/setup'),call({action:'health'}),call({action:'space'})]);s.replaceChildren();
    const line=(ok,title,text,...a)=>row(s,(ok?'✓ ':ok===null?'– ':'! ')+title,text,...a).classList.toggle('plBad',ok===false),setup=()=>btn('Set up',()=>{s.closest('dialog').close();window.showWelcome()}),x=st.tools||st;
    const tool=(k,name,need)=>{const v=x[k];if(!v)return;line(v.installed?v.signedIn===false?false:true:need?false:null,name,!v.installed?'Not installed'+(need?'':'. Only needed if you want it'):v.signedIn===false?'Signed out':'Ready'+(v.version?' · '+v.version:''),...(!v.installed||v.signedIn===false?[setup()]:[]))};
    tool('claude','Claude Code');tool('codex','Codex');tool('omp','Tools for other models');if(x.omp?.newer)line(null,'omp '+x.omp.newer+' is out','You can try it and go back',btn('Versions',ompVersions));tool('git','Git');if(x.gh?.signedIn===false)line(null,'GitHub','Not connected. Only needed if you want it',setup());else tool('gh','GitHub');
    if(h.free!=null)line(h.free>5e9,'Free space',mb(h.free)+' free on this drive');
    const recent=h.error&&Date.now()-h.error.time<864e5;line(!recent,'Errors in Tandem',recent?'Something went wrong at '+when(h.error.time):'None in the last day',...(recent?[btn('Report',()=>report())]:[]));
    if(sp.all!=null){const old=sp.old||[],n=old.reduce((a,b)=>a+b.size,0);line(old.length?null:true,'Saved copies of your projects',mb(sp.all)+(old.length?' · '+mb(n)+' from folders that are gone or not used for 60 days':''),...(old.length?[btn('Clear old ones',async()=>{if(!await askUser('Copies used to rewind these folders are deleted for good. Your projects are not touched.\n'+old.slice(0,12).map(o=>o.cwd+' · '+mb(o.size)).join('\n')+(old.length>12?'\n… and '+(old.length-12)+' more':''),'Delete old copies?','Delete'))return;const r=await call({action:'clear',ids:old.map(o=>o.id)});toast(r.error||mb(r.freed)+' freed.');s.closest('dialog').close()})]:[]));const bin=(what,name,text,ask,size)=>size>5e7&&line(null,name,mb(size)+' · '+text,btn('Clear',async()=>{if(!await askUser(ask,'Clear '+mb(size)+'?','Clear'))return;const r=await call({action:'clean',what});toast(r.error||mb(r.freed)+' freed.');s.closest('dialog').close();checkup()}));
      bin('wall','Wallpaper copies','lighter copies of wallpapers you do not use now','Tandem makes a lighter copy again when you choose one of these wallpapers. That takes a few minutes. Your own videos are not touched.',sp.idleWall);
      bin('browser','Old browser data','from a version before the Display tab','Tandem does not use this folder any more. It can hold sign-ins of the old browser. The Display tab keeps its own.',sp.oldBrowser);
      line(true,'Other space','Chats '+mb(sp.chats)+' · pictures '+mb(sp.pictures)+' · wallpapers '+mb(sp.wallpapers))}
  }
  async function report(){
    const s=dialog('Report a problem'),h=await call({action:'health'}),f=el('form','plAdd col'),a=el('textarea'),b=el('textarea');a.rows=4;a.placeholder='What did you do, and what went wrong?';b.rows=8;b.value='Tandem '+h.version+'\nWindows '+h.windows+(h.error?'\n\nLast errors:\n'+h.error.text:'');b.setAttribute('aria-label','Details that go with it');
    s.append(el('p','plNote','Nothing is sent by itself. Names, emails and keys are taken out where Tandem finds them. Read it before you share it: a report on GitHub is public.'),f);
    const text=()=>a.value.trim()+'\n\n---\n'+b.value.trim(),bar=el('div','plBar');bar.append(btn('Copy',()=>navigator.clipboard.writeText(text()).then(()=>toast('Copied.'))),btn('Open on GitHub',async()=>{if(!a.value.trim())return a.focus();const g=await call({action:'check'},'/tandem-github'),repo=/^[\w.-]+\/[\w.-]+$/.test(g.repo||'')?g.repo:'';if(!repo)return toast(g.error||'Could not reach GitHub.');post('/openext',{target:'https://github.com/'+repo+'/issues/new?title='+encodeURIComponent(P.oneLine(a.value,80))+'&body='+encodeURIComponent(text().slice(0,5000))})},'btn go'));
    f.append(a,b,bar);f.onsubmit=e=>e.preventDefault();a.focus();
  }
  async function versions(){
    const s=dialog('Tandem versions');s.append(el('p','plNote','Looking on GitHub…'));const d=await call({action:'releases'},'/tandem-github');s.replaceChildren();if(d.error)return s.append(el('p','plNote',d.error));
    s.append(el('p','plNote','You have '+d.version+'. Going back keeps your chats and settings. Only versions published by the owner are listed, and nothing is installed unless you choose it here.'));
    for(const r of d.list)row(s,r.version+(r.test?' · test version':''),when(r.time)+(r.version===d.version?' · installed':''),...(r.version===d.version||d.source?[]:[btn(r.newer?'Install':'Go back to this',async()=>{if(!await askUser('Tandem closes and version '+r.version+' is installed.'+(r.test?' Test versions can have problems.':''),r.newer?'Install '+r.version+'?':'Go back to '+r.version+'?',r.newer?'Install':'Go back'))return;toast('Downloading…');const x=await call({action:'installVersion',version:r.version},'/tandem-github');if(x.error)return toast(x.error);window.tandemApply(r.version)})]));
    if(d.source)s.append(el('p','plNote','This is the folder Tandem is built from, so it is not replaced from here.'));
  }
  // omp runs the tools of every local and connected model. The one you have stays where it is, whatever you choose here.
  async function ompVersions(){
    const s=dialog('omp versions'),ask=b=>call(b,'/omp');let open=true,older=false;s.closest('dialog').addEventListener('close',()=>open=false,{once:true});
    const change=async(b)=>{const r=await ask(b);if(r.error)toast(r.error);else if(r.version)toast('Your models use omp '+r.version+' from their next reply.');await draw()};
    async function draw(force){
      const d=await ask({action:'list',force});if(!open)return;if(d.error)return s.replaceChildren(el('p','plNote',d.error));
      const w=d.work,going=w&&!w.done&&!w.error;s.replaceChildren(el('p','plNote',(d.version?'You use '+d.version+'. ':'')+'Tandem looks for new versions once a day and never installs one by itself. A new one is checked and tried out first. The one you have and the one before it stay on this PC, so you can go back at any time.'));
      if(going){const line=row(s,'Adding '+w.version,'',btn('Cancel',()=>ask({action:'cancel'})));line.classList.add('ompWork');follow($('small',line))}
      else if(w?.error)s.append(el('p','plNote plBad','omp '+w.version+' was not added. '+w.error));
      if(d.offline)s.append(el('p','plNote',d.offline+' You can still change between the versions on this PC.'));
      const l=d.list.filter((x,i)=>older||x.have||i<8);
      for(const x of l){
        const about=[x.time?new Date(x.time).toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'}):'',x.kind==='own'?'already on this PC':x.kind==='picked'?'the one you chose yourself':x.have?'added by Tandem':mb(x.size)+' download',x.current?'in use':x.last?'the one before':''].filter(Boolean).join(' · '),acts=[];
        if(!x.current&&!going)acts.push(btn(x.have?'Use this':'Get and use',async()=>{if(!x.have&&!await askUser('Tandem downloads omp '+x.version+' ('+mb(x.size)+') from its page on GitHub and tries it out. It is used only when everything works. The version you have now stays.','Add omp '+x.version+'?','Download'))return;await change({action:'use',id:x.id})}));
        if(x.kind==='tandem'&&!x.current&&!x.last&&!going)acts.push(btn('Remove',async()=>{if(await askUser('This frees the space of omp '+x.version+'. You can download it again later.','Remove omp '+x.version+'?','Remove'))await change({action:'remove',id:x.id})}));
        row(s,x.version||'Unknown version',about,...acts);
      }
      const bar=el('div','plBar');if(l.length<d.list.length)bar.append(btn('Show older',()=>{older=true;draw()}));bar.append(btn('Check again',()=>draw(true)));s.append(bar);
    }
    async function follow(t){
      for(;open&&t.isConnected;){const {work:w}=await ask({action:'work'});if(!open||!t.isConnected)return;if(!w||w.done||w.error){if(w?.done)toast('omp '+w.version+' works. Your models use it from their next reply.');return draw()}
        t.textContent=w.step==='trial'?'Trying it out…':mb(w.got)+' of '+mb(w.size);await new Promise(ok=>setTimeout(ok,1000))}
    }
    s.append(el('p','plNote','Looking on GitHub…'));await draw();
  }
  addEventListener('tandem',({detail:d})=>{if(d.t==='omp')toast('omp '+d.version+' is out. Tools, Tandem, omp versions shows it.')});
  async function news(always){
    const d=await call({action:'news'});if(d.error||!d.items?.length)return;const seen=localStorage.tandemNews;
    if(!always){if(d.for!==d.version||seen===d.version)return;localStorage.tandemNews=d.version;if(window.tandemTabs.tabs().some(t=>t.msgs.length))toast('Tandem '+d.version+' is here. Tools, Tandem, What is new shows the changes.');return}
    const s=dialog('What is new in '+d.for),u=el('ul','plNews');for(const i of d.items)u.append(el('li','',i));s.append(u);
  }
  P.groups[1].items.push(['safety','Safety net','Review recovery options',safety],['backup','Backup','Chats, memory and settings',backup],['checkup','Check-up','Troubleshoot and clear space',checkup],['report','Report a problem','Review before sending',report],['versions','Tandem versions','Try or restore a version',versions],['omp','omp versions','Tools of local and connected models',ompVersions],['news','What is new','Read release notes',()=>news(true)]);
  Object.assign(P,{care:{safety,backup,checkup,report,versions,ompVersions,news}});
  const t=setInterval(()=>{if(TOKEN&&window.tandemTabs){clearInterval(t);setTimeout(()=>news(),4000)}},500);
})();
