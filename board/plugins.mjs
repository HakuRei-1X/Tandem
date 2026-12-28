// Adding, removing and switching plugins, through the programs they belong to: Codex's own app interface and Claude Code's plugin command.
// Tandem never edits their settings itself. Both are only started when you open Plugins or change something.
import {fileArt,webArt,catalog,enrich,nice} from './library.mjs';
const ID=/^[\w.-]{1,120}@[\w.-]{1,80}$/,HOUR=3600000;
const clean=(x,n)=>{const s=typeof x==='string'?x.replace(/\s+/g,' ').trim():'';return s.length>n?n>=240?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s.slice(0,n):s};
const why=e=>clean(String(e?.message||e),300)||'It did not work.';
export function createPlugins({spawn,kill,cfg,env,cwd}){
  let line=Promise.resolve(),more=null,moreAt=0,going=null;const offers=new Map();
  // One at a time, so two changes never write the same settings file together.
  const queue=f=>{const p=line.then(f,f);line=p.catch(()=>{});return p};
  function codex(work,ms){return new Promise((yes,no)=>{
    let p,buf='',id=0,over=false;const wait=new Map(),end=(f,x)=>{if(over)return;over=true;clearTimeout(t);try{kill(p)}catch{}f(x)};
    const t=setTimeout(()=>end(no,Error('Codex took too long to answer.')),ms);
    try{p=spawn(cfg().codex_exe,['app-server'],{cwd,env:env(),windowsHide:true,stdio:['pipe','pipe','ignore']})}catch{clearTimeout(t);return no(Error('Codex could not start.'))}
    p.on('error',()=>end(no,Error('Codex could not start.')));p.on('exit',()=>end(no,Error('Codex stopped.')));p.stdin.on('error',()=>{});p.stdout.setEncoding('utf8');
    p.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i);buf=buf.slice(i+1);try{const j=JSON.parse(l),w=wait.get(j.id);if(w){wait.delete(j.id);j.error?w[1](Error(clean(j.error.message,300))):w[0](j.result||{})}}catch{}}});
    const call=(method,params)=>new Promise((a,b)=>{const n=++id;wait.set(n,[a,b]);p.stdin.write(JSON.stringify({id:n,method,params})+'\n')});
    (async()=>{await call('initialize',{clientInfo:{name:'tandem',title:'Tandem',version:'1'},capabilities:{experimentalApi:true}});p.stdin.write('{"method":"initialized"}\n');return work(call)})().then(x=>end(yes,x),e=>end(no,e));
  })}
  function claude(args,ms){return new Promise((yes,no)=>{
    let p,out='',err='';const t=setTimeout(()=>{try{kill(p)}catch{}no(Error('Claude Code took too long to answer.'))},ms);
    try{p=spawn(cfg().claude_exe,['plugin',...args],{cwd,env:env(),windowsHide:true,stdio:['ignore','pipe','pipe']})}catch{clearTimeout(t);return no(Error('Claude Code could not start.'))}
    p.stdout.setEncoding('utf8').on('data',d=>{if(out.length<3e7)out+=d});p.stderr.setEncoding('utf8').on('data',d=>err=(err+d).slice(-2000));
    p.on('error',()=>{clearTimeout(t);no(Error('Claude Code could not start.'))});p.on('close',c=>{clearTimeout(t);c?no(Error(clean((err||out).replace(/\x1b\[[\d;]*m/g,''),300)||'Claude Code said no.')):yes(out)});
  })}
  // What Codex knows about its installed plugins: names and pictures that are not on this PC, and which ones are off.
  const known=()=>queue(()=>codex(c=>c('plugin/installed',{}),15000)).then(r=>enrich((r.marketplaces||[]).flatMap(m=>m.plugins||[]).filter(p=>p.installed&&ID.test(p.id)).map(p=>({id:p.id,on:p.enabled!==false,title:clean(p.interface?.displayName,80),image:webArt(p.interface?.logoUrlDark||p.interface?.logoUrl||p.interface?.composerIconUrl)}))));
  // The models of this account, for a new sign-in that has not used Codex yet.
  const models=()=>queue(()=>codex(c=>c('model/list',{}),20000)).then(r=>(r.data||[]).filter(m=>!m.hidden&&typeof (m.model||m.id)==='string').map(m=>({id:clean(m.model||m.id,100),label:clean(m.displayName,100)||clean(m.model||m.id,100),efforts:(m.supportedReasoningEfforts||[]).map(e=>clean(e.reasoningEffort||e,20)).filter(Boolean)})));
  // How much of the limits is used. Free: Codex asks its own server, no model runs.
  const limits=()=>queue(()=>codex(c=>c('account/rateLimits/read'),20000));
  async function look(){
    const rows=[],fails=[],found=new Map();
    const add=x=>{found.set(x.agents[0]+':'+x.id,x);const {at,...show}=x;rows.push(show)};
    await Promise.all([queue(()=>codex(c=>c('plugin/list',{marketplaceKinds:['local']}),20000)).then(async r=>{for(const m of r.marketplaces||[])for(const p of m.plugins||[]){
      if(p.installed||p.installPolicy!=='AVAILABLE'||p.availability!=='AVAILABLE'||!ID.test(p.id))continue;const u=p.interface||{},root=p.source?.path;
      add({id:p.id,agents:['codex'],name:clean(p.name,120),title:clean(u.displayName,80)||nice(clean(p.name,80)),description:clean(u.shortDescription||u.longDescription,240),long:clean(u.longDescription,900),publisher:clean(u.developerName,80),category:clean(u.category,40),image:(root&&await fileArt(root,u.logo||u.composerIcon))||webArt(u.logoUrlDark||u.logoUrl),from:clean(m.interface?.displayName,80)||clean(m.name,80),at:{marketplacePath:m.path||undefined,remoteMarketplaceName:m.path?undefined:m.name,pluginName:p.name}});
    }}).catch(e=>fails.push('Codex: '+why(e))),
    claude(['list','--available','--json'],40000).then(s=>{const j=JSON.parse(s),have=new Set((j.installed||[]).map(x=>String(x.id).split('@')[0]));
      // Thousands are listed. The official ones and the most used of the rest are plenty to look through.
      const all=(j.available||[]).filter(p=>ID.test(p.pluginId)&&!have.has(p.name)).sort((a,b)=>(b.installCount||0)-(a.installCount||0)),own=p=>p.marketplaceName==='claude-plugins-official',names=new Set();
      for(const p of [...all.filter(own),...all.filter(p=>!own(p)).slice(0,700)]){if(names.has(p.name))continue;names.add(p.name);const src=p.source?.url||p.source?.repo||'';add({id:p.pluginId,agents:['claude'],name:clean(p.name,120),title:clean(p.displayName,80)||nice(clean(p.name,80)),description:clean(p.description,240),long:p.description?.length>240?clean(p.description,900):undefined,publisher:clean(p.author?.name,80),category:clean(p.category,40),installs:p.installCount||0,from:own(p)?'Claude official':'Claude directory',source:/^https:\/\//.test(src)?clean(src,200):''})}
    }).catch(e=>fails.push('Claude Code: '+why(e)))]);
    // Without an answer the last list stays, and what is in it can still be added.
    for(const [a,name] of [['codex','Codex: '],['claude','Claude Code: ']])if(fails.some(f=>f.startsWith(name)))for(const [k,v] of offers)if(k.startsWith(a+':')){found.set(k,v);const {at,...show}=v;rows.push(show)}
    if(rows.length){offers.clear();for(const [k,v] of found)offers.set(k,v);more={list:rows,fails};moreAt=Date.now()}return {list:rows,fails};
  }
  async function act(b){
    if(b.action==='known'){await known();return {ok:true}}
    if(b.action==='more')return more&&!b.fresh&&Date.now()-moreAt<HOUR?more:going||=look().finally(()=>going=null);
    const agent=b.agent,id=String(b.id||'');if(!['codex','claude'].includes(agent)||!ID.test(id))throw Error('Unknown plugin.');
    let open=[];
    if(b.action==='add'){
      const x=offers.get(agent+':'+id);if(!x)throw Error('Look for plugins again, then add it.');
      if(agent==='codex'){const r=await queue(()=>codex(c=>c('plugin/install',x.at),120000));open=(r.appsNeedingAuth||[]).filter(a=>/^https:\/\/(chatgpt\.com|[\w.-]+\.openai\.com)\//.test(a.installUrl||'')).map(a=>({name:clean(a.name,80),url:a.installUrl}))}
      else await queue(()=>claude(['install',id,'--scope','user'],180000));
      offers.delete(agent+':'+id);more&&(more.list=more.list.filter(y=>!(y.id===id&&y.agents[0]===agent)));
    }else{
      const has=(await catalog()).find(i=>i.kind==='Plugin'&&i.ids?.[agent]===id);if(!has)throw Error('That plugin is not installed any more.');
      if(agent==='claude'&&has.account)throw Error('This one comes from your Claude account. Change it at claude.ai.');
      if(b.action==='remove'){if(agent==='codex')await queue(()=>codex(c=>c('plugin/uninstall',{pluginId:id}),60000));else await queue(()=>claude(['uninstall',id],60000));moreAt=0}
      else if(b.action==='power'&&typeof b.on==='boolean'){if(agent==='codex')await queue(()=>codex(c=>c('config/value/write',{keyPath:'plugins."'+id+'".enabled',value:b.on,mergeStrategy:'upsert'}),20000));else await queue(()=>claude([b.on?'enable':'disable',id],60000))}
      else throw Error('Unknown action.');
    }
    if(agent==='codex')await known().catch(()=>{});await catalog(undefined,true);return {ok:true,open};
  }
  return {models,limits,handle:b=>act(b).catch(e=>({error:why(e)}))};
}
