'use strict';
// Extra tools around the chat: pinned rules, to-do, saved prompts, side questions, search, send later, notifications, limits.
(()=>{
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;if(tag==='button')e.type='button';return e};
  const read=(k,d)=>{try{return JSON.parse(localStorage[k]||'null')??d}catch{return d}},save=(k,v)=>{localStorage[k]=JSON.stringify(v)};
  const K=()=>window.tandemTabs.kit,T=()=>window.tandemTabs,cur=()=>T().find(T().active),flag=(k,d='on')=>(localStorage[k]??d)==='on';
  const hhmm=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),day=t=>new Date(t).toLocaleDateString([],{day:'numeric',month:'short'});
  const oneLine=(s,n=140)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
  function dialog(title,cls=''){
    const d=el('dialog','plDlg '+cls),h=el('header'),x=el('button','btn','Close'),s=el('section');h.append(el('strong','',title),x);d.append(h,s);x.onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal();return s;
  }
  const btn=(text,fn,cls='btn')=>{const b=el('button',cls,text);b.onclick=fn;return b};
  const shut=s=>s.closest('dialog')?.close();

  // ---------- pinned rules ----------
  function pin(t,text){
    text=String(text||'').trim().slice(0,1000);if(!text)return;t.rules||=[];
    if(t.rules.includes(text))return toast('That rule is pinned already.');if(t.rules.length>=20)return toast('20 rules at most. Remove one first.');
    t.rules.push(text);T().persist(t);T().paint();toast('Pinned. Every model in this chat gets this rule with each message.');
  }
  function rules(t){
    const s=dialog('Pinned rules'),draw=()=>{
      s.replaceChildren(el('p','plNote','Every model in this chat gets these with each message, also after a fresh start.'));
      for(const r of t.rules||[]){const row=el('div','plRow');row.append(el('span','plText',r),btn('Remove',()=>{t.rules=t.rules.filter(x=>x!==r);T().persist(t);T().paint();draw()}));s.append(row)}
      const f=el('form','plAdd'),i=el('input');i.placeholder='For example: always ask before deleting files';i.maxLength=1000;const go=el('button','btn','Pin');go.type='submit';f.append(i,go);f.onsubmit=e=>{e.preventDefault();if(i.value.trim()){pin(t,i.value);draw()}};s.append(f);i.focus();
    };draw();
  }

  // ---------- to-do ----------
  const todo=(t,text)=>{t.todos||=[];if(t.todos.length>=100)return toast('100 at most. Finish some first.');t.todos.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),text:oneLine(text,300),done:false});T().persist(t);T().paint()};
  function todos(t){
    const s=dialog('To-do'),draw=()=>{
      s.replaceChildren();const all=T().tabs().filter(x=>x===t||x.todos?.some(i=>!i.done)).sort((a,b)=>(b===t)-(a===t));
      for(const c of all){
        s.append(el('h4','',c===t?'This chat':c.name));if(!c.todos?.length)s.append(el('p','plNote','Nothing yet. Add one below, or select To-do under a message.'));
        for(const i of c.todos||[]){
          const row=el('label','plRow'),box=el('input');box.type='checkbox';box.checked=i.done;box.onchange=()=>{i.done=box.checked;T().persist(c);T().paint();draw()};
          const x=el('span','plText'+(i.done?' done':''),i.text);row.append(box,x);
          if(!i.done&&c===t)row.append(btn('Ask',e=>{e.preventDefault();shut(s);put(i.text)}));
          row.append(btn('Remove',e=>{e.preventDefault();c.todos=c.todos.filter(y=>y!==i);T().persist(c);T().paint();draw()}));s.append(row);
        }
      }
      const f=el('form','plAdd'),i=el('input');i.placeholder='Add something to do';i.maxLength=300;const go=el('button','btn','Add');go.type='submit';f.append(i,go);f.onsubmit=e=>{e.preventDefault();if(i.value.trim()){todo(t,i.value);draw()}};s.append(f);i.focus();
    };draw();
  }
  function put(text){const b=T().box;b.value=(b.value.trim()?b.value.trimEnd()+'\n':'')+text;b.dispatchEvent(new Event('input',{bubbles:true}));b.focus()}

  // ---------- saved prompts ----------
  function prompts(){
    const s=dialog('Saved prompts'),draw=()=>{
      const list=read('tandemPrompts',[]);s.replaceChildren();if(!list.length)s.append(el('p','plNote','Save what you type often, and use it again with one click.'));
      list.forEach((p,n)=>{const row=el('div','plRow'),b=el('button','plPick');b.append(el('b','',p.name),el('small','',oneLine(p.text)));b.onclick=()=>{shut(s);put(p.text)};row.append(b,btn('Remove',()=>{list.splice(n,1);save('tandemPrompts',list);draw()}));s.append(row)});
      const f=el('form','plAdd col'),i=el('input'),a=el('textarea');i.placeholder='Name';i.maxLength=60;a.placeholder='The prompt';a.rows=4;a.maxLength=10000;a.value=T().box.value.trim();const go=el('button','btn','Save prompt');go.type='submit';f.append(i,a,go);
      f.onsubmit=e=>{e.preventDefault();const text=a.value.trim();if(!text)return a.focus();if(list.length>=200)return toast('200 at most.');list.unshift({name:i.value.trim()||oneLine(text,40),text});save('tandemPrompts',list);draw()};s.append(f);
    };draw();
  }

  // ---------- search every message ----------
  function search(first=''){
    const s=dialog('Search every chat','wide'),i=el('input','plFind'),out=el('div','plHits');i.type='search';i.placeholder='Search all messages';i.value=first;s.append(i,out);let timer=0;
    const draw=()=>{
      out.replaceChildren();const w=i.value.trim().toLowerCase().split(/\s+/).filter(Boolean);if(!w.length)return;
      const hits=[];for(const t of T().tabs())for(const m of t.msgs){if(!m.text)continue;const l=m.text.toLowerCase();if(w.every(x=>l.includes(x)))hits.push([t,m,l.indexOf(w[0])])}
      hits.sort((a,b)=>b[1].time-a[1].time);out.append(el('p','plNote',hits.length?hits.length+(hits.length===1?' message':' messages')+(hits.length>100?', newest 100 shown':''):'Nothing found.'));
      for(const [t,m,at] of hits.slice(0,100)){const b=el('button','plPick');b.append(el('b','',t.name),el('small','',(m.who==='you'?'You':m.label||'')+' · '+day(m.time)+' '+hhmm(m.time)),el('span','',(at>50?'…':'')+oneLine(m.text.slice(Math.max(0,at-50),at+170),220)));b.onclick=()=>{shut(s);show(t,m)};out.append(b)}
    };
    i.oninput=()=>{clearTimeout(timer);timer=setTimeout(draw,150)};if(first)draw();i.focus();
  }
  function show(t,m){T().open(t.id);setTimeout(()=>K().jumpTo(t,m),60)}

  // ---------- side question ----------
  // A cheap copy of the chat answers. Neither the question nor the answer is added to the chat.
  function small(t){
    const all=K().members(t),local=flag('tandemSmallLocal','off')&&K().choices().find(c=>c.provider==='local'&&c.kind!=='agent'&&!String(c.model).startsWith('local:'));if(local)return local;
    const m=all.find(x=>x.kind!=='agent')||all[0];if(!m)return null;if(m.kind!=='agent')return m;
    if(m.provider==='claude')return K().haiku();
    const x=K().choices().find(c=>c.provider==='codex'&&c.kind==='model');return x||null;
  }
  async function quiet(t,text,mem=small(t),onText){
    if(!mem)throw Error('Choose a model first.');
    const c={...structuredClone({id:'side'+Date.now().toString(36),name:t.name,mode:'together',rounds:1,cwd:t.cwd||'',rules:t.rules}),type:'model',member:{...mem},tools:'read',sessions:{},work:{},msgs:t.msgs.filter(m=>m.text&&!m.streaming&&!m.error).slice(-20).map(m=>({...m}))};
    const r=K().newRun(c);c.msgs.push({id:'q'+Date.now(),time:Date.now(),who:'you',label:'You',text});
    const tick=setInterval(()=>{const m=c.msgs.at(-1);if(m.who!=='you')onText?.(m.text||'')},200);
    try{const m=await K().turn(c,c.member,text,r);if(m.error&&!m.text)throw Error(m.error);return m.text}finally{clearInterval(tick);K().runs.delete(c.id)}
  }
  function side(t,first=''){
    if(!K().members(t).length)return toast('Choose a model first.');
    const s=dialog('Side question'),f=el('form','plAdd'),i=el('input'),out=el('div','plAnswer md');i.placeholder='Ask something quick';i.value=first;const go=el('button','btn','Ask');go.type='submit';f.append(i,go);
    s.append(el('p','plNote','The answer uses this chat, but nothing is added to it and the work goes on.'),f,out);let busy=false;
    f.onsubmit=async e=>{e.preventDefault();const q=i.value.trim();if(!q||busy)return;busy=true;go.disabled=true;out.textContent='Thinking…';try{const a=await quiet(t,'(A quick side question. Answer briefly. Do not change files or run anything.)\n\n'+q,undefined,x=>{if(x)out.textContent=x});out.innerHTML=md(a)}catch(x){out.textContent=x.message}busy=false;go.disabled=false};
    i.focus();if(first)f.requestSubmit();
  }

  // ---------- compare answers ----------
  function compare(t){
    const at=t.msgs.findLastIndex(m=>m.who==='you'),list=t.msgs.slice(at+1).filter(m=>m.text&&!m.error&&!m.event&&!m.streaming);
    if(list.length<2)return toast('Ask at least two models first. Then you can compare their answers.');
    const s=dialog('Compare answers','wide'),g=el('div','plCompare');s.append(el('p','plNote',oneLine(t.msgs[at]?.text,200)),g);
    for(const m of list){const c=el('article'),b=el('div','md');b.innerHTML=md(m.text);c.append(el('h4','',m.label),el('small','plNote',m.stats||''),b,btn('Go on with this one',()=>{shut(s);const mem=K().members(t).find(x=>x.id===m.who);if(K().runs.has(t.id))return toast('Wait for this turn, or press Stop.');t.off=K().members(t).filter(x=>x!==mem).map(x=>x.id);T().persist(t);T().paint();put('Go on with your answer.')}));g.append(c)}
  }

  // ---------- new subject? ----------
  const COMMON=new Set('about after again also because before being could does doing dont from have into just like make more much need only other please really should some still sure than that their them then there these they thing this want what when where which while with would your youre'.split(' '));
  const words=s=>new Set((String(s||'').toLowerCase().match(/[\p{L}\p{N}_]{4,}/gu)||[]).filter(w=>!COMMON.has(w)).map(w=>w.slice(0,6)));
  function newSubject(t,text){
    const used=Math.max(0,...t.msgs.slice(-6).map(m=>+m.ctx?.used||0)),all=t.msgs.reduce((n,m)=>n+(m.text||'').length,0)/4;if(Math.max(used,all)<30000||t.msgs.length<6)return false;
    const w=words(text);if(w.size<4||/^(yes|no|ok|and|also|but|now|then|it|this|that|continue|go on|fix|why|do it)\b/i.test(text.trim()))return false;
    const old=words(t.msgs.slice(-30).map(m=>m.text).join(' ')+' '+t.name);let same=0;for(const x of w)if(old.has(x))same++;return same/w.size<.15;
  }
  // Say it before the first edit: without a safety copy there is no Undo. Once for each folder in a chat.
  async function undoNote(t){
    if(!t.cwd||t.mode==='team'||t.undoTold===t.cwd||!K().members(t).some(m=>K().mode(t,m)!=='off'))return;
    const d=await Promise.race([post('/team',{action:'undo-check',cwd:t.cwd}).then(r=>r.json()),new Promise(r=>setTimeout(r,2000,{}))]).catch(()=>({}));
    if(typeof d.why!=='string')return;t.undoTold=t.cwd;if(d.why)toast('No Undo in this chat: '+d.why+'. A model can change files, but Tandem cannot put them back.');
  }
  async function before(t,text){
    await undoNote(t);
    if(!flag('tandemTopic')||t.keepTopic===t.msgs.length||t.queue?.length||K().runs.has(t.id)||t.mode==='team'||!newSubject(t,text))return false;
    if(!await askUser('This looks like something new. This chat is long, so a clean one uses far fewer tokens. Your models and folder come along, and this chat stays as it is.','New subject?','Start a clean chat')){t.keepTopic=t.msgs.length;return false}
    const list=K().members(t).map(m=>({...m})),n=T().create({name:'New chat',type:list.length===1?'model':'group',...(list.length===1?{member:list[0]}:{members:list}),mode:t.mode,cwd:t.cwd});if(!n)return false;
    if(t.rules)n.rules=[...t.rules];if(t.tools)n.tools=t.tools;return n;
  }

  // ---------- notifications and what happened while you were away ----------
  let away=document.hasFocus()?0:Date.now(),news=[];const told=new Set();
  const tell=(title,text)=>{if(flag('tandemNotify')&&!flag('tandemGame','off'))post('/plus',{action:'notify',title,text}).catch(()=>{})};
  function done(t,m){
    if(!T().find(t.id))return;window.tandemPlus.ended?.(t,m);
    if(m.error&&/usage limit|rate limit|hit your .*limit|limit (?:reached|resets)|quota/i.test(m.error))limitHit(t,m);
    setTimeout(()=>{
      if(K().runs.has(t.id)||document.hasFocus()&&!document.hidden)return;
      const old=news.find(n=>n.t===t);if(old)Object.assign(old,{m});else news.push({t,m});
      if(Date.now()-(t.asked||m.time)>15000)tell(m.error&&!m.text?t.name+' stopped':t.name+' is done',m.error&&!m.text?m.error:oneLine(m.text,160)||'Finished.');
    },500);
  }
  function back(){
    const gone=away?Date.now()-away:0;away=0;const list=news;news=[];if(!list.length||gone<180000||document.querySelector('dialog[open]'))return;
    const s=dialog('While you were away');for(const {t,m} of list){const b=el('button','plPick');b.append(el('b','',t.name),el('small','',m.error&&!m.text?'Stopped · '+m.error:(m.label||'')+' · '+hhmm(m.end||m.time)),el('span','',oneLine(m.text,240)));b.onclick=()=>{shut(s);show(t,m)};s.append(b)}
  }
  addEventListener('blur',()=>{away||=Date.now()});addEventListener('focus',back);document.addEventListener('visibilitychange',()=>{if(document.hidden)away||=Date.now()});

  // ---------- limits ----------
  const later=(t,at,text,more)=>{t.later=[...(t.later||[]),{at,text:String(text).slice(0,200000),...more}].slice(-200);T().persist(t);T().paint()};
  const resetOf=m=>{const u=S.agents?.[m.provider];return u?.blockedUntil>Date.now()?u.blockedUntil:0};
  const waits=new Map();let line=Promise.resolve(); // Chat and account: the models whose question is open. One question at a time.
  // Goes on only with what is really left: after the work has ended, when nobody took over, you did not stop it and wrote nothing new.
  function limitHit(t,m){
    const until=resetOf(m);if(!until)return;const run=K().runs.get(t.id),said=()=>t.msgs.findLast(x=>x.who==='you'&&(!x.to||x.to.includes(m.who)))?.id,was=said();
    const wait=setInterval(()=>{
      const now=T().find(t.id);if(now&&run&&K().runs.get(t.id)===run)return;clearInterval(wait);
      if(!now||run?.stopped||said()!==was||!m.error||!t.msgs.includes(m)||t.mode==='team'&&(t.team?.flow?.on?t.flow:t.pipe)?.stage==='done')return;
      void goOnLater(t,m,Math.max(until,resetOf(m))); // The limit may be over by now: then it goes on right away.
    },300);
  }
  async function goOnLater(t,m,at){
    const p=m.provider,team=t.mode==='team',key=t.id+(team?'':p),mine=t.later?.find(x=>x.why==='limit'&&(team||x.p===p));
    if(mine){mine.at=Math.max(mine.at,at+60000);if(mine.to&&!mine.to.includes(m.who))mine.to.push(m.who);return T().persist(t)}
    if(waits.has(key))return void waits.get(key).add(m.who);
    const to=new Set([m.who]);waits.set(key,to);try{await (line=line.catch(()=>{}).then(()=>askLater(t,m,at,()=>({why:'limit',p,...(team?{}:{to:[...to]})}))))}finally{waits.delete(key)}
  }
  async function askLater(t,m,at,more){
    if(flag('tandemKeepGoing','off')||!document.hasFocus()&&flag('tandemKeepGoing')){later(t,at+60000,'Continue from where you left off.',more());return tell(t.name,'The limit is used up. It goes on at '+hhmm(at+60000)+'.')}
    // Nobody answered before the reset: the question is over, and the chat is free again.
    let over=false;const free=at<=Date.now(),q=document.querySelector('#question'),end=free?0:setTimeout(()=>{if(q.open&&document.querySelector('#askTitle').textContent==='Limit used up'){over=true;q.close('cancel')}},Math.min(at-Date.now(),2e9));
    const yes=await askUser(free?m.label+' had used up its limit and can work again.':m.label+' has used up its limit. Tandem can go on by itself when it resets at '+hhmm(at)+', as long as Tandem is open.','Limit used up',free?'Go on':'Go on at '+hhmm(at));clearTimeout(end);if(over)return toast(m.label+' can work again.');
    if(yes)later(t,at+60000,'Continue from where you left off.',more());
  }
  // How fast each limit fills up, from the last hour.
  function forecast(k){
    const u=S.agents?.[k]?.usage,l=read('tandemPace',{})[k]||[];if(!u||!(u.five>0)||l.length<2)return '';
    const a=l[0],b=l.at(-1),pace=(b[1]-a[1])/(b[0]-a[0]);if(b[0]-a[0]<600000||pace<=0)return '';
    const at=Date.now()+(1-u.five)/pace,reset=+u.fiveReset*(u.fiveReset<1e12?1000:1);return reset&&at>=reset?'Lasts until it resets at '+hhmm(reset):'At this pace, used up around '+hhmm(at);
  }
  // The first limit that will run out before it resets, for the small window. Said once in the app when less than an hour is left.
  function runsOut(){
    for(const k of ['claude','codex']){const x=forecast(k);if(x.startsWith('At this pace'))return (k==='codex'?'Codex':'Claude')+': '+x.replace(/^At/,'at')}return '';
  }
  function warnPace(){
    for(const k of ['claude','codex']){
      const u=S.agents?.[k]?.usage,l=read('tandemPace',{})[k]||[];if(!forecast(k).startsWith('At this pace'))continue;
      const a=l[0],b=l.at(-1),left=(1-u.five)/((b[1]-a[1])/(b[0]-a[0])),told=read('tandemPaceTold',{});if(left>3600000||told[k]===u.fiveReset)continue;
      told[k]=u.fiveReset;save('tandemPaceTold',told);toast((k==='codex'?'Codex':'Claude')+' runs out around '+hhmm(Date.now()+left)+' at this pace. It resets at '+hhmm(+u.fiveReset*(u.fiveReset<1e12?1000:1))+'.');
    }
  }
  function pace(){
    const all=read('tandemPace',{});let ch=false;
    for(const k of ['codex','claude']){const v=S.agents?.[k]?.usage?.five;if(!(v>=0))continue;let l=(all[k]||[]).filter(x=>Date.now()-x[0]<3600000);if(l.length&&v<l.at(-1)[1])l=[];if(!l.length||Date.now()-l.at(-1)[0]>=120000){l.push([Date.now(),v]);ch=true}all[k]=l}
    if(ch){save('tandemPace',all);warnPace()}
  }

  // ---------- send later ----------
  function sendLater(t){
    const s=dialog('Send later'),draw=()=>{
      s.replaceChildren(el('p','plNote','Tandem sends it at that time if it is open. Good for work at night or after a limit resets.'));
      for(const x of t.later||[]){const row=el('div','plRow');row.append(el('b','',day(x.at)+' '+hhmm(x.at)),el('span','plText',oneLine(x.text)),btn('Remove',()=>{t.later=t.later.filter(y=>y!==x);T().persist(t);T().paint();draw()}));s.append(row)}
      const f=el('form','plAdd col'),w=el('input'),a=el('textarea'),d=new Date(Date.now()+3600000);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());w.type='datetime-local';w.setAttribute('aria-label','When to send');w.value=d.toISOString().slice(0,16);a.rows=4;a.placeholder='What to send';a.value=T().box.value.trim();const go=el('button','btn','Add');go.type='submit';f.append(w,a,go);
      f.onsubmit=e=>{e.preventDefault();const at=new Date(w.value).getTime(),text=a.value.trim();if(!text)return a.focus();if(!(at>Date.now()))return toast('Choose a time that is still to come.');if(!K().members(t).length)return toast('Choose a model for this chat first.');if(T().box.value.trim()===text){T().box.value='';T().box.dispatchEvent(new Event('input',{bubbles:true}))}later(t,at,text);draw()};s.append(f);
    };draw();
  }
  // Every timed message of every chat. Any model can answer them, once or again and again.
  const EVERY={hour:['Every hour',3600000],day:['Every day',86400000],week:['Every week',604800000]};
  // The same time of day, also when the clock changes. Times that passed are skipped.
  const again=x=>{const d=new Date(x.at);do{if(x.every==='hour')d.setTime(d.getTime()+3600000);else d.setDate(d.getDate()+(x.every==='week'?7:1))}while(d<=Date.now());return d.getTime()};
  function schedules(){
    const s=dialog('Schedules'),draw=()=>{
      const t=cur(),all=T().tabs().filter(x=>!x.closed),rows=all.flatMap(t=>(t.later||[]).map(x=>({t,x}))).sort((a,b)=>a.x.at-b.x.at);
      s.replaceChildren(el('p','plNote','Tandem sends the message in its chat, to the models of that chat. Tandem has to be open at that time.'));
      for(const {t,x} of rows){const row=el('div','plRow');row.append(el('b','',day(x.at)+' '+hhmm(x.at)),el('span','plText',oneLine(t.name,40)+': '+oneLine(x.text)+(EVERY[x.every]?' · '+EVERY[x.every][0].toLowerCase():'')),btn('Open chat',()=>{shut(s);T().open(t.id)}),btn('Remove',()=>{t.later=(t.later||[]).filter(y=>y!==x);T().persist(t);T().paint();draw()}));s.append(row)}
      if(!rows.length)s.append(el('p','plNote','Nothing is planned yet.'));
      const ready=all.filter(x=>K().members(x).length);
      if(!ready.length)s.append(el('p','plNote','Choose a model in a chat first. Then you can plan a message for it here.'));
      else{
        const f=el('form','plAdd col'),c=el('select'),w=el('input'),e=el('select'),a=el('textarea'),d=new Date(Date.now()+3600000),go=el('button','btn','Add');
        d.setMinutes(d.getMinutes()-d.getTimezoneOffset());w.type='datetime-local';w.value=d.toISOString().slice(0,16);w.setAttribute('aria-label','When to send');c.setAttribute('aria-label','Chat');e.setAttribute('aria-label','Repeat');
        for(const x of ready){const o=el('option','',x.name);o.value=x.id;c.append(o)}if(ready.includes(t))c.value=t.id;
        for(const [v,n] of [['','Once'],...Object.entries(EVERY).map(([k,v])=>[k,v[0]])]){const o=el('option','',n);o.value=v;e.append(o)}
        a.rows=3;a.placeholder='What to send';a.setAttribute('aria-label','What to send');go.type='submit';f.append(c,w,e,a,go);
        f.onsubmit=ev=>{ev.preventDefault();const at=new Date(w.value).getTime(),text=a.value.trim(),to=T().find(c.value);if(!text)return a.focus();if(!to)return draw();if(!(at>Date.now()))return toast('Choose a time that is still to come.');later(to,at,text,e.value?{every:e.value}:undefined);draw();toast('Planned.')};s.append(f);
      }
      if(window.localMain?.duo?.ids?.().length)s.append(btn('Jobs of the local model…',()=>{shut(s);window.localMain.agent('tasks')},'btn ghost'));
    };draw();
  }
  const late=new WeakMap(); // Messages that were already waiting while Tandem was open.
  function due(){
    for(const t of T().tabs()){const x=t.later?.find(x=>x.at<=Date.now());for(const y of t.later||[])if(y.at<=Date.now()&&!late.has(y))late.set(y,Date.now()-y.at>12*3600000);if(!x||K().runs.has(t.id)||!K().members(t).length)continue;
      const still=x.why==='limit'&&S.agents?.[x.p]?.blockedUntil;if(still>Date.now()&&!late.get(x)){x.at=still+60000;late.delete(x);T().persist(t);continue} // The limit lasts longer than it said.
      const to=x.to&&K().members(t).filter(m=>x.to.includes(m.id));if(to&&!to.length){t.later=t.later.filter(y=>y!==x);T().persist(t);continue}
      if(t.mode==='team'&&!t.cwd&&!K().home()){if(!x.told){x.told=true;toast('"'+oneLine(x.text,40)+'" waits: choose a project folder in the chat "'+oneLine(t.name,40)+'" first.')}continue}
      t.later=x.every?t.later.map(y=>y===x?{...x,at:again(x),told:undefined}:y):t.later.filter(y=>y!==x);T().persist(t);
      if(late.get(x)){toast('"'+oneLine(x.text,40)+'" was not sent: its time passed while Tandem was closed.');continue}
      K().send(t,x.text,undefined,to&&to.length<K().members(t).length?to:undefined)}
  }

  // ---------- pick a model for me ----------
  function autoPick(text){
    const l=K().choices().filter(c=>c.kind==='model'||c.kind==='agent'),free=k=>!(S.agents?.[k]?.blockedUntil>Date.now()),find=(k,re)=>free(k)&&l.find(c=>c.provider===k&&c.kind==='model'&&re.test(c.model+' '+c.label));
    const hard=text.length>600||/\b(build|code|fix|bug|refactor|app|script|website|plan|design|debug|implement|audit|error)\b/i.test(text),big=/\b(architecture|whole|entire|complex|security|rewrite|redesign)\b/i.test(text)||text.length>2500;
    return big&&find('claude',/opus/i)||hard&&(find('claude',/sonnet/i)||free('codex')&&l.find(c=>c.provider==='codex'&&c.kind==='model'))||!hard&&(l.find(c=>c.provider==='local'&&c.kind==='model')||find('claude',/haiku/i))||l.find(c=>free(c.provider))||l[0];
  }
  function pickForMe(t){
    const text=T().box.value.trim();if(!text)return toast('Type your message first. Then Tandem picks a model that fits it.');const c=autoPick(text);if(!c)return toast('No model is set up yet.');
    if(K().runs.has(t.id))return toast('Wait for this turn, or press Stop.');T().setMembers(t,[K().plain(c)]);T().persist(t);T().paint();toast('Picked '+c.label+'.');
  }

  // ---------- snip and draw ----------
  async function snip(){
    toast('Pick a part of your screen.');const d=await(await post('/plus',{action:'snip'})).json().catch(()=>({error:'Cannot reach Tandem.'}));if(d.error)return toast(d.error);if(d.src)draw(d.src);
  }
  function draw(src){
    const im=new Image();im.onload=()=>{
      const s=dialog('Draw on the picture','wide'),c=el('canvas','plDraw'),g=c.getContext('2d'),bar=el('div','plBar'),undo=[];c.width=im.naturalWidth;c.height=im.naturalHeight;g.drawImage(im,0,0);let tool='pen',a=null,keep=null;
      const at=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]},style=()=>{g.strokeStyle='#ff3b30';g.lineWidth=Math.max(3,c.width/300);g.lineCap=g.lineJoin='round'};
      c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);keep=g.getImageData(0,0,c.width,c.height);undo.push(keep);if(undo.length>15)undo.shift();a=at(e);style();g.beginPath();g.moveTo(...a)};
      c.onpointermove=e=>{if(!a)return;const b=at(e);if(tool==='pen'){g.lineTo(...b);g.stroke()}else{g.putImageData(keep,0,0);style();g.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1])}};c.onpointerup=()=>{a=null};
      const pens=[['pen','Pen'],['box','Box']].map(([k,l])=>{const b=btn(l,()=>{tool=k;pens.forEach(x=>x.setAttribute('aria-pressed',x===b))});b.setAttribute('aria-pressed',k==='pen');return b});
      bar.append(...pens,btn('Undo',()=>{const x=undo.pop();if(x)g.putImageData(x,0,0)}),el('span','sp'),btn('Attach',()=>c.toBlob(b=>{shut(s);K().takeFiles([new File([b],'snip.png',{type:'image/png'})]);T().box.focus()},'image/png'),'btn go'));s.append(bar,c);
    };im.src=src;
  }

  // ---------- what was saved ----------
  function saver(){
    let cuts=0,cut=0,fresh=0,freed=0,cached=0,read_=0;for(const t of T().tabs())for(const m of t.msgs){cuts+=m.cut?.n||0;cut+=m.cut?.tokens||0;fresh+=m.fresh?.n||0;freed+=(m.fresh?.n||0)*Math.max(0,(m.fresh?.from||0)-(m.fresh?.to||0));cached+=m.use?.cached||0;read_+=m.use?.in||0}
    const s=dialog('Tokens saved'),k=n=>n>=1e6?(n/1e6).toFixed(1)+'M':n>=1000?Math.round(n/1000)+'K':String(n),row=(a,b,c)=>{const r=el('div','plRow');r.append(el('b','plBig',a),el('span','plText',b));r.title=c||'';s.append(r)};
    row(k(cut),'tokens left out of '+cuts+' long results');row(k(freed),'tokens put away in '+fresh+' fresh starts');if(read_)row(Math.round(cached/read_*100)+'%','of what models read was repeated text at a lower price');
    s.append(el('p','plNote','Counted from the chats saved in Tandem since these features arrived. Each token left out would have been read again at every later step, so the real saving is larger.'));
  }

  // ---------- settings ----------
  const more=[];
  function settings(){
    const s=dialog('Chat helpers'),row=(k,d,name,text,on)=>{const r=el('label','plRow'),i=el('input');i.type='checkbox';i.checked=flag(k,d);i.onchange=()=>{localStorage[k]=i.checked?'on':'off';on?.(i.checked)};const w=el('span','plText');w.append(el('b','',name),el('small','',text));r.append(i,w);s.append(r)};
    row('tandemNotify','on','Windows notifications','When a chat finishes or needs you while you are in another window.');
    row('tandemKeepGoing','off','Resume after a usage limit','Resume automatically when the limit resets. When off, Tandem asks first unless you are away.');
    row('tandemTopic','on','Ask when the subject changes','Suggest a new chat to save tokens when you change topics.');
    row('tandemSmallLocal','off','Local models for small jobs','Use a running local model for side questions. It may give less detailed answers.');
    for(const x of more)row(...x);
    row('tandemGame','off','Game mode','No notifications, and the moving wallpaper and effects pause.',game);
  }
  const game=on=>{document.documentElement.classList.toggle('plGame',on);try{reportVis()}catch{}};
  if(flag('tandemGame','off'))game(true);

  // ---------- where it all is ----------
  const why=(t,m)=>{const mem=K().members(t).find(x=>x.id===m.who);if(!mem)return;if(K().runs.has(t.id))return toast('Wait for this turn, or press Stop.');K().send(t,'Explain in plain words why you did it this way in your answer from '+hhmm(m.time)+': the reasons, what else you considered and what could go wrong. Do not change anything.',false,[mem])};
  function buttons(t,m,add){
    if(m.streaming||m.event)return;
    if(m.who==='you'){if(m.text?.length<=1000)add('Pin',()=>pin(t,m.text))}else if(m.steps?.length&&!K().runs.has(t.id))add('Why?',()=>why(t,m));
    if(m.text)add('To-do',()=>{const sel=String(getSelection()||'').trim();todo(t,sel&&m.text.includes(sel)?sel:m.text);toast('Added to the to-do of this chat.')});
  }
  // The profile of this chat's model, or a new one, with its character card in view.
  const card=t=>{const p=K().members(t).map(m=>window.tandemProfiles.get(m.id)).find(Boolean);window.tandemProfiles.edit(p||null,()=>K().choices().filter(c=>c.group!=='Profiles'));document.querySelector('.prCardPick').scrollIntoView({block:'center'})};
  const ITEMS=[['card','Character card','Set a personality',card],['prompts','Saved prompts','Reuse a message',prompts],['side','Side question','Ask outside this chat',side],['snip','Snip and draw','Capture part of the screen',snip],['later','Send later','at a time you choose',sendLater],['todo','To-do','',todos],['rules','Pinned rules','sent with every message',rules],['compare','Compare answers','View replies side by side',compare],['auto','Pick a model for me','Match this message',pickForMe],['search','Search every chat','Find past messages',()=>search()],['saver','Tokens saved','View usage savings',saver],['set','Chat helpers','Alerts, limits, game mode',settings]];
  // Keep the command search and the Tools menu on the same list of actions.
  const PLACE={};
  const sections=[
    ['Write and send','prompts side snip later picture control'],
    ['This chat','find search todo rules view pop saver'],
    ['Models and teams','auto card compare saver2 flow arena'],
    ['Settings','set keys mcp'],
    ['More','gProject gTandem'],
    ['Project files','files folders agentsmd term map review copies pr'],
    ['Build and create','build hunt video blender safecopies']
  ];
  const order=new Map(sections.flatMap(([group,ids])=>ids.split(' ').map(id=>[id,group])));
  const aliases={mcp:'elevenlabs api key integrations speech voices music',term:'powershell shell console',
    files:'file editor code',control:'mouse keyboard computer use',rules:'pin instructions',set:'preferences settings notifications game mode sleep limits keep awake',
    pop:'floating chat window',agentsmd:'agents.md claude.md instructions',safety:'undo restore commands',backup:'restore export',
    versions:'update rollback',report:'support bug feedback',side:'btw',brain:'memory',nda:'privacy local only',keys:'hotkeys change keys',
    video:'subtitles cut trim',safecopies:'recover backups',picture:'image',view:'hide steps thinking',card:'profile personality'};
  // Show the last few tools in search without moving anything in the Tools menu.
  // Keep only tool IDs for this window. Never store message text or project paths.
  const recentTools=[];
  function useTool(id,t,run){
    if(!t.temp){
      const index=recentTools.indexOf(id);
      if(index!==-1)recentTools.splice(index,1);
      recentTools.unshift(id);
      if(recentTools.length>4)recentTools.pop();
    }
    return run(t);
  }
  const flat=t=>{
    const p=window.tandemPlus;
    const item=([id,n,h,run,section],parent)=>({id,n,h,g:parent||order.get(id)||PLACE[id]||'Tools',
      section:section||parent,k:aliases[id]||'',f:()=>useTool(id,t,run)});
    return [...p.top,...ITEMS].map(x=>item(x)).concat(p.groups.flatMap(g=>g.items.map(x=>item(x,g.label))));
  };
  function menu(anchor){
    const t=cur();if(!t)return;
    const tools=flat(t),byId=new Map(tools.map(x=>[x.id,x]));
    const quick=['prompts','side','later','picture','snip','control'];
    const items=quick.map(id=>byId.get(id)).filter(Boolean).map(x=>({
      id:x.id,label:x.n,hint:x.id==='later'&&t.later?.length?t.later.length+' waiting':x.h,
      run:x.f
    }));
    items.push({id:'browse',label:'All tools…',hint:window.tandemKeys?.get('menu')||'Search',run:()=>window.tandemDaily.palette('','Tools')});
    K().openMenu(anchor,{title:'Chat tools',items,done:x=>x.run()});
  }
  const COMMANDS={'/btw':(t,a)=>side(t,a),'/pin':(t,a)=>a?pin(t,a):rules(t),'/todo':(t,a)=>{if(a){todo(t,a);toast('Added.')}else todos(t)},'/find':(t,a)=>search(a),'/prompts':()=>prompts(),'/later':t=>sendLater(t),'/snip':()=>snip(),'/compare':t=>compare(t),'/card':t=>card(t)};
  const command=(t,cmd,arg)=>{const f=COMMANDS[cmd];if(!f)return false;f(t,arg);return true};
  // Autopilot is there to work alone. A question nobody answers must not hold it forever: that step is left out.
  const open=new Map();
  function skipOpen(){
    if(!window.tandemTabs?.kit)return;const now=Date.now(),here=new Set();
    for(const t of T().tabs())if(t.auto)for(const m of t.msgs.slice(-12))for(const a of m.streaming&&m.asks||[]){
      const k=a.run+a.id;here.add(k);if(!open.has(k))open.set(k,now);
      if(now-open.get(k)<(window.tandemAwayMs||(t.auto.skipped?60000:180000)))continue;
      open.set(k,now);t.auto.skipped=(t.auto.skipped||0)+1;
      post('/harness',{action:'answer',run:a.run,id:a.id,say:a.kind==='tokens'?'no':'away'}).catch(()=>{});
    }
    for(const k of open.keys())if(!here.has(k))open.delete(k);
  }
  setInterval(skipOpen,3000);
  setInterval(()=>{
    if(!window.tandemTabs?.kit)return;due();pace();
    for(const t of T().tabs())for(const m of t.msgs.slice(-8)){
      if(m.streaming&&m.asks?.length&&!document.hasFocus()){const id=m.asks[0].id;if(!told.has(id)){told.add(id);tell(t.name+' needs you',(m.label||'A model')+' is waiting for your answer.')}}
      // Nothing heard for five minutes and no question open: say so once.
      if(m.streaming&&!m.asks?.length&&Date.now()-(m.heard||m.time)>300000&&!told.has(m.id)){told.add(m.id);const text=m.label+' has been silent for 5 minutes. Press Stop, then Retry, if it does not go on.';document.hasFocus()?toast(text):tell(t.name+' may be stuck',text)}
    }
  },15000);
  window.tandemPlus={schedules,settingsPage:settings,buttons,command,before,done,menu,forecast,runsOut,dialog,quiet,small,put,show,tell,el,btn,oneLine,autoPick,due,newSubject,top:[],settings:more,items:flat,recentTools,items0:{push:(...l)=>{for(const x of l){PLACE[x[0]]=x[4];ITEMS.push(x.slice(0,4))}}},groups:[{id:'gProject',label:'Project',hint:'Apps, notes and sharing',items:[]},{id:'gTandem',label:'Tandem',hint:'Backup, safety and help',items:[]}],COMMANDS};
})();
