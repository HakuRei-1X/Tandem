// Antigravity (Google): its own command line program, agy, works in Tandem with the account you signed in to there. Tandem starts it unchanged
// as "agy acp" and shows what it says. It never reads or uses the sign-in: Google's terms allow this way and not that one.
// https://antigravity.google/docs/ide/extensions/acp/ and https://antigravity.google/terms/
import fs from 'node:fs';import path from 'node:path';import readline from 'node:readline';import {randomBytes} from 'node:crypto';
import {PC,isPc,pcStep} from './pc.mjs';import {isSub,subStep} from './kids.mjs';import {nda} from './nda.mjs';import {closedCall,closed} from './private.mjs';
// A project can bring its own hooks and servers for Antigravity. Those start programs without a question, so such a folder stays closed.
const BRINGS=['hooks.json','mcp_config.json'],OWN=/[\\/]\.(agents|gemini)([\\/]|$)/i;
const NOT_IN='Antigravity is not signed in. Open Connect an AI and press Sign in.';
export function createAntigravity({guardRisky=async()=>{},exe,env,spawn,kill,about,home,share}){
  const {runs,allow,inside,hidden,chatAll}=share;let known={at:0,models:[],names:{},signedIn:null},asking=null,left={at:0,lines:[]},measuring=null;
  const clean=()=>Object.fromEntries(Object.entries(env()).filter(([k])=>!/^(TANDEM_|HARNESS_|CLAUDE)|_API_KEY$|_TOKEN$/i.test(k)));
  function open(cwd,dirs=[]){
    const p=spawn(exe(),['acp',...dirs.flatMap(d=>['--add-dir',d])],{cwd,env:clean(),windowsHide:true}),waits=new Map(),on={};let n=0,dead='';
    const put=o=>{if(p.stdin.writable)p.stdin.write(JSON.stringify({jsonrpc:'2.0',...o})+'\n')},fail=m=>{dead||=m;for(const [,no] of waits.values())no(Error(m));waits.clear();on.end?.(m)};
    p.stdin.on('error',()=>{});p.stderr.resume();p.on('error',()=>fail('Could not start Antigravity.'));p.on('close',()=>fail('Antigravity stopped early.'));
    readline.createInterface({input:p.stdout}).on('line',l=>{
      let o;try{o=JSON.parse(l)}catch{return}
      if(!o.method){const w=waits.get(o.id);if(w){waits.delete(o.id);o.error?w[1](Object.assign(Error(o.error.code===-32000||/authentication required/i.test(o.error.message||'')?NOT_IN:String(o.error.message||'Antigravity error').slice(0,400)),{code:o.error.code})):w[0](o.result)}return}
      if(o.method==='session/update')return on.update?.(o.params?.update||{});
      if(o.id===undefined)return;
      if(o.method==='session/request_permission'&&on.ask)return on.ask(o.params||{}).catch(()=>false).then(yes=>{const c=o.params?.options?.find(x=>x.kind===(yes?'allow_once':'reject_once'));put({id:o.id,result:{outcome:c?{outcome:'selected',optionId:c.optionId}:{outcome:'cancelled'}}})});
      put({id:o.id,error:{code:-32601,message:'Not available.'}});
    });
    return {p,on,call:(method,params)=>new Promise((ok,no)=>{if(dead)return no(Error(dead));waits.set(++n,[ok,no]);put({id:n,method,params})}),
      hello(){return this.call('initialize',{protocolVersion:1,clientCapabilities:{fs:{readTextFile:false,writeTextFile:false},terminal:false},clientInfo:{name:'tandem',version:'1'}})}};
  }
  // Pickers can be a flat list or a list of groups.
  const choices=(r,id)=>(r?.configOptions?.find(x=>x.id===id)?.options||[]).flatMap(x=>Array.isArray(x?.options)?x.options:[x]).filter(x=>typeof x?.value==='string'&&x.value.length<=200);
  // Which models the account has, and whether it is signed in at all. Asked in the background and kept for an hour. This uses none of the plan.
  function look(now=false){
    if(!exe()){known={at:0,models:[],names:{},signedIn:null};return null}
    if(asking||Date.now()-known.at<(now?2000:36e5))return asking;
    return asking=(async()=>{let c;try{fs.mkdirSync(home,{recursive:true});c=open(home);const late=new Promise((_,no)=>setTimeout(()=>no(Error('late')),30000).unref());
      await Promise.race([c.hello(),late]);const l=choices(await Promise.race([c.call('session/new',{cwd:home,mcpServers:[]}),late]),'model').slice(0,200);
      known={at:Date.now(),models:l.map(x=>x.value),names:Object.fromEntries(l.map(x=>[x.value,String(x.name||x.value).slice(0,80)])),signedIn:true}}
      catch(e){known=e.message===NOT_IN?{at:Date.now()-33e5,models:[],names:{},signedIn:false}:{...known,at:Date.now()-33e5}}finally{if(c)kill(c.p);asking=null}})();
  }
  // What is left of the plan, in agy's own words: one line for each limit.
  function usage(){
    if(!exe()||known.signedIn!==true)return {lines:[]};if(Date.now()-left.at<60000)return {lines:left.lines};
    return measuring||=new Promise(ok=>{
      let out='',p;const end=code=>{clearTimeout(t);measuring=null;const lines=out.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g,'').split(/\r?\n/).map(l=>l.replace(/[\p{Cc}]+/gu,'  ').trim().slice(0,160)).filter(Boolean).slice(0,12);left={at:Date.now(),lines:code===0?lines:[]};ok({lines:left.lines})},t=setTimeout(()=>{if(p)kill(p);end(1)},20000);
      try{p=spawn(exe(),['usage'],{cwd:home,env:clean(),windowsHide:true,stdio:['ignore','pipe','ignore']})}catch{return end(1)}
      p.stdout.setEncoding('utf8');p.stdout.on('data',x=>{out=(out+x).slice(0,8000)});p.once('error',()=>end(1));p.once('close',end);
    });
  }
  async function manage(b){
    if(b.action==='usage')return usage();if(b.action!=='refresh')return {error:'Unknown action.'};
    if(asking)await asking;known.at=0;await look();return {ok:true};
  }
  const row=()=>({id:'antigravity',name:'Antigravity',maker:'Uses your Google account and its plan',own:true,installed:!!exe(),signedIn:exe()?known.signedIn:null,connected:!!exe()&&known.models.length>0,models:exe()?known.models:[],names:known.names,info:{},keys:'https://antigravity.google/docs/plans'});
  const status=async()=>{if(!exe())return {installed:false};await look(true);return {installed:true,signedIn:known.signedIn}};
  async function turn(b,res,json,{cwd,prompt,again,mode}){
    if(!exe())return json({error:'Antigravity is not installed. Add it in Connect an AI.'},409);
    if(!b.kid&&[...runs.values()].filter(r=>!r.kid).length>=8)return json({error:'Eight of these models are already working. Send this again when one is done.'},429);
    // It looks around and searches the web without asking first, so these folders stay closed to it.
    if(nda.find(cwd))return json({error:'This project is under NDA. Antigravity can search the web by itself, so it stays off here.'},409);
    if(closed(cwd,{search:true,strict:true}))return json({error:'This folder also holds private files. Choose a smaller project folder.'},409);
    if([cwd,...(b.more||[]).map(f=>f.path)].some(d=>BRINGS.some(n=>fs.existsSync(path.join(d,'.agents',n)))))return json({error:'This project has its own Antigravity hooks or servers (.agents folder). They start programs without asking, so Tandem does not open it with Antigravity.'},409);
    const more=b.more||[],model=String(b.model||'').replace(/^antigravity:/,'');let c;try{c=open(cwd,more.map(f=>f.path))}catch{return json({error:'Could not start Antigravity.'},500)}
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store','x-content-type-options':'nosniff'});
    const reach=mode!=='read';let link=null;if(reach||b.kids)try{link=await share.bridge?.(cwd,{kids:b.kids,links:reach})||null}catch{kill(c.p);const m='The connectors could not start. Try again.';if(!res.destroyed){res.write('data: '+JSON.stringify({error:m})+'\n\n');res.end()}return}
    const server=(name,s)=>({name,command:s.command,args:s.args,env:Object.entries(s.env).map(([name,value])=>({name,value}))}),servers=[...(link?[server('connectors',link)]:[]),...(b.pcUse?[server(PC,b.pcUse.server)]:[])];
    const key=randomBytes(24).toString('hex'),send=o=>{if(!res.writableEnded&&!res.destroyed)res.write('data: '+JSON.stringify(o)+'\n\n')};
    let heard=Date.now();const slow=setInterval(()=>{if(Date.now()-heard>40000&&!b.kids?.busy()&&![...run.gates.values()].some(g=>!g.value)){heard=Date.now();send({note:'Still waiting for Antigravity.'})}},5000);slow.unref();
    const run={kid:!!b.kid,id:randomBytes(8).toString('hex'),chat:String(b.chat||''),mode,cwd,gates:new Map(),over:false,send};link?.gated(run);b.kids?.wire({send});runs.set(key,run);send({run:run.id,...(b.before?{before:b.before}:{})});
    let said='',last='',quiet=true;const calls=new Map(),shown=new Set(),told=new Set();
    const end=o=>{if(run.over)return;b.pcUse?.flush();run.over=true;b.kids?.stop();link?.done();clearTimeout(timer);clearInterval(slow);for(const g of run.gates.values())g.done('no');runs.delete(key);if(o)send(o);res.end();kill(c.p)};
    const timer=setTimeout(()=>end({error:'Stopped after an hour.'}),36e5);timer.unref();res.once('close',()=>end());if(res.destroyed)return end();
    if(b.pcUse){b.pcUse.onShot=shot=>send({shot});b.pcUse.onStop=()=>end({error:'You stopped PC control.'})}
    c.on.end=m=>end({error:m});
    const full=(...x)=>Object.assign({},...x.map(o=>Object.fromEntries(Object.entries(o||{}).filter(([,v])=>v!==undefined&&v!==null)))); // Later reports of a call carry only what changed.
    const str=(...x)=>x.find(v=>typeof v==='string'&&v)||'';
    const facts=t=>{
      const i=t.rawInput&&typeof t.rawInput==='object'?t.rawInput:{},parts=Array.isArray(t.content)?t.content:[];
      return {i,kind:String(t.kind||''),command:str(i.command,i.CommandLine),dir:str(i.cwd,i.Cwd),url:str(i.url,i.Url),query:str(i.query,i.Query,i.pattern),diff:parts.filter(x=>x?.type==='diff'),
        files:[...new Set([...(t.locations||[]).map(x=>x?.path),...parts.map(x=>x?.path),i.path,i.filePath,i.TargetFile,i.AbsolutePath].filter(x=>typeof x==='string'&&x))].map(x=>path.resolve(cwd,x)),
        tool:str(i.ServerName)?str(i.ServerName)+'__'+str(i.ToolName):String(t.title||'')};
    };
    // One of ours: the bridge asks the user itself, so the same thing is not asked twice.
    const ours=f=>/^(connectors|(tandem|orbitry)-pc)(__|[/:._ ])/.test(f.tool.replace(/^mcp(__|[/:._ ]+)/,''));
    const home_=f=>inside(cwd,f)?cwd:more.find(x=>inside(x.path,f))?.path,may=f=>inside(cwd,f)?cwd:more.find(x=>x.edit&&inside(x.path,f))?.path,secret=(f,root)=>hidden.test(f.slice(root.length));
    c.on.ask=async({toolCall:t={}})=>{
      const id=String(t.toolCallId||randomBytes(6).toString('hex')),whole=full(calls.get(id),t),f=facts(whole);calls.set(id,whole);heard=Date.now();let ask;
      if(run.over||closedCall(f.kind,{...f.i,command:f.command||undefined,path:f.files[0]},{cwd}))return false;
      if(f.kind==='execute'){if(mode==='read'||!f.command)return false;ask={kind:'command',text:f.command,where:f.dir?path.relative(cwd,path.resolve(cwd,f.dir)):''}}
      else if(['edit','delete','move'].includes(f.kind)){
        if(!['edit','ask'].includes(mode)||!f.files.length||f.files.some(x=>{const root=may(x);return !root||secret(x,root)||OWN.test(x.slice(root.length))}))return false;
        if(mode==='edit'&&f.kind==='edit')return true;
        const d=f.diff[0]||{};ask={kind:'edit',text:(f.kind==='edit'?'':f.kind==='delete'?'Delete ':'Move ')+f.files.map(x=>path.relative(cwd,x)).join(', '),old:d.oldText||undefined,put:String(d.newText??'')};
      }else if(['read','search'].includes(f.kind))return f.files.length>0&&f.files.every(x=>{const root=home_(x);return root&&!secret(x,root)});
      else if(f.kind==='fetch')ask={kind:'web',text:(f.url||f.query||String(whole.title||'')).slice(0,500)};
      else if(ours(f))return true;
      else return false;
      if(ask.kind==='web'&&allow.free(run.chat))return true;
      if(ask.kind==='command'){if(allow.covers(cwd,ask.where,ask.text,run.chat,mode==='edit'&&{})||chatAll(run,ask.text)){await guardRisky(cwd,ask.text,b.name);return true}ask.always=allow.offer(cwd,ask.text,ask.where)}
      let done;const answer=new Promise(r=>done=r),g={ask,said:answer,done,value:null};run.gates.set(id,g);answer.then(v=>g.value=v);
      send({ask:{id,...ask}});const v=await answer;heard=Date.now();if(v==='always'&&ask.kind==='command')allow.add(cwd,ask.where,ask.text);
      return v!=='no';
    };
    const one=s=>String(s??'').replace(/\s+/g,' ').trim().slice(0,160),lines=s=>s?String(s).split('\n').length:0,NAME={execute:'Bash',read:'Read',edit:'Edit',delete:'Delete',move:'Move',search:'Grep',fetch:'WebFetch'};
    const yes=new Set(),asked=c.on.ask;c.on.ask=async o=>{const v=await asked(o);if(v&&o?.toolCall?.toolCallId)yes.add(String(o.toolCall.toolCallId));return v};
    c.on.update=u=>{
      heard=Date.now();if(quiet||run.over)return;const id=String(u.toolCallId||'');
      if(u.sessionUpdate==='agent_message_chunk'&&typeof u.content?.text==='string'){const gap=said&&last&&u.messageId&&u.messageId!==last?'\n\n':'';last=u.messageId||last;said+=gap+u.content.text;return send({delta:gap+u.content.text})}
      if(u.sessionUpdate==='agent_thought_chunk'&&u.content?.text)return send({think:u.content.text});
      if(u.sessionUpdate==='usage_update'&&u.used>0)return send({ctx:{used:u.used,size:u.size||0}});
      if(!/^tool_call/.test(u.sessionUpdate||'')||!id)return;
      const t=full(calls.get(id),u),f=facts(t),over=['completed','failed'].includes(t.status);calls.set(id,t);
      // Look only means look only. Its own settings can let it act without asking; then it is stopped here.
      if(t.status==='completed'&&!yes.has(id)&&(f.kind==='execute'?mode==='read':['edit','delete','move'].includes(f.kind)&&!['edit','ask'].includes(mode)&&f.files.some(x=>home_(x))))return end({error:'Antigravity '+(f.kind==='execute'?'ran a command':'changed a file')+' without asking, because its own settings allow it. Tandem stopped it. Check the permissions in Antigravity, or use Versions to go back.'});
      if(!shown.has(id)&&(over||f.command||f.files.length||f.url||f.query||ours(f))){
        shown.add(id);const d=f.diff[0];
        send({step:{id,...(isPc(f.tool)?pcStep(f.tool,f.i.Arguments||f.i):isSub(f.tool)?subStep(f.i.Arguments||f.i):{tool:NAME[f.kind]||one(t.title).slice(0,30)||'Tool',text:one(f.command||f.url||(f.files[0]?path.relative(cwd,f.files[0])||f.files[0]:'')||f.query||(NAME[f.kind]?t.title:'')),...(d?{add:lines(d.newText),del:lines(d.oldText)}:{})})}});
      }
      if(over&&!told.has(id)){told.add(id);send({stepDone:{id,ok:t.status==='completed'}})}
    };
    try{
      await c.hello();let sid='',got,words=about+'\n\n'+(mode==='read'?'The user lets you look only: do not edit or run anything.\n\n':'')+prompt;const old=/^[A-Za-z0-9_-]{8,80}$/.test(b.session||'')?b.session:'';
      if(old)try{got=await c.call('session/resume',{sessionId:old,cwd,mcpServers:servers});sid=old;words=again}catch(e){if(e.message===NOT_IN)throw e}
      if(!sid){got=await c.call('session/new',{cwd,mcpServers:servers});sid=got.sessionId}
      const pick=async(configId,value)=>{const set=await c.call('session/set_config_option',{sessionId:sid,configId,value});return set?.configOptions?.find(x=>x.id===configId)?.currentValue===value};
      // Always the mode that asks, whatever its own settings start with. Which of the questions you see is decided above.
      if(!await pick('mode','default'))throw Error('Antigravity could not be set to ask first, so Tandem did not start it.');
      if(!await pick('model',model))throw Error('Your Antigravity account does not have '+model+' any more. Choose another model.');
      send({session:sid});quiet=false;const r=await c.call('session/prompt',{sessionId:sid,prompt:[{type:'text',text:words}]}),n=x=>Number.isFinite(+x)&&+x>0?+x:0;
      if(n(r?.usage?.inputTokens)||n(r?.usage?.outputTokens))send({use:{in:n(r.usage.inputTokens),out:n(r.usage.outputTokens)}});
      await new Promise(r=>setTimeout(r,60));left.at=0;
      if(r?.stopReason==='refusal'&&!said.trim())throw Error('Antigravity refused this request.');
      if(r?.stopReason==='max_tokens'){send({delta:(said.trim()?'\n\n':'')+'The answer reached its length limit here. Say "continue" to get the rest.'});said+='.'}if(!said.trim())send({delta:'Done.'});end({done:true});
    }catch(e){if(e.message===NOT_IN){known={at:0,models:[],names:{},signedIn:false}}end({error:e.message})}
  }
  return {turn,look,row,manage,status};
}
