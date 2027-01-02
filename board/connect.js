// Connect an AI: add your own API key for a cloud AI. The key goes to Tandem on this PC, which encrypts it; it never comes back here.
(()=>{
  let list=[],changed=()=>{},open='',busy=false;
  const dlg=document.createElement('dialog');dlg.id='connectDlg';dlg.setAttribute('aria-labelledby','cnTitle');
  dlg.innerHTML='<header><h2 id="cnTitle">Connect an AI</h2><button type="button" class="cnClose" aria-label="Close"><svg class="xIcon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>'+
    '<h3>Your accounts</h3><div class="cnMine"><button type="button" class="cnRow" data-ai="claude"><i></i><span><b>Claude Code</b><small>Uses your Claude account</small></span><em></em></button><button type="button" class="cnRow" data-ai="codex"><i></i><span><b>Codex</b><small>Uses your ChatGPT account</small></span><em></em></button></div>'+
    '<label class="cnClaude"><input type="checkbox" id="claudeSetting"><span>Show Claude in Tandem<small>Turn this off if you do not use Claude. Its models then disappear from the lists.</small></span></label>'+
    '<h3>On this PC</h3><div class="cnHere"><button type="button" class="cnRow"><i class="xDot"></i><span><b>Local models</b><small>Free and private. Runs on your own hardware</small></span><em>Open</em></button></div>'+
    '<h3>API connections</h3><p class="cnLead">Choose a provider and enter your API key. The provider bills your account and receives your messages, including other replies in a group chat. Most of these are not tested by the maker of Tandem, so some may not work as they should.</p>'+
    '<div class="cnList"></div>'+
    '<section class="cxCx"><button type="button" class="cxCxBtn">+ Custom OpenAI-compatible endpoint…</button>'+
      '<form class="cxCxForm" hidden autocomplete="off">'+
        '<label>Name (optional)<input data-cx="name" maxlength="60" spellcheck="false" placeholder="My endpoint"></label>'+
        '<label>Server address<input data-cx="base" spellcheck="false" placeholder="http://localhost:1234/v1"></label>'+
        '<label>API key (optional)<input data-cx="key" type="password" autocomplete="new-password" maxlength="500"></label>'+
        '<label>Model (only if the server lists none)<input data-cx="model" spellcheck="false" placeholder="model-id"></label>'+
        '<p class="cnErr" role="alert" hidden></p>'+
        '<div class="cnActs"><span class="sp"></span><button type="button" class="cxCxCancel">Cancel</button><button type="submit" class="primary">Test and add</button></div>'+
      '</form></section>'+
    '<p class="cnFoot">Keys are encrypted for your Windows account and stay on this PC. <a href="https://ko-fi.com/slvhakurei" target="_blank" rel="noreferrer">Support Tandem on Ko-fi</a></p>';
  document.body.append(dlg);
  $('.cnHere .cnRow',dlg).onclick=()=>{dlg.close();window.openLocalLLM('setup')};
  const box=$('.cnList',dlg);
  // Custom OpenAI-compatible endpoint: name, address, optional key, and a model name for servers that list none.
  const cxf=$('.cxCxForm',dlg),cxb=$('.cxCxBtn',dlg),cxF=n=>$('[data-cx='+n+']',cxf);
  const cxClear=()=>{cxf.reset();$('.cnErr',cxf).hidden=true;const g=$('.primary',cxf);g.disabled=false;g.textContent='Test and add'};
  const cxShow=on=>{cxf.hidden=!on;cxb.hidden=on;if(on){cxClear();cxF('base').focus()}};
  let cxTry=0;cxb.onclick=()=>cxShow(true);
  $('.cxCxCancel',cxf).onclick=()=>{cxTry++;cxShow(false);cxb.focus()};
  cxf.onsubmit=async e=>{
    const go=$('.primary',cxf),err=$('.cnErr',cxf);e.preventDefault();if(busy){err.textContent='Tandem is still testing another connection. Try again in a moment.';err.hidden=false;return}
    const mine=++cxTry;busy=true;go.disabled=true;go.textContent='Testing…';err.hidden=true;
    try{
      await call({action:'saveCustom',name:cxF('name').value,base:cxF('base').value,key:cxF('key').value,model:cxF('model').value});
      if(mine===cxTry)cxShow(false);open='';paint();changed();toast('Custom endpoint is connected. Select it in the chat model picker.');
    }catch(x){if(mine===cxTry){err.textContent=x.message;err.hidden=false;go.disabled=false;go.textContent='Test and add'}}
    finally{busy=false}
  };
  async function call(body){const r=await post('/connect',body),d=await r.json().catch(()=>({}));if(!d.providers)throw Error(d.error||'Tandem did not answer.');if(body.action==='save'||body.action==='remove')delete credits[body.id];list=d.providers;return d}
  // Context and thinking for each model of a custom endpoint.
  const EFFORT={none:'Off',minimal:'Minimal',low:'Low',medium:'Medium',high:'High',xhigh:'Extra high',max:'Max'};
  const size=n=>n>=1048576?+(n/1048576).toFixed(1)+'M':Math.round(n/1024)+'K';
  // Automatic uses the full size the server reports. Without a report it assumes 8K.
  const autoCtx=i=>i?.ctx||8192;
  // Paid services charge for what they read, so Automatic stays moderate there. You can raise it.
  const fixedCtx=i=>Math.min(i?.ctx||32768,65536);
  // Fills a context and a thinking dropdown. Short labels are for the narrow bar above a chat.
  function options(c,t,i,s,short,auto=0){
    const steps=[4096,8192,16384,32768,65536,131072,262144,524288,1048576].filter(n=>i.ctx?n<i.ctx:n<=262144);
    if(i.ctx>=2048)steps.push(i.ctx);if(s.ctx&&!steps.includes(s.ctx))steps.push(s.ctx);
    c.replaceChildren(new Option(short?'Auto · '+size(auto||autoCtx(i)):'Automatic ('+size(autoCtx(i))+')','0'),...steps.sort((a,b)=>a-b).map(n=>new Option(size(n)+(n===i.ctx?' (maximum)':''),n)));c.value=String(s.ctx||0);
    const levels=i.efforts?.length?[...i.efforts]:['none','low','medium','high'];if(s.effort&&!levels.includes(s.effort))levels.push(s.effort);
    const name=x=>short&&x==='none'?'No thinking':EFFORT[x]||x;
    t.replaceChildren(new Option(short?(i.effort?EFFORT[i.effort]+' · default':'Default thinking'):'Default'+(i.effort?' ('+EFFORT[i.effort]+')':''),''),...levels.map(x=>new Option(name(x),x)));t.value=s.effort||'';
    if(!i.efforts?.length)t.title='This server does not say which levels it supports, so it may ignore or refuse this.';
  }
  function modelRows(host,id){
    const p=list.find(x=>x.id===id);if(!p)return;
    host.replaceChildren(...p.models.map(m=>{
      const i=p.info?.[m]||{},s=p.set?.[m]||{},el=document.createElement('div');el.className='cnModel';
      el.innerHTML='<div><b></b><small></small></div><label>Context<select data-f="ctx"></select></label><label>Thinking<select data-f="effort"></select></label>';
      $('b',el).textContent=m;$('small',el).textContent=i.ctx?'Up to '+size(i.ctx)+' context':'Context size not reported';
      const c=$('[data-f=ctx]',el),t=$('[data-f=effort]',el);options(c,t,i,s);
      c.setAttribute('aria-label','Context for '+m);t.setAttribute('aria-label','Thinking for '+m);
      c.onchange=t.onchange=async()=>{
        c.disabled=t.disabled=true;
        try{await call({action:'tune',id,model:m,ctx:+c.value,effort:t.value});changed()}catch(x){toast(x.message)}
        modelRows(host,id);
      };
      return el;
    }));
  }
  const badge=p=>window.tandemAI?.badge({provider:'cloud',model:p.id+':'})||'<i class="xDot"></i>';
  // OpenCode: its free models work right away. A key or an account adds more. OpenCode itself is a program on this PC.
  function opencode(p,error){
    const agy=p.id==='antigravity';
    const f=document.createElement('form');f.autocomplete='off';
    const again=async(b,name,fn)=>{if(busy)return;const was=b.textContent;busy=true;b.disabled=true;b.textContent=name;try{await fn()}catch(x){busy=false;return paint(x.message)}finally{busy=false;b.disabled=false;b.textContent=was}};
    const button=(t,fn,c='')=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.className=c;b.onclick=()=>fn(b);return b},note=t=>{const n=document.createElement('p');n.className='cnNote';n.textContent=t;return n},acts=(...x)=>{const d=document.createElement('div');d.className='cnActs';d.append(...x);return d},sp=()=>{const s=document.createElement('span');s.className='sp';return s};
    const err=document.createElement('p');err.className='cnErr';err.setAttribute('role','alert');err.textContent=error;err.hidden=!error;
    const look=b=>again(b,'Looking…',async()=>{await call({action:'refresh',id:p.id});paint();changed()});
    if(agy)return antigravity(p,f,{again,button,note,acts,sp,err,look});
    if(!p.installed){f.append(note('OpenCode is a free program that adds models to Tandem, some of them without a key. It opens a window that installs it with npm.'),err,acts(sp(),button('Look again',look),button('Choose opencode.exe',async b=>{const [x]=await window.tandemFiles.pick({anchor:b,title:'Choose opencode.exe',accept:'.exe'});if(x)again(b,'Checking…',async()=>{const r=await(await post('/setup',{action:'use',id:'opencode',path:x.path})).json();if(r.error)throw Error(r.error);await call({action:'refresh',id:'opencode'});paint();changed()})}),button('Install OpenCode',b=>again(b,'Opening…',async()=>{const r=await(await post('/setup',{action:'install',id:'opencode',window:true})).json();if(r.error)throw Error(r.error);if(r.page){dlg.close();post('/openext',{target:r.page,browser:true});return toast('Installing it needs Node.js. The OpenCode page shows other ways.')}toast('When that window is done, press Look again.')}),'primary')));f.onsubmit=e=>e.preventDefault();return f}
    const have=[...p.saved.map(x=>({...x,own:true})),...p.accounts.filter(a=>!p.saved.some(s=>s.id===a.id)).map(a=>({...a,name:p.services.find(s=>s.id===a.id)?.name||a.id}))];
    for(const x of have){const d=document.createElement('div'),n=p.models.filter(m=>m.startsWith(x.id+'/')).length;d.className='cnSaved';d.innerHTML='<span><b></b><small></small></span>';$('b',d).textContent=x.name;$('small',d).textContent=(x.own?'Your key':x.key?'Key saved in OpenCode':'Signed in')+' · '+n+(n===1?' model':' models');
      d.append(button(x.own?'Remove':'Sign out',async b=>{if(busy||!await askUser(x.own?'Remove your '+x.name+' key? It is deleted from this PC.':'Sign out of '+x.name+' in OpenCode? This also counts for OpenCode outside Tandem.',x.name,x.own?'Remove':'Sign out'))return;again(b,'…',async()=>{await call({action:x.own?'remove':'signout',id:'opencode',service:x.id});paint();changed()})}));f.append(d)}
    const l=document.createElement('label'),pick=document.createElement('input'),names=document.createElement('datalist'),k=document.createElement('label'),key=document.createElement('input');
    names.id='cnServices';for(const s of p.services){const o=document.createElement('option');o.value=s.name;names.append(o)}l.append('Service ('+p.services.length+' to choose from)',pick,names);pick.setAttribute('list','cnServices');pick.placeholder='Type a name, for example OpenRouter';pick.spellcheck=false;pick.value='OpenCode Zen';pick.onfocus=()=>pick.select();
    k.append('API key',key);key.type='password';key.autocomplete='new-password';key.spellcheck=false;key.maxLength=2000;key.placeholder='Paste your key';
    const which=()=>p.services.find(s=>s.name.toLowerCase()===pick.value.trim().toLowerCase()||s.id===pick.value.trim().toLowerCase()),go=button('Add key',()=>{},'primary');go.type='submit';
    f.append(l,k,note('The service you choose bills your account and reads what you send to its models.'),err,acts(button('Sign in with an account',b=>again(b,'Opening…',async()=>{const r=await(await post('/setup',{action:'login',id:'opencode',window:true})).json();if(r.error)throw Error(r.error);toast('Choose your service in the window that opened. Then press Look again.')})),button('Look again',look),sp(),go));
    f.onsubmit=async e=>{e.preventDefault();if(busy)return;const s=which();if(!s){err.textContent='Choose a service from the list.';err.hidden=false;return pick.focus()}busy=true;go.disabled=true;go.textContent='Checking…';err.hidden=true;
      try{const r=await call({action:'save',id:'opencode',service:s.id,key:key.value});key.value='';paint();changed();toast(s.name+' is added'+(r.models?' with '+r.models+' models. Find them in the chat model picker.':', but OpenCode lists no models for it yet.')+(r.tested?'':' It only checks the key when you use it.'))}catch(x){err.textContent=x.message;err.hidden=false;go.disabled=false;go.textContent='Add key';key.focus()}finally{busy=false}};
    return f;
  }
  // Antigravity: Google's own program with the user's own sign-in. Tandem only starts it.
  function antigravity(p,f,{again,button,note,acts,sp,err,look}){
    f.onsubmit=e=>e.preventDefault();
    const setup=async b=>{const r=await(await post('/setup',{...b,id:'agy'})).json();if(r.error)throw Error(r.error)};
    const pick=button('Choose agy.exe',async b=>{const [x]=await window.tandemFiles.pick({anchor:b,title:'Choose agy.exe',accept:'.exe'});if(x)again(b,'Checking…',async()=>{await setup({action:'use',path:x.path});await call({action:'refresh',id:p.id});paint();changed()})});
    const sign=(t,c)=>button(t,b=>again(b,'Opening…',async()=>{await setup({action:'login',window:true});toast('Sign in with Google in the window that opened. Then press Look again.')}),c);
    if(!p.installed)f.append(note('Antigravity is Google’s coding agent. Its free plan works here too. Tandem needs its command line program, agy, which comes apart from the desktop app. This opens a window that runs Google’s own installer.'),err,acts(sp(),button('Look again',look),pick,button('Install Antigravity',b=>again(b,'Opening…',async()=>{await setup({action:'install',window:true});toast('When that window is done, press Look again.')}),'primary')));
    else if(!p.connected)f.append(note(p.signedIn===false?'Sign in with your Google account. That happens in Google’s own program, and Tandem never sees it.':'Tandem could not read your models from Antigravity yet. Look again, or sign in.'),err,acts(sp(),button('Look again',look,p.signedIn===false?'':'primary'),sign('Sign in',p.signedIn===false?'primary':'')));
    else f.append(note(p.models.length+(p.models.length===1?' model':' models')+' from your plan. Find them in the chat model picker.'),note('Google may use what you send to improve its products. You can turn that off in Antigravity’s own settings. It can also read this project and search the web without asking.'),err,acts(sign('Use another account',''),sp(),button('Look again',look)));
    return f;
  }
  function paint(error=''){
    box.replaceChildren(...[...list].sort((a,b)=>!!b.own-!!a.own||!!b.connected-!!a.connected).map(p=>{
      const row=document.createElement('section');row.dataset.id=p.id;const on=open===p.id;
      row.innerHTML='<button type="button" class="cnRow" aria-expanded="'+on+'">'+badge(p)+'<span><b></b><small></small></span><em></em></button>';
      $('b',row).textContent=p.name;$('small',row).textContent=p.maker;
      const em=$('em',row);em.textContent=p.own&&!p.installed?'Install':p.signedIn===false?'Sign in':p.connected?'Connected · '+p.models.length+(p.models.length===1?' model':' models'):'Connect';em.dataset.on=p.connected;
      $('.cnRow',row).onclick=()=>{if(busy)return;open=on?'':p.id;paint();$(p.custom?'select':'input',box)?.focus()};
      if(on&&p.own){row.append(opencode(p,error));return row}
      if(on&&p.custom){
        // A custom endpoint: show where it points, let the key be replaced, or remove it.
        const f=document.createElement('form');f.autocomplete='off';
        f.innerHTML='<p class="cnNote"></p><div class="cnModelsTop"><b>Models</b><small role="status"></small><button type="button" class="cnRefresh">Refresh</button></div><div class="cnModels"></div>'+
          '<p class="cnNote">Context is how much of the chat Tandem sends. It does not change the size the server was started with.</p>'+
          '<label>Add a model by name (only if the server lists none)<input data-add spellcheck="false" maxlength="200" placeholder="model-id"></label><label>API key<input type="password" autocomplete="new-password" spellcheck="false" maxlength="500"></label>'+
          '<p class="cnErr" role="alert" hidden></p><div class="cnActs"><span class="sp"></span><button type="button" class="cnOff">Remove</button><button type="submit" class="primary">Test and update</button></div>';
        $('.cnNote',f).textContent=p.name+' · '+p.maker;
        const key=$('input[type=password]',f),err=$('.cnErr',f),go=$('.primary',f),rows=$('.cnModels',f),note=$('.cnModelsTop small',f),again=$('.cnRefresh',f);
        modelRows(rows,p.id);
        again.onclick=async()=>{
          if(busy)return;busy=true;again.disabled=go.disabled=true;note.textContent='Checking…';
          try{await call({action:'saveCustom',id:p.id});note.textContent='Up to date';modelRows(rows,p.id);changed()}
          catch(x){note.textContent='Showing the saved list. '+x.message}
          finally{busy=false;again.disabled=go.disabled=false}
        };
        if(!p.info||p.models.some(m=>!p.info[m]))setTimeout(()=>{if(f.isConnected)again.click()}); // Saved before Tandem kept these details.
        key.placeholder=p.hasKey?'Saved. Paste a new key to replace it':'None saved. Paste one if this endpoint needs a key';
        f.onsubmit=async e=>{
          e.preventDefault();if(busy)return;busy=true;go.disabled=true;go.textContent='Testing…';err.hidden=true;
          try{await call({action:'saveCustom',id:p.id,key:key.value,model:$('[data-add]',f).value});key.value='';open='';paint();changed();toast(p.name+' is updated.')}
          catch(x){err.textContent=x.message;err.hidden=false;go.disabled=false;go.textContent='Test and update';key.focus()}
          finally{busy=false}
        };
        $('.cnOff',f).onclick=async()=>{
          if(busy||!await askUser('Remove '+p.name+'? Its key is deleted from this PC. Chats stay, but '+p.name+' cannot answer in them.','Remove '+p.name+'?','Remove'))return;
          try{await call({action:'remove',id:p.id});open='';paint();changed()}catch(x){paint(x.message)}
        };
        row.append(f);
        return row;
      }
      if(on){
        const f=document.createElement('form');f.autocomplete='off';
        f.innerHTML='<label>API key<input type="password" autocomplete="new-password" spellcheck="false" maxlength="500"></label>'+(p.regions?'<label>'+(p.id==='glm'?'Plan':'Region')+'<select></select></label>':'')+
          '<p class="cnErr" role="alert" hidden></p><div class="cnActs"><a target="_blank" rel="noreferrer">Get a key</a><span class="sp"></span>'+(p.connected?'<button type="button" class="cnOff">Disconnect</button>':'')+'<button type="submit" class="primary"></button></div>';
        const key=$('input',f),sel=$('select',f),go=$('.primary',f),err=$('.cnErr',f);
        key.placeholder=p.connected?'Saved. Paste a new key to replace it':'Paste your '+p.name+' key';$('a',f).href=p.keys;$('a',f).onclick=()=>dlg.close(); // The page opens inside Tandem, under this dialog.
        go.textContent=p.connected?'Test and update':'Test and connect';
        if(sel){for(const [v,l] of p.regions)sel.add(new Option(l,v));sel.value=p.region||p.regions[0][0]}
        if(p.id==='sonar'){const n=document.createElement('p');n.className='cnNote';n.textContent='Testing sends one very short message, which Perplexity may charge for.';err.before(n)}
        if(error){err.textContent=error;err.hidden=false}
        f.onsubmit=async e=>{
          e.preventDefault();if(busy)return;busy=true;go.disabled=true;go.textContent='Testing…';err.hidden=true;
          try{await call({action:'save',id:p.id,key:key.value,region:sel?.value});key.value='';open='';paint();changed();toast(p.name+' is connected. Select it in the chat model picker.')}
          catch(x){err.textContent=x.message;err.hidden=false;go.disabled=false;go.textContent=p.connected?'Test and update':'Test and connect';key.focus()}
          finally{busy=false}
        };
        const off=$('.cnOff',f);if(off)off.onclick=async()=>{
          if(busy||!await askUser('Disconnect '+p.name+'? Its key is deleted from this PC. Chats stay, but '+p.name+' cannot answer in them.','Disconnect '+p.name+'?','Disconnect'))return;
          try{await call({action:'remove',id:p.id});open='';paint();changed()}catch(x){paint(x.message)}
        };
        row.append(f);
      }
      return row;
    }));
  }
    const enable=$('#claudeSetting',dlg);
    enable.onchange=()=>{
      if(!enable.checked&&(S.agents.claude?.busy||S.agents.claude?.queued)){
        enable.checked=true;toast('Finish or stop Claude before disabling it.');return;
      }
      localStorage.claudeEnabled=enable.checked?'on':'off';
      document.documentElement.classList.toggle('codexOnly',claudeOff());
      if(claudeOff())window.pcPermissions?.reset();window.dispatchEvent(new Event('tandem-providers'));
    };
  // Accounts of the makers' own programs. Set up Tandem does the finding and the signing in.
  async function mine(){for(const b of $$('.cnMine .cnRow',dlg)){const k=b.dataset.ai,em=$('em',b);$('i',b).innerHTML=icon(k);b.onclick=()=>{dlg.close();window.showWelcome()};em.textContent='Checking…';em.dataset.on=false;
    post('/setup',{action:'status',only:k}).then(r=>r.json()).then(d=>{const s=d[k];em.textContent=!s?.installed?'Set up':s.signedIn===false?'Sign in':'Ready';em.dataset.on=!!s?.installed&&s.signedIn!==false}).catch(()=>{em.textContent='Set up'})}}
  $('.cnClose',dlg).onclick=()=>dlg.close();
  dlg.onclose=()=>{open='';box.replaceChildren();cxShow(false);cxClear()}; // Leaves no typed key behind.
  const credits={};
  window.tandemConnect={
    // Members for the picker: provider "cloud", model "<connection>:<model id>".
    get models(){return list.filter(p=>p.connected).flatMap(p=>p.models.map(id=>({id:'cloud|'+p.id+':'+id,kind:'model',provider:'cloud',model:p.id+':'+id,label:p.names?.[id]||id.split('/').pop(),hint:p.name})))},
    // How much chat to send a connected model, in tokens.
    context(model){const at=String(model).indexOf(':'),p=list.find(p=>p.id===String(model).slice(0,at)),m=String(model).slice(at+1);return !p||p.own?0:p.set?.[m]?.ctx||(p.custom?autoCtx(p.info?.[m]):fixedCtx(p.info?.[m]))},
    // How much a model can read at once, as far as its service says. 0 when unknown.
    size(model){const at=String(model).indexOf(':'),p=list.find(p=>p.id===String(model).slice(0,at)),m=String(model).slice(at+1);return p?.custom?this.context(model):p?.info?.[m]?.ctx||0},
    name:model=>list.find(p=>p.id===String(model).split(':')[0])?.name||'Cloud',
    set onchange(f){changed=f},
    // The connection behind a member, for the bar above its chat. Null for OpenCode and Antigravity, which manage their own.
    endpoint(model){const at=String(model).indexOf(':'),p=list.find(p=>p.id===String(model).slice(0,at)),m=String(model).slice(at+1);return p&&!p.own?{id:p.id,as:p.as,custom:!!p.custom,name:p.name,model:m,auto:p.custom?0:fixedCtx(p.info?.[m]),models:p.models,info:p.info?.[m]||{},set:p.set?.[m]||{}}:null},
    options,
    // Money left on the account behind a model: undefined when its service does not tell, null while unknown. Asks again when older than 20 seconds.
    // Reading the backup picker must never make requests to other accounts.
    knownEmpty(model){
      const c=credits[String(model).split(':')[0]];
      if(!c?.v||Date.now()-c.at>20000)return false;
      return c.v.ok===false||c.v.remaining!=null&&c.v.remaining<=0;
    },
    credit(model,usage=false){
      const id=String(model).split(':')[0];
      if(!['deepseek','kimi'].includes(id)&&!(usage&&id==='openrouter'))return undefined;
      if(!list.some(p=>p.id===id&&p.connected))return undefined;
      const c=credits[id]||={at:0,v:null};
      if(Date.now()-c.at>20000){
        c.at=Date.now();
        post('/connect',{action:'credit',id}).then(r=>r.json()).then(d=>d.credit||null,()=>null).then(v=>{
          if(credits[id]!==c||JSON.stringify(v)===JSON.stringify(c.v))return;
          c.v=v;changed();
        });
      }
      return c.v;
    },
    // What is left of the plan, in the program's own words. Asks again when older than a minute.
    plan(model){
      if(String(model).split(':')[0]!=='antigravity'||!list.some(p=>p.id==='antigravity'&&p.connected))return [];const c=credits.antigravity||={at:0,v:[]};
      if(Date.now()-c.at>60000){c.at=Date.now();post('/connect',{action:'usage',id:'antigravity'}).then(r=>r.json()).then(d=>{if(Array.isArray(d.lines)&&JSON.stringify(d.lines)!==JSON.stringify(c.v)){c.v=d.lines;changed()}}).catch(()=>{})}
      return c.v;
    },
    async tune(model,ctx,effort){const e=this.endpoint(model);try{await call({action:'tune',id:e.id,model:e.model,ctx,effort})}catch(x){toast(x.message)}changed()},
    async load(){
      try{await call({action:'list'});changed();if(list.some(p=>p.own&&p.installed&&!p.connected))await call({action:'list',wait:true})}catch{return}changed();
      // Endpoints saved before Tandem kept context and thinking details: ask the server once, quietly.
      for(const p of list.filter(p=>p.custom&&p.models.some(m=>!p.info?.[m])))try{await call({action:'saveCustom',id:p.id});changed()}catch{}
    },
    async show(mode){enable.checked=!claudeOff();try{await call({action:'list'})}catch(e){return toast(e.message)}open=list.some(p=>p.id===mode)?mode:'';paint();if(mode==='custom')cxShow(true);dlg.showModal();mine();if(open)[...box.children].find(r=>r.dataset.id===open)?.scrollIntoView({block:'center'})}
  };
})();
