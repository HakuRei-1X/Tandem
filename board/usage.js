// One account limit per provider. Model totals use recorded replies, including closed chats.
(()=>{
  const pane=document.querySelector('#pane-usage'),tab=document.querySelector('[data-tab=usage]');
  const num=n=>Number.isFinite(+n)&&+n>0?+n:0,fmt=n=>n.toLocaleString(),usd=n=>n===0?'$0.00':n<.0001?'< $0.0001':'$'+n.toFixed(n<.1?4:2);
  const defaults=[.40,1.60],key='tandemComparisonRates';
  const pending=new Map();
  let rates=new Map(),history={rows:[],chats:[]},scope='all',timer,prior='',failed=false;
  try{rates=new Map(JSON.parse(localStorage.getItem(key)||'[]'))}catch{}
  const rate=id=>{const r=rates.get(id);return Array.isArray(r)&&r.length===2&&r.every(x=>Number.isFinite(x)&&x>=0)?r:defaults};
  function collect(){
    const rows=new Map(),seen=new Set(),represented=new Set(),knownChats=new Set();
    function row(provider,id,name){
      // A custom connection may have exactly the same name as another account, or be named “Local”.
      const group=provider==='cloud'?'cloud:'+id.split(':')[0]:provider;
      const k=JSON.stringify([group,id]);
      if(!rows.has(k))rows.set(k,{group,id,name:name||id,input:0,output:0,other:0,about:false,count:0});
      return rows.get(k);
    }
    for(const t of window.tandemTabs?.tabs()||[]){
      if(t.temp)continue;
      knownChats.add(t.id);
      for(const m of t.msgs||[]){
        if(m.streaming||m.event||['you','tandem','system'].includes(m.who)||(!m.text&&!m.use))continue;
        const who=String(m.who||''),local=m.provider==='local'||/^(local|lagent)\|/.test(who)||/^local:/.test(m.model);
        const provider=local?'local':m.provider||(who.startsWith('agent:')?who.slice(6):who.split('|')[0]);
        if(!['cloud','local','codex','claude'].includes(provider))continue;
        const id=String(m.model||who.split('|')[1]||m.label||provider).replace(/^local:/,'');
        const origin=m.usageId||m.id;
        if(local)represented.add(JSON.stringify([t.id,id]));
        if(origin&&seen.has(origin))continue;
        if(origin)seen.add(origin);
        const r=row(provider,id,local?id:provider==='cloud'?id.slice(id.indexOf(':')+1):id);
        r.count++;
        if(m.use&&(num(m.use.in)||num(m.use.out))){
          r.input+=num(m.use.in);r.output+=num(m.use.out);r.about||=!!m.use.about;
        }else if(num(m.usageTotal)){
          r.other+=num(m.usageTotal);
        }else if(local){
          r.input+=Math.ceil((m.prompt||'').length/4);r.output+=Math.ceil((m.text||'').length/4);r.about=true;
        }else if(num(m.ctx?.used)){
          r.other+=num(m.ctx.used);r.about=true;
        }
      }
    }
    // Older local sessions can have totals without separate input and output counts.
    for(const x of history.rows){
      const id=String(x.model||'').replace(/^local:/,'');
      // Old activity has no message ID. Prefer saved replies for that chat and model.
      if(!id||(x.msg?seen.has(x.msg):represented.has(JSON.stringify([x.chat,id]))))continue;
      if(x.msg)seen.add(x.msg);
      const r=row('local',id);r.count++;r.about||=!!x.estimated;
      if(num(x.inputTokens)||num(x.outputTokens)){r.input+=num(x.inputTokens);r.output+=num(x.outputTokens)}
      else r.other+=num(x.tokens);
    }
    for(const c of history.chats)if(c.model&&!knownChats.has(c.id)){
      const r=row('local',String(c.model).replace(/^local:/,''));
      r.input+=num(c.inputTokens);r.output+=num(c.outputTokens);r.about=true;
    }
    for(const x of window.tandemConnect?.models||[])row('cloud',x.model,x.label);
    return [...rows.values()].sort((a,b)=>total(b)-total(a)||b.count-a.count||a.name.localeCompare(b.name));
  }
  const make=(parent,tag,cls,text)=>{
    const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;parent.append(e);return e;
  };
  // The same marks as in chats. A model without its own mark gets its first letter.
  const logo=(line,m,name)=>{
    const first=line.firstChild,s=document.createElement('span');s.className='ugLogo';s.ariaHidden='true';
    const art=window.tandemAI?.badge(m);if(art)s.innerHTML=art;else{s.textContent=(name.match(/[a-z0-9]/i)?.[0]||'?').toUpperCase();s.classList.add('ugLetter')}
    first.prepend(s);
  };
  const button=(p,label,fn)=>{const b=make(p,'button','',label);b.type='button';b.onclick=fn;return b};
  const pair=(p,label,value,cls='')=>{const line=make(p,'div','ugPair '+cls);make(line,'span','',label);make(line,'b','',value);return line};
  const title=make(pane,'header','ugPair');make(title,'h2','','Usage');
  const refresh=button(title,'Refresh',load);
  // One decision per chat. Selecting a radio is a draft until Save is pressed.
  const activeChat=()=>window.tandemTabs?.find(window.tandemTabs.active);
  const hot=button(title,'Usage backup',()=>window.openHotSwap(activeChat()));
  hot.className='ugHot';hot.setAttribute('aria-haspopup','dialog');
  function hotStatus(){
    const t=activeChat(),id=window.tandemTabs?.hotSwap.get(t);
    hot.dataset.on=String(!!id);hot.textContent='Usage backup · '+(!id?'Off':id==='auto'?'Auto':'On');
    hot.title=t?'Choose a backup for '+t.name:'Open a chat to choose a backup';
  }
  window.addEventListener('tandem-hot-swap',hotStatus);
  window.openHotSwap=t=>{
    if(!t)return toast('Open a chat to choose a backup.');
    const api=window.tandemTabs.hotSwap,{current,options,excluded,strict,busy}=api.describe(t),saved=api.get(t);
    const s=window.tandemPlus.dialog('Switch model or set a backup','ugSwap'),d=s.closest('dialog');
    d.setAttribute('aria-label','Switch model or set a backup');
    make(s,'b','ugChat','This chat · '+t.name);
    const manual=make(s,'div','ugManual');
    let from;
    if(current.length>1){
      from=make(manual,'select','ugFind');from.setAttribute('aria-label','Model to replace');
      for(const m of current)make(from,'option','',m.label).value=m.id;
    }else make(manual,'b','',current[0]?.label||'No model selected');
    const change=button(manual,current.length?'Switch now':'Choose a model',()=>{d.close();api.change(t,from?.value||current[0]?.id)});
    change.className='btn';change.disabled=busy;
    make(s,'p','plNote',busy?'You can switch models once the current reply finishes.':'Switch now changes the selection for future messages.');
    make(s,'b','','Automatic backup at a usage limit');
    make(s,'p','plNote','A backup can finish the current reply. Your selected model stays in the chat.'+(t.mode==='team'?' Team members can still cover each other when backup is off.':'')+(strict?' Only your chosen team can be used.':''));
    const group=make(s,'div','ugModes');group.role='radiogroup';group.ariaLabel='When a model runs out';
    let mode=!saved?'off':saved==='auto'?'auto':'pick',choice=mode==='pick'?saved:'';
    function radio(parent,name,value,label,detail,checked){
      const line=make(parent,'label','plRow'),input=make(line,'input'),text=make(line,'span','plText');
      input.type='radio';input.name=name;input.value=value;input.checked=checked;
      make(text,'b','',label);if(detail)make(text,'small','',detail);
      return input;
    }
    const box=make(s,'div','ugPicker'),search=make(box,'input','ugFind');
    search.type='search';search.placeholder='Find a backup model';search.ariaLabel=search.placeholder;
    const list=make(box,'div','ugChoices');list.role='radiogroup';list.ariaLabel='Backup model';
    const empty=make(box,'p','plNote','No matching models.');
    for(const m of options){
      const kind=m.kind==='agent'?'Full agent':m.provider==='local'?'Local':m.provider==='cloud'?window.tandemConnect.name(m.model):m.provider==='codex'?'Codex':'Claude';
      const input=radio(list,'backup',m.id,m.label,kind+(m.label===m.model?'':' · '+m.model),m.id===choice);
      input.onchange=()=>{choice=m.id;paint()};
    }
    search.oninput=()=>{
      for(const l of list.children)l.hidden=!l.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
      empty.hidden=!!list.querySelector('label:not([hidden])');
    };
    if(excluded.length){
      const why=make(s,'details','ugWhy');
      make(why,'summary','','Why '+excluded.length+(excluded.length===1?' model is':' models are')+' unavailable');
      const rows=make(why,'div','ugChoices');
      for(const x of excluded){
        const row=make(rows,'div','ugMissing');
        make(row,'span','',x.label);make(row,'small','',x.reason);
      }
    }
    const status=make(s,'p','plNote ugStatus');status.role='status';
    const disclosure=make(s,'p','plNote','The backup can receive the request, chat history, attachments and project context. Another provider may charge for usage. PC control never transfers.');
    const bar=make(s,'div','plBar'),save=button(bar,'Save',()=>{
      const id=mode==='off'?'':mode==='auto'?'auto':choice;
      if(!api.set(t,id))return toast('Could not save this setting.');
      d.close();toast(id?'Usage backup is on for this chat.':'Usage backup is off for this chat.');
    });
    save.className='btn go';save.dataset.save='hot';
    function paint(){
      box.hidden=mode!=='pick';disclosure.hidden=mode==='off';
      const selected=options.find(m=>m.id===choice);
      save.disabled=mode==='pick'&&!selected||mode==='auto'&&!options.length;
      status.textContent=mode==='off'?t.mode==='team'?'Only the models in this team can take over.':'No automatic switch at a usage limit.':
        !options.length?'No compatible backup. Add a model on a different account or check project permissions.':
        mode==='pick'?selected?'Backup · '+selected.label:choice?'Saved backup unavailable. Choose another or turn off automatic backup.':'Choose one backup.':
        'First available · '+options.slice(0,3).map(m=>m.label).join(', ')+(options.length>3?' and '+(options.length-3)+' more':'');
    }
    for(const [id,label,detail] of [
      ['off','Off','Keep the current model.'],
      ['auto','First available',strict?'Use a compatible member on a different account.':'Try compatible chat members, then starred models, then other configured models.'],
      ['pick','Choose a model','Only the model you select can take over.']
    ])radio(group,'hotMode',id,label,detail,id===mode).onchange=()=>{mode=id;paint()};
    search.oninput();paint();
    if(choice)list.querySelector('input:checked')?.scrollIntoView({block:'nearest'});
  };
  refresh.title='Reload saved activity and available balances. Account limits update with provider reports.';
  const nav=make(pane,'div','ugNav');nav.role='group';nav.ariaLabel='Show usage for';
  const views=[['all','All'],['accounts','Accounts'],['local','Local']];
  for(const [id,name] of views){
    const b=button(nav,name,()=>{scope=id;search.value='';body.scrollTop=0;draw(true)});
    b.dataset.scope=id;
  }
  const search=make(pane,'input','ugSearch');
  search.type='search';search.placeholder='Find a model or account';search.ariaLabel=search.placeholder;
  search.oninput=()=>{body.scrollTop=0;draw(true)};
  search.onkeydown=e=>{if(e.key==='Escape'&&search.value){e.preventDefault();e.stopPropagation();search.value='';draw(true)}};
  const body=make(pane,'div','ugBody');
  const total=r=>r.input+r.output+r.other;
  const cost=r=>{const [i,o]=rate(r.id);return (r.input*i+r.output*o)/1e6};
  function until(t){
    const minutes=Math.ceil((t-Date.now())/60000),d=Math.floor(minutes/1440),h=Math.floor(minutes%1440/60),m=minutes%60;
    return d?d+'d'+(h?' '+h+'h':''):h?h+'h'+(m?' '+m+'m':''):Math.max(1,m)+'m';
  }
  function account(group,name,u,credit,models,filter){
    const card=make(body,'section','ugCard'),cloud=group.startsWith('cloud:');
    const of=r=>({provider:cloud?'cloud':group,model:r?.id||(cloud?group.slice(6)+':':'')});
    logo(pair(card,name,u.plan||'','ugName'),of(),name);
    let have=false;
    for(const [k,l] of [['five','5 hours'],['week','Weekly']]){
      if(u[k]==null||!Number.isFinite(+u[k]))continue;
      const f=Math.max(0,+u[k]),reset=+u[k+'Reset'],date=reset*(reset<1e12?1000:1);
      const stale=date>0&&date<=Date.now();
      const used=Math.min(100,Math.round(f*100)),left=100-used;
      const label=usageWindow(u[k+'Minutes'],l);
      const line=pair(card,label,stale?'Awaiting update':used+'% used · '+left+'% left',f>=.9&&!stale?'ugAlert':'');
      if(left===0&&!stale&&f<1)line.lastChild.textContent='Over 99% used · <1% left';
      if(!stale){
        const track=make(card,'div','ugTrack'),fill=make(track,'div',f>=.9?'ugHot':'');
        fill.style.width=Math.min(100,100*f)+'%';
        track.role='meter';track.ariaLabel=name+' · '+label;
        track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(used));
        if(date){
          const reset=make(card,'small','','Resets in '+until(date)+' · '+new Date(date).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'}));
          reset.title=new Date(date).toLocaleString();
        }
      }
      have=true;
    }
    if(u.limited)make(card,'small','ugAlert',u.limited);
    if(u.credits!=null){pair(card,'Credits left',typeof u.credits==='number'?fmt(u.credits):u.credits);have=true}
    for(const c of credit?.rows||[]){
      pair(card,'Balance',c.currency+' '+c.total.toLocaleString(undefined,{maximumFractionDigits:4}));have=true;
      if(c.granted>0)make(card,'small','','Includes '+c.currency+' '+fmt(c.granted)+' in free credits');
    }
    if(credit?.weekly!=null){pair(card,'Key spend this week',usd(credit.weekly));have=true}
    if(credit?.remaining!=null){
      pair(card,'Key allowance left',usd(credit.remaining),credit.remaining<=0?'ugAlert':'');have=true;
      if(credit.period)make(card,'small','','Allowance resets '+credit.period);
    }
    // Antigravity reports its limits as text, one line each.
    for(const l of u.plan_||[]){make(card,'small','',l);have=true}
    if(credit?.ok===false)make(card,'small','ugAlert','Insufficient balance');
    if(!have)make(card,'small','',u.seen?'No current limits reported.':'No limits or balance reported yet.');
    if(u.seen)make(card,'small','','Updated '+new Date(u.seen).toLocaleString());
    if(models.length){
      const details=make(card,'details');details.dataset.group=group;
      const active=models.filter(x=>x.count).length;
      const label=models.length+(filter?' matching':'')+' model'+(models.length===1?'':'s');
      make(details,'summary','',label+(filter?'':active===models.length?' · saved chats':' · '+active+' used'));
      // Some providers list hundreds of models. Render their badges only when expanded.
      function populate(){
        if(!details.open||details.childElementCount>1)return;
        for(const r of models){
          const line=pair(details,r.name,total(r)?(r.about?'≈ ':'')+fmt(total(r))+' tokens':r.count?fmt(r.count)+(r.count===1?' reply':' replies'):'No replies');
          logo(line,of(r),r.name);
          if(r.input+r.output)make(details,'small','ugBreakdown',fmt(r.input)+' in · '+fmt(r.output)+' out');
        }
      }
      details.ontoggle=populate;
      if(filter){details.open=true;populate()}
    }
  }
  function localCard(r){
    const card=make(body,'section','ugCard ugLocal');
    logo(pair(card,r.name,r.input+r.output?usd(cost(r)):'No estimate','ugName'),{provider:'local',model:r.id},r.name);
    if(total(r))pair(card,(r.about?'Approx. ':'')+'Tokens',fmt(total(r)));
    if(r.input+r.output)make(card,'small','',fmt(r.input)+' in · '+fmt(r.output)+' out');
    if(r.other||!total(r))make(card,'small','',r.other?fmt(r.other)+' tokens excluded because the input and output counts are unknown.':'No token counts recorded.');
    const details=make(card,'details');details.dataset.model=r.id;
    make(details,'summary','',rates.has(r.id)?'Custom comparison rates':'Compare with GPT-4.1 mini');
    const form=make(details,'form','ugRates'),fields=rate(r.id).map((v,i)=>{
      const field=make(form,'label','',i?'Output $ / 1M':'Input $ / 1M'),input=make(field,'input');
      input.type='number';input.min=0;input.max=100000;input.step='any';input.required=true;input.value=pending.get(r.id)?.[i]??v;return input;
    });
    form.oninput=()=>pending.set(r.id,fields.map(x=>x.value));
    const save=reset=>{
      pending.delete(r.id);
      if(reset)rates.delete(r.id);else rates.set(r.id,fields.map(f=>f.valueAsNumber));
      try{localStorage.setItem(key,JSON.stringify([...rates]))}catch{toast('Rate changed for this session only.')}
      draw(true);
    };
    make(form,'button','','Apply').type='submit';button(form,'Reset',()=>save(true));
    form.onsubmit=e=>{e.preventDefault();save(false)};
  }
  let priorFilter=false;
  function draw(force=false){
    hotStatus();
    if(!pane.classList.contains('on')||(!force&&body.contains(document.activeElement)&&document.activeElement.matches('input')))return;
    const rows=collect(),groups=new Map([['codex',[]],['claude',[]]]);
    for(const r of rows)if(r.group!=='local'){
      if(!groups.has(r.group))groups.set(r.group,[]);groups.get(r.group).push(r);
    }
    const q=search.value.trim().toLowerCase(),match=s=>String(s).toLowerCase().includes(q);
    const find=r=>match(r.id)||match(r.name);
    const allLocals=rows.filter(r=>r.group==='local'),locals=allLocals.filter(find);
    const count=(scope==='accounts'?0:allLocals.length)+(scope==='local'?0:rows.length-allLocals.length);
    search.hidden=!q&&count<6;
    const accounts=[];
    if(scope!=='local')for(const [group,list] of groups){
      const cloud=group.startsWith('cloud:'),model=list[0]?.id;
      let name=cloud?window.tandemConnect?.name(model):group==='codex'?'Codex':'Claude';
      if(!name||name==='Cloud')name=group.slice(6)||'Connected';
      const filtered=match(name)?list:list.filter(find);
      if(q&&!match(name)&&!filtered.length)continue;
      const u=cloud?{}:S.agents?.[group]?.usage||{};
      if(group==='cloud:antigravity')u.plan_=window.tandemConnect?.plan(model)||[];
      accounts.push([group,name,u,cloud?window.tandemConnect?.credit(model,true):undefined,filtered,q]);
    }
    const sig=JSON.stringify([scope,q,accounts,locals,failed,Math.floor(Date.now()/60000)]);
    if(sig===prior&&!force)return;prior=sig;
    const opened=new Set([...body.querySelectorAll('details[open]')].map(d=>JSON.stringify(d.dataset)));
    const top=body.scrollTop;body.replaceChildren();
    for(const b of nav.children)b.ariaPressed=String(b.dataset.scope===scope);
    if(q&&!accounts.length&&(!locals.length||scope==='accounts'))make(body,'p','ugNote','No matching models or accounts.');
    if(scope!=='accounts'&&(!q||locals.length>1)){
      const box=make(body,'section','ugTotal'+(scope==='all'?' ugCompact':''));
      make(box,'small','',q?'Estimated savings for matches':'Estimated local savings');
      make(box,'strong','',locals.some(x=>x.input+x.output)?usd(locals.reduce((n,r)=>n+cost(r),0)):'—');
      make(box,'small','',locals.length?locals.length+' local model'+(locals.length===1?'':'s')+' · '+fmt(locals.reduce((n,r)=>n+total(r),0))+' tokens':'No local model use recorded yet.');
    }
    if(failed&&scope!=='accounts')make(body,'small','ugAlert','Older activity could not be loaded. Refresh to retry.');
    if(accounts.length){
      if(!q)make(body,'p','ugNote','Limits are shared by models on the same account.');
      for(const a of accounts)account(...a);
    }
    if(scope!=='accounts'&&locals.length){
      if(scope==='all'&&accounts.length)make(body,'h3','','Local models');
      const help=make(body,'details','ugHelp');help.dataset.help='rates';
      make(help,'summary','','How savings are estimated');
      make(help,'p','ugNote','Input and output tokens are priced separately. The default is GPT-4.1 mini at $0.40 per million input tokens and $1.60 per million output tokens. You can change both rates for each model.');
      make(help,'p','ugNote','This estimates the hosted cost of recorded replies before hardware and electricity costs. Counts marked approximate may use text length. Totals without a split are excluded.');
      for(const r of locals)localCard(r);
    }
    for(const el of body.querySelectorAll('details'))if((!priorFilter||el.dataset.model)&&opened.has(JSON.stringify(el.dataset)))el.open=true;
    priorFilter=!!q;
    body.scrollTop=top;
  }
  async function load(){
    if(refresh.disabled)return;
    refresh.disabled=true;draw();
    try{
      const r=await post('/activity',{action:'modelUsage'});if(!r.ok)throw Error();
      const data=await r.json();if(!Array.isArray(data.rows)||!Array.isArray(data.chats))throw Error();
      history=data;failed=false;
    }catch{failed=true}finally{refresh.disabled=false;draw()}
  }
  function sync(){
    clearInterval(timer);
    if(tab.classList.contains('on')){load();timer=setInterval(()=>{if(!document.hidden&&pane.offsetWidth)draw()},5000)}
  }
  new MutationObserver(sync).observe(tab,{attributes:true,attributeFilter:['class']});
  tab.addEventListener('click',()=>{if(pane.classList.contains('on'))sync()});
})();
