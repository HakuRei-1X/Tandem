// The phone: this page describes the chats to it while a phone looks, does what the phone asks, and has the window to pair one.
(()=>{
  const T=()=>window.tandemTabs,K=()=>T().kit;let watch={on:false,chat:''},was='',wasAt=0,sending=false,st=null,dlg=null;
  const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n):s};
  // Temporary chats stay on this PC. Chats of an NDA project are left out by the server.
  const shown=()=>T().tabs().filter(t=>!t.temp&&!t.closed&&(t.msgs.length||t.queue?.length||K().runs.has(t.id)||t.id===watch.chat));
  const native=t=>[...approvals.list().filter(x=>x.source!=='discord'&&T().agentChat(x.agent)===t).map(x=>({key:'a|'+x.key,kind:x.cmd?'command':'other',by:NAMES[x.agent]||x.agent,title:x.title,text:x.details,warn:x.cmd?window.tandemHarm(x.details):'',x})),
    ...window.tandemAsks.list().filter(c=>c.send?c.chat===t.id:T().agentChat(c.agent)===t).map(c=>({key:'q|'+c.key,kind:c.kind==='plan'?'plan':'ask',by:c.model||NAMES[c.agent]||c.agent,title:c.kind==='plan'?c.title:'Question',text:c.kind==='plan'?c.plan:'',questions:c.questions,x:c}))];
  const TITLE={command:'Run this command?',edit:'Change this file?',tool:'Use this connector?'};
  function asks(t){
    const gate=K().runs.get(t.id)?.gate,l=gate?[{key:'g|'+gate.id,kind:'gate',by:'',title:gate.flow?gate.flow+' is done. Go on?':'Build this plan?',text:'',yes:gate.flow?'Go on':'Build it',no:'Cancel the work',x:gate}]:[];
    for(const m of t.msgs)for(const a of m.asks||[]){
      const key='h|'+a.run+'|'+a.id;
      if(a.kind==='tokens'){l.push({key,kind:'tokens',by:m.label,title:'This reply has used a lot of tokens',text:'You set a limit, so it is waiting.',yes:'Keep going',no:'Finish now',x:a});continue}
      const text=a.kind==='edit'?a.text+'\n\n'+(a.old!==undefined?a.old.split('\n').map(s=>'- '+s).join('\n')+'\n':'')+String(a.put??'').split('\n').map(s=>'+ '+s).join('\n'):(a.where?'In '+a.where+':\n':'')+String(a.text||'');
      l.push({key,kind:a.kind,by:m.label,title:TITLE[a.kind]||(a.kind==='web'?a.find?'Search the web for this?':'Open this web page?':'Allow this?'),text,warn:a.kind==='command'?window.tandemHarm(a.text)||(a.always?'':'This one can do lasting damage.'):'',x:a});
    }
    return [...l,...native(t)];
  }
  // What it cannot show in full it cannot allow either.
  const forPhone=a=>{const {x,...r}=a;return {...r,text:cut(a.text,20000),long:String(a.text||'').length>20000}};
  // A harmless yes/no the phone can answer on its own: not a gate, plan, question or token limit, nothing to warn about, short enough to read.
  const quick=a=>!['gate','plan','ask','tokens'].includes(a.kind)&&!a.warn&&String(a.text||'').length<=20000;
  // The window this page speaks as. It stays the same across reloads, so the phone sees one sender.
  const win=(()=>{const w=sessionStorage.getItem('phoneWin');if(w&&/^[a-z0-9]{12,}$/.test(w))return w;const s=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>(b%36).toString(36)).join('');sessionStorage.setItem('phoneWin',s);return s})();
  const MEDIA=/\.(png|jpe?g|webp|gif|mp4|webm)$/i;
  function filesOf(t,m){
    if(m.streaming||!t.cwd)return [];const l=[],add=p=>{p=p.replace(/\//g,'\\');if(!/^[a-z]:\\/i.test(p))p=t.cwd.replace(/[\\/]+$/,'')+'\\'+p.replace(/^\.?\\/,'');if(MEDIA.test(p)&&!p.includes('..')&&(p.toLowerCase()).startsWith(t.cwd.replace(/\//g,'\\').replace(/\\+$/,'').toLowerCase()+'\\')&&!l.includes(p))l.push(p)};
    if(m.doc)add(m.doc);for(const x of String(m.text||'').matchAll(/`([^`\n]{3,300})`|\]\(<?([^)>\n]{3,300})>?\)/g)){let p=x[1]||x[2];try{p=decodeURIComponent(p)}catch{}add(p.replace(/^file:\/+/i,''))}
    return l.slice(0,6);
  }
  function openChat(t){
    const r=K().runs.get(t.id),pipe=t.pipe,name=id=>K().members(t).find(m=>m.id===id)?.label||'';
    const msgs=t.msgs.filter(m=>m.text||m.streaming||m.error||m.shots?.length).slice(-40).map(m=>{const text=m.who==='you'?String(m.text||''):K().said(m);return {id:m.id,who:m.who==='you'?'you':m.event||m.who==='tandem'?'info':'ai',label:m.label||'',ai:m.who==='you'?'':ai(K().members(t).find(x=>x.id===m.who)),text:cut(text,16000),cut:text.length>16000,time:m.time||0,live:!!m.streaming,doing:m.streaming?K().doing(m).replace(/^is /,'').replace(/^./,c=>c.toUpperCase()):'',error:m.error?window.tandemGuide?.plain?.(m)||m.error:'',thumbs:(m.shots||[]).map(s=>s.thumb).filter(Boolean),files:filesOf(t,m)}});
    for(const q of t.queue||[])msgs.push({id:'w'+(q.id||msgs.length),who:'you',label:'Waiting to be sent',text:cut(q.text,4000),time:q.time||0});
    return {id:t.id,name:t.name,busy:!!r,to:K().members(t).map(m=>m.label).join(', '),stage:pipe&&(t.mode==='team'||r?.live?.setup)?pipe.stage:'',tasks:pipe&&(t.mode==='team'||r?.live?.setup)?(pipe.tasks||[]).map(x=>({title:x.title,state:x.state,by:name(x.by)})):[],asks:asks(t).map(forPhone),msgs};
  }
  // The logo of each AI, as a picture in its own colour.
  const logos={},ai=m=>{const x=m&&window.tandemAI?.of(m);if(!x)return '';if(!logos[x.id]){const d=document.createElement('div');d.innerHTML=window.tandemAI.badge(m);const s=d.querySelector('svg');if(!s)return '';s.setAttribute('xmlns','http://www.w3.org/2000/svg');s.setAttribute('width','48');s.setAttribute('height','48');s.removeAttribute('class');s.style.color='rgb('+x.rgb+')';logos[x.id]='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(s))}return x.id};
  function look(){
    const unread=K().unread,runs=K().runs;
    const chats=shown().map(t=>{const now=t.msgs.filter(m=>m.streaming),m=now.at(-1),need=runs.has(t.id)&&K().waiting(t)||asks(t).length>0,last=t.msgs.findLast(m=>m.text&&!m.event);
      return {id:t.id,cwd:t.cwd||'',project:t.cwd?t.cwd.split(/[\\/]/).filter(Boolean).pop():'',name:t.name,who:K().members(t).map(m=>m.label).join(', '),ais:[...new Set(K().members(t).map(ai).filter(Boolean))],state:need?'ask':runs.has(t.id)?'work':unread.has(t.id)?'new':'',doing:need?'Needs your OK':m?m.label+': '+K().doing(m).replace(/^is /,''):runs.has(t.id)?'Working':'',last:last?cut(String(last.text).replace(/[`*#>\n]+/g,' ').trim(),140):'',at:Math.max(t.updated||0,last?.time||0)}}).sort((a,b)=>(b.state==='ask')-(a.state==='ask')||(b.state==='work')-(a.state==='work')||b.at-a.at).slice(0,80);
    const t=watch.chat&&T().find(watch.chat);return {logos,chats,chat:watch.chat,open:t&&!t.temp&&!t.closed?openChat(t):null};
  }
  async function send(){
    if(!watch.on||!TOKEN||sending||!T()?.active&&!T()?.tabs)return;let v;try{v=look()}catch(e){console.error(e);return}
    const s=JSON.stringify(v);if(s===was&&Date.now()-wasAt<9000)return;sending=true;
    try{const d=await(await post('/phone-view',v)).json();was=s;wasAt=Date.now();if(typeof d.on==='boolean')setWatch(d)}catch{}sending=false;
  }
  function setWatch(w){const change=w.on!==watch.on||w.chat!==watch.chat;watch={on:w.on===true,chat:w.chat||''};if(change){was='';setTimeout(send,30)}}
  setInterval(send,900);
  async function run(d){
    const t=T().find(d.chat);if(!t||t.temp||t.closed)throw Error('That chat is not there any more.');
    if(d.do==='send'){if(!K().members(t).length)throw Error('Choose a model for this chat on your PC first.');const r=K().runs.get(t.id);K().send(t,d.text,r&&!r.live?.setup?true:undefined);return {}}
    if(d.do==='stop'){K().runs.get(t.id)?.stop(true);return {}}
    if(d.do==='same'){if(!K().members(t).length)throw Error('Choose a model for this chat on your PC first.');const n=K().reuseSetup(t);if(!n)throw Error('There are too many chats. Delete some on your PC first.');return {chat:n.id}}
    if(d.do!=='answer')throw Error('Unknown action.');
    const a=asks(t).find(x=>x.key===d.key);if(!a)throw Error('That question already ended.');if(d.quick&&d.yes&&!quick(a))throw Error('Open it in the app to answer.');if(d.yes&&String(a.text||'').length>20000)throw Error('This one is too long for the phone. Answer it on your PC.');
    const kind=d.key[0];
    if(kind==='g'){if(d.yes)a.x.done({ok:true});else K().runs.get(t.id)?.stop(true)}
    else if(kind==='h'){const r=await(await post('/harness',{action:'answer',run:a.x.run,id:a.x.id,say:d.yes?'once':'no'})).json();if(r.error)throw Error(r.error)}
    else if(kind==='a'){const r=await(await post('/answer',{key:a.x.key,allow:!!d.yes})).json();if(!r.ok)throw Error(r.error||'That question already ended.')}
    else if(kind==='q'){const b=a.kind==='plan'?d.yes?{approve:true}:{approve:false,feedback:d.feedback||'Change the plan.'}:d.skip?{skip:true}:{answers:d.answers};
      if(a.kind==='ask'&&!d.skip&&(d.answers.length!==a.questions.length||d.answers.some(x=>!x.trim())))throw Error('Answer every question first.');const r=await window.tandemAsks.answer(a.x.key,b);if(r?.error)throw Error(r.error)}
    return {};
  }
  async function act(d){
    if(d.win&&d.win!==win)return; // Only the window that was asked takes the job.
    const say=b=>post('/phone-done',{n:d.n,...b}).then(r=>r.json()).catch(()=>({}));
    if(!(await say({take:true})).ok)return;let r;try{r=await run(d)}catch(e){r={error:e.message}}
    // The job is done by now, so a result that did not arrive is sent again.
    for(let i=0;i<4;i++){try{await(await post('/phone-done',{n:d.n,...r})).json();break}catch{if(i<3)await new Promise(go=>setTimeout(go,1000))}}
    was='';setTimeout(send,120);
  }

  // ---------- notices: what waits or ended, told also when no phone looks ----------
  let over=new Set(),waitingEnds=[],noting=false,noted='',notedAt=0;const read=new Set(),since=new Map();
  const paired=()=>st?.on&&st.devices?.length;
  const item=(t,key,kind,quick,at)=>({key,chat:t.id,name:t.name,cwd:t.cwd||'',kind,quick,at});
  function kindOfEnd(t,live){
    const you=t.msgs.findLastIndex(m=>m.who==='you');
    if(t.loop&&!t.loop.on&&t.loop.waits&&t.loop.waits===t.msgs[you]?.id)return 'need';
    if(live?.setup){const stage=live.setup.flow?.on?t.flow?.stage:t.pipe?.stage;return stage==='failed'?'problem':stage==='done'?'done':''}
    const last=[...new Map(t.msgs.slice(you+1).filter(m=>m.who!=='you'&&!m.event).map(m=>[m.who,m])).values()];
    return last.some(m=>m.error&&m.error!=='Stopped')?'problem':last.some(m=>!m.error&&m.who!=='tandem')?'done':'';
  }
  function ended(t,r){
    if(r.stopped||t.temp||t.closed)return;const live=r.live;
    setTimeout(()=>{if(K().runs.has(t.id))return; // The next part has started.
      const kind=kindOfEnd(t,live);if(kind)waitingEnds.push(item(t,'end|'+t.id+'|'+(t.msgs.at(-1)?.id||''),kind,false,Date.now()));waitingEnds=waitingEnds.slice(-20)},1500);
  }
  async function sendNotes(){
    if(!TOKEN||noting||!T()?.tabs)return;if(!paired()){if(st)waitingEnds=[];return}
    let l;try{const open=new Set();l=shown().flatMap(t=>asks(t).map(a=>{const k=t.id+'|'+a.key;open.add(k);if(!since.has(k))since.set(k,Date.now());return item(t,a.key,'need',quick(a),since.get(k))}));for(const k of since.keys())if(!open.has(k))since.delete(k)}catch(e){console.error(e);return}
    const s=JSON.stringify(l),ends=[...waitingEnds],seen=[...read];if(s===noted&&!ends.length&&!seen.length&&Date.now()-notedAt<9000)return;noting=true;
    try{const d=await(await post('/phone-notes',{win,asks:l,ends,read:seen})).json();if(typeof d.on==='boolean'){noted=s;notedAt=Date.now();waitingEnds=waitingEnds.filter(x=>!ends.includes(x));for(const id of seen)read.delete(id);over=new Set(d.ended)}}catch{}noting=false;
  }
  setInterval(sendNotes,900);
  // A finished chat counts as read once you click or type in it, not only because it is open.
  const touched=()=>{const id=T()?.active;if(id&&over.delete(id))read.add(id)};
  addEventListener('pointerdown',touched,true);addEventListener('keydown',touched,true);

  // ---------- the window on the PC ----------
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
  async function call(b){try{const r=await(await post('/phone',b)).json();if(r.error)toast(r.error);if(r.phone)st=r.phone}catch{toast('Cannot reach Tandem.')}paint()}
  function build(){
    dlg=el('dialog');dlg.id='phoneDlg';dlg.setAttribute('aria-labelledby','phTitle');
    dlg.innerHTML='<header><h2 id="phTitle">Phone</h2><button type="button" class="cnClose" aria-label="Close"><svg class="xIcon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header><p>See your chats on your phone, send messages, stop work and answer permission questions. Your PC must be on, with Tandem open.</p><div class="phBody"></div>';
    document.body.append(dlg);$('.cnClose',dlg).onclick=()=>dlg.close();dlg.onclick=e=>{if(e.target===dlg)dlg.close()};dlg.onclose=()=>{if(st?.pairing)call({cancel:true})};
  }
  function paint(){
    if(!dlg||!st)return;const sig=JSON.stringify(st);if(dlg.sig===sig)return;dlg.sig=sig;const b=$('.phBody',dlg),out=[],any=st.mode==='anywhere';
    const btn=(text,fn,cls='btn')=>{const x=el('button',cls,text);x.type='button';x.onclick=fn;return x},row=(...x)=>{const r=el('div','phRow');r.append(...x);out.push(r);return r};
    const sw=el('label','phSw'),c=el('input');c.type='checkbox';c.checked=st.on;c.onchange=()=>call({on:c.checked});sw.append(c,'Let one paired phone use Tandem');out.push(sw);
    if(st.on){
      const seg=el('div','phSeg');seg.setAttribute('role','group');seg.setAttribute('aria-label','Where it works');for(const [m,l] of [['wifi','Home Wi-Fi'],['anywhere','Anywhere, with Tailscale']]){const x=btn(l,()=>{if(m!==st.mode)call({mode:m})},'');x.setAttribute('aria-pressed',String(st.mode===m));seg.append(x)}out.push(seg);
      out.push(el('p','phNote',any?'Tailscale is a free private network between your own devices. Nothing is opened to the internet, and the connection is encrypted.':'Works while your phone is on the same Wi-Fi. This connection is not encrypted, so use it only on a network you trust. Away from home, choose Tailscale.'));
      if(any&&!st.tailscale.ip){const l=el('ol','phSteps');for(const s of [...(st.tailscale.installed?[]:['Install Tailscale on this PC.']),'Sign in to Tailscale on this PC.','Install Tailscale on your phone and sign in with the same account.','Come back here and pair your phone.'])l.append(el('li','',s));out.push(l);if(!st.tailscale.installed)row(btn('Get Tailscale',()=>post('/openext',{target:'https://tailscale.com/download/windows'}).catch(()=>{})))}
      if(st.error)out.push(el('p','phErr',st.error));
      const p=st.pairing;
      if(p?.state==='new'){const q=el('div','phQr');q.innerHTML=p.qr;out.push(el('h3','','Scan this with the camera of your phone'),q,el('p','phNum',p.number.slice(0,4)+' '+p.number.slice(4)),el('p','phNote','Or open '+p.url.split('/pair')[0].slice(7)+' on your phone and type this number. It works once, for 3 minutes.'+(any?' Tailscale must be on, on your phone.':' If Windows asks about the firewall, allow private networks only.')));row(btn('Cancel',()=>call({cancel:true})))}
      else if(p?.state==='waiting'){out.push(el('h3','','Is this your phone?'),el('p','','Say yes only if your phone shows this number:'),el('div','phCode',p.code));row(btn('No',()=>call({reject:true})),btn('Yes, pair it',()=>call({approve:true,code:p.code}),'btn primary'))}
      else if(p?.state==='approved')out.push(el('p','','Pairing…'));
      else if(st.listening)row(btn(st.devices.length?'Pair another phone instead':'Pair a phone',()=>call({pair:true}),st.devices.length?'btn':'btn primary'));
      else if(!st.error)out.push(el('p','phNote','Starting…'));
    }
    for(const d of st.devices)row(el('span','',d.name+(st.connected?' · connected now':d.seen?' · last used '+new Date(d.seen).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):'')),btn('Remove',async()=>{if(await askUser('Remove this phone? It is disconnected at once and must be paired again.','Remove phone','Remove'))call({remove:d.id})}));
    b.replaceChildren(...out);
  }
  window.tandemPhone={show(){if(!dlg)build();paint();dlg.showModal()},set(p){const wait=p.pairing?.state==='waiting'&&st?.pairing?.state!=='waiting';st=p;paint();if(wait&&!dlg?.open){toast('A phone wants to pair.');this.show()}},watch:setWatch,ended};
  addEventListener('tandem',({detail:d})=>{if(d.t==='phone')window.tandemPhone.set(d.phone);else if(d.t==='phoneWatch')setWatch(d);else if(d.t==='phoneDo')act(d);else if(d.t==='snapshot'){if(d.phone)window.tandemPhone.set(d.phone);if(d.phoneWatch)setWatch(d.phoneWatch)}});
})();
