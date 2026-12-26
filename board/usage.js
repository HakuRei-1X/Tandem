// One account limit per provider. Model totals use recorded replies, including closed chats.
(()=>{
  const pane=document.querySelector('#pane-usage'),tab=document.querySelector('[data-tab=usage]');
  const num=n=>Number.isFinite(+n)&&+n>0?+n:0,fmt=n=>n.toLocaleString(),usd=n=>n===0?'$0.00':n<.0001?'< $0.0001':'$'+n.toFixed(n<.1?4:2);
  const defaults=[.40,1.60],key='tandemComparisonRates';
  let rates=new Map(),history={rows:[],chats:[]},scope='all',timer,prior='',failed=false;
  try{rates=new Map(JSON.parse(localStorage.getItem(key)||'[]'))}catch{}
  const rate=id=>{const r=rates.get(id);return Array.isArray(r)&&r.length===2&&r.every(x=>Number.isFinite(x)&&x>=0)?r:defaults};
  function collect(){
    const rows=new Map(),seen=new Set(),represented=new Set(),knownChats=new Set();
    function row(provider,id,name){
      const group=provider==='local'?'Local':provider==='cloud'?window.tandemConnect?.name(id)||'Connected':provider==='codex'?'Codex':provider==='claude'?'Claude':provider||'Other';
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
        const stamp=JSON.stringify([provider,id,m.id,m.time]);
        if(m.id&&seen.has(stamp))continue;
        if(m.id)seen.add(stamp);
        const r=row(provider,id,local?id:provider==='cloud'?id.slice(id.indexOf(':')+1):id);
        r.count++;
        if(m.use&&(num(m.use.in)||num(m.use.out))){
          r.input+=num(m.use.in);r.output+=num(m.use.out);r.about||=!!m.use.about;
        }else if(local){
          r.input+=Math.ceil((m.prompt||'').length/4);r.output+=Math.ceil((m.text||'').length/4);r.about=true;
        }
        if(local)represented.add(JSON.stringify([t.id,id]));
      }
    }
    // Older local sessions can have totals without separate input and output counts.
    for(const x of history.rows){
      if(!x.model||represented.has(JSON.stringify([x.chat,x.model])))continue;
      const r=row('local',x.model);r.count++;r.about||=!!x.estimated;
      if(num(x.inputTokens)||num(x.outputTokens)){r.input+=num(x.inputTokens);r.output+=num(x.outputTokens)}
      else r.other+=num(x.tokens);
    }
    for(const c of history.chats)if(c.model&&!knownChats.has(c.id))row('local',c.model);
    for(const x of window.tandemConnect?.models||[])row('cloud',x.model,x.label);
    return [...rows.values()].sort((a,b)=>b.input+b.output+b.other-a.input-a.output-a.other||a.name.localeCompare(b.name));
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
  const nav=make(pane,'div','ugNav');nav.role='group';nav.ariaLabel='Show usage for';
  const views=[['all','All'],['accounts','Accounts'],['local','Local']];
  for(const [id,name] of views){
    const b=button(nav,name,()=>{scope=id;body.scrollTop=0;draw(true)});
    b.dataset.scope=id;
  }
  const body=make(pane,'div','ugBody');
  const total=r=>r.input+r.output+r.other;
  const cost=r=>{const [i,o]=rate(r.id);return (r.input*i+r.output*o)/1e6};
  function label(min,fallback){
    return !min?fallback:min===10080?'Weekly':min%1440===0?min/1440+' days':min%60===0?min/60+' hours':min+' min';
  }
  function account(group,u,credit,models){
    const card=make(body,'section','ugCard'),of=r=>({provider:group==='Codex'||group==='Claude'?group.toLowerCase():'cloud',model:r?.id||''});
    // An account shows its own mark; a connection's is known from its id, before the model's name.
    logo(pair(card,group,u.plan||'','ugName'),group==='Codex'||group==='Claude'?of():{provider:'cloud',model:(models[0]?.id||'').split(':')[0]+':'},group);
    let have=false;
    for(const [k,l] of [['five','5 hours'],['week','Weekly']]){
      if(u[k]==null||!Number.isFinite(+u[k]))continue;
      const f=Math.max(0,+u[k]),reset=+u[k+'Reset'],date=reset*(reset<1e12?1000:1);
      const stale=date>0&&date<=Date.now();
      pair(card,label(u[k+'Minutes'],l),stale?'Awaiting update':Math.round(f*100)+'% used');
      if(!stale){
        const track=make(card,'div','ugTrack'),fill=make(track,'div',f>=.9?'ugHot':'');
        fill.style.width=Math.min(100,100*f)+'%';
        if(date)make(card,'small','','Resets '+new Date(date).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}));
      }
      have=true;
    }
    if(u.limited)make(card,'small','ugAlert',u.limited);
    if(u.credits!=null){pair(card,'Credits left',typeof u.credits==='number'?fmt(u.credits):u.credits);have=true}
    for(const c of credit?.rows||[]){
      pair(card,'Balance',c.currency+' '+c.total.toLocaleString(undefined,{maximumFractionDigits:4}));have=true;
      if(c.granted>0)make(card,'small','','Includes '+c.currency+' '+fmt(c.granted)+' in free credits');
    }
    if(credit?.ok===false)make(card,'small','ugAlert','Insufficient balance');
    if(!have)make(card,'small','',u.seen?'No current limits reported.':'No limits or balance reported yet.');
    if(u.seen)make(card,'small','','Updated '+new Date(u.seen).toLocaleString());
    if(models.length){
      const details=make(card,'details');details.dataset.group=group;
      make(details,'summary','',models.length+' model'+(models.length===1?'':'s')+' · saved chats');
      for(const r of models)logo(pair(details,r.name,total(r)?(r.about?'≈ ':'')+fmt(total(r))+' tokens':r.count?fmt(r.count)+' replies':'No replies'),of(r),r.name);
    }
  }
  function localCard(r){
    const card=make(body,'section','ugCard ugLocal');
    logo(pair(card,r.name,r.input+r.output?usd(cost(r)):'No split','ugName'),{provider:'local',model:r.id},r.name);
    if(total(r))pair(card,(r.about?'Approx. ':'')+'Tokens',fmt(total(r)));
    if(r.input+r.output)make(card,'small','',fmt(r.input)+' in · '+fmt(r.output)+' out');
    if(r.other||!total(r))make(card,'small','',r.other?fmt(r.other)+' tokens without a split excluded from savings.':'No token counts recorded.');
    const details=make(card,'details');details.dataset.model=r.id;
    make(details,'summary','',rates.has(r.id)?'Custom comparison rates':'Compare with GPT-4.1 mini');
    const form=make(details,'form','ugRates'),fields=rate(r.id).map((v,i)=>{
      const field=make(form,'label','',i?'Output $ / 1M':'Input $ / 1M'),input=make(field,'input');
      input.type='number';input.min=0;input.max=100000;input.step='any';input.required=true;input.value=v;return input;
    });
    const save=reset=>{
      if(reset)rates.delete(r.id);else rates.set(r.id,fields.map(f=>f.valueAsNumber));
      try{localStorage.setItem(key,JSON.stringify([...rates]))}catch{toast('Rate changed for this session only.')}
      draw(true);
    };
    make(form,'button','','Apply').type='submit';button(form,'Reset',()=>save(true));
    form.onsubmit=e=>{e.preventDefault();save(false)};
  }
  function draw(force=false){
    if(!pane.classList.contains('on')||(!force&&pane.contains(document.activeElement)&&document.activeElement.matches('input')))return;
    const rows=collect(),locals=rows.filter(r=>r.group==='Local'),groups=new Map([['Codex',[]],['Claude',[]]]);
    for(const r of rows)if(r.group!=='Local'){
      if(!groups.has(r.group))groups.set(r.group,[]);groups.get(r.group).push(r);
    }
    const accounts=[...groups].map(([name,list])=>{
      const agent=S.agents?.[name.toLowerCase()],cloud=list.find(r=>r.id.includes(':'));
      return [name,agent?.usage||{},cloud&&scope!=='local'?window.tandemConnect?.credit(cloud.id):undefined,list];
    });
    const sig=JSON.stringify([scope,accounts,locals,failed,Math.floor(Date.now()/60000)]);
    if(sig===prior&&!force)return;prior=sig;
    const opened=new Set([...body.querySelectorAll('details[open]')].map(d=>JSON.stringify(d.dataset)));
    const top=body.scrollTop;body.replaceChildren();
    for(const b of nav.children)b.ariaPressed=String(b.dataset.scope===scope);
    if(scope!=='accounts'){
      const box=make(body,'section','ugTotal');
      make(box,'small','','Estimated local savings');
      make(box,'strong','',locals.some(x=>x.input+x.output)?usd(locals.reduce((n,r)=>n+cost(r),0)):'—');
      make(box,'small','',locals.length?locals.length+' local model'+(locals.length===1?'':'s')+' · '+fmt(locals.reduce((n,r)=>n+total(r),0))+' tokens':'No local model use recorded yet.');
      if(failed)make(box,'small','ugAlert','Older activity could not be loaded. Refresh to retry.');
    }
    if(scope!=='local'){
      make(body,'p','ugNote','Limits are shared across models on the same account.');
      for(const a of accounts)account(...a);
    }
    if(scope!=='accounts'&&locals.length){
      make(body,'h3','','Local models');
      make(body,'p','ugNote','Estimated hosted cost of saved replies, before PC costs. Default per million tokens — GPT-4.1 mini, $0.40 in and $1.60 out. Change rates below each model.');
      for(const r of locals)localCard(r);
    }
    for(const el of body.querySelectorAll('details'))if(opened.has(JSON.stringify(el.dataset)))el.open=true;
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
