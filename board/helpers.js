// Subagents of any model: a card inside the reply that started them, and a panel on the right with each one's own chat. (subs.mjs)
(()=>{
  const box=document.createElement('aside');box.id='helperBox';box.hidden=true;box.setAttribute('aria-label','Subagents');document.body.append(box);
  const list=new Map(),hidden=new Set(),wait=new Set();let open='',folded=false,closed=false,every=false,shown='';
  // Which chat a subagent works for: the chats keep their own subagents, so the answer is there. '' until the chat has it.
  const homes=new Map(),tabsOf=()=>window.tandemTabs?.tabs?.()||[];
  const home=h=>{let id=h.chat||homes.get(h.id);if(h.chat)homes.set(h.id,h.chat);if(!id){id=tabsOf().find(t=>t.msgs?.some(m=>m.subs?.some(s=>s.id===h.id)))?.id||'';if(id)homes.set(h.id,id)}return id};
  const chatName=h=>{const id=home(h);return id?window.tandemTabs.find(id)?.title||'New chat':''};
  // Where you put the panel. It stays inside the window, also when that gets smaller.
  let at=null;try{at=JSON.parse(localStorage.subsAt||'null')}catch{}
  function place(){if(!at||box.hidden){if(!at)box.style.left=box.style.top=box.style.right='';return}
    box.style.right='auto';box.style.left=Math.max(8,Math.min(at.x,innerWidth-box.offsetWidth-8))+'px';box.style.top=Math.max(8,Math.min(at.y,innerHeight-box.offsetHeight-8))+'px'}
  const keep=p=>{at=p;try{p?localStorage.subsAt=JSON.stringify(p):localStorage.removeItem('subsAt')}catch{}place()};
  const GRIP='<button type="button" class="hlpGrip" aria-label="Move this panel. Use the arrow keys, or Home to put it back" title="Drag to move. Double-click to put it back"><svg viewBox="0 0 10 16" width="8" height="13" aria-hidden="true"><path d="M2 3h2v2H2zM6 3h2v2H6zM2 7h2v2H2zM6 7h2v2H6zM2 11h2v2H2zM6 11h2v2H6z" fill="currentColor"/></svg></button>';
  box.addEventListener('pointerdown',e=>{
    if(e.button||!e.target.closest('header')||e.target.closest('button:not(.hlpGrip,.hlpFold)'))return;
    const r=box.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top,x0=e.clientX,y0=e.clientY;let on=false;
    const move=v=>{if(!on&&Math.hypot(v.clientX-x0,v.clientY-y0)<4)return;if(!on){on=true;box.setPointerCapture(e.pointerId);box.classList.add('moving')}at={x:v.clientX-dx,y:v.clientY-dy};place()};
    const end=()=>{box.removeEventListener('pointermove',move);for(const k of ['pointerup','pointercancel'])removeEventListener(k,end,true);if(!on)return;box.classList.remove('moving');const q=box.getBoundingClientRect();keep({x:q.left,y:q.top});
      const no=v=>{v.stopPropagation();v.preventDefault()};addEventListener('click',no,{capture:true,once:true});setTimeout(()=>removeEventListener('click',no,true))};
    box.addEventListener('pointermove',move);for(const k of ['pointerup','pointercancel'])addEventListener(k,end,true);
  });
  box.addEventListener('dblclick',e=>{if(e.target.closest('.hlpGrip'))keep(null)});
  box.addEventListener('keydown',e=>{if(!e.target.closest('.hlpGrip'))return;const d={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];if(!d&&e.key!=='Home')return;e.preventDefault();
    if(!d)return keep(null);const r=box.getBoundingClientRect();keep({x:r.left+d[0],y:r.top+d[1]});const q=box.getBoundingClientRect();keep({x:q.left,y:q.top})});
  addEventListener('resize',()=>place());
  const nm=k=>(window.NAMES&&NAMES[k])||k,md2=s=>typeof md==='function'?md(s):esc(s);
  const plain=(s,n)=>s.replace(/[*`#]+/g,'').replace(/\s+/g,' ').trim().slice(0,n);
  const ago=ms=>{const s=Math.max(0,Math.round(ms/1000));return s<60?s+'s':Math.floor(s/60)+'m '+(s%60)+'s'};
  const title=h=>h.name||(h.target!==h.from?nm(h.target):String(h.prompt||'').split('\n')[0].slice(0,80))||'Subagent';
  const SAY={running:'Working',done:'Done',stopped:'Cancelled',failed:'Failed'};
  const took=h=>ago((h.end||Date.now())-h.start),state=h=>SAY[h.state]+' · '+took(h);
  const canStop=h=>h.state==='running'&&(h.can||!h.native);
  const cancel=h=>canStop(h)?`<button type="button" class="hlpStop" data-id="${esc(h.id)}"${wait.has(h.id)?' disabled':''}>${wait.has(h.id)?'Cancelling…':'Cancel'}</button>`:'';
  const line=x=>x.tool?`<div class="hlpStep ${x.ok===undefined?'live':x.ok?'':'bad'}"><b>${esc(x.tool)}</b><span title="${esc(x.text||'')}">${esc(x.text||'')}</span></div>`:'';
  // The card in the chat: who, how long, and the last few things it did.
  function card(h){
    const last=(h.log||[]).slice(-3).map(x=>x.tool?line(x):`<p class="hlpSay">${esc(plain(x.say,200))}</p>`).join('');
    const body=h.state==='running'?last||'<p class="hlpSay">Starting…</p>':h.result?`<p class="hlpSay">${esc(plain(h.result,280))}</p>`:last;
    return `<section class="hlpCard ${h.state}" data-id="${esc(h.id)}"><header><span class="hlpTag">Subagent</span><b title="${esc(title(h))}">${esc(title(h))}</b><small class="hlpState">${state(h)}</small>${cancel(h)}<button type="button" class="hlpOpen" data-id="${esc(h.id)}">Open chat</button></header><div class="hlpNow">${body}</div></section>`;
  }
  // The chats keep their own copy, so old ones can still be opened later.
  const known=new Map(),find=id=>list.get(id)||known.get(id);
  function paint(el,subs=[]){
    for(const h of subs)known.set(h.id,h);
    const html=subs.map(h=>card(list.get(h.id)||h)).join('');el.hidden=!html;if(el.html===html)return;el.html=html;el.innerHTML=html;
  }
  const where=h=>{const n=chatName(h);return n?`<button type="button" class="hlpFrom" data-chat="${esc(home(h))}" title="Open this chat">Chat: ${esc(n)}</button>`:'<span class="hlpFrom">Chat not known</span>'};
  function chat(h){
    const say=h.log||[],end=h.result&&!say.some(x=>x.say?.trim()===h.result.trim());
    return `<header>${GRIP}<button type="button" class="hlpBack">← All</button><b title="${esc(title(h))}">${esc(title(h))}</b>${cancel(h)}<button type="button" class="hlpClose" aria-label="Close">×</button></header>`+
      `${where(h)}<small class="hlpState ${h.state}">${esc(nm(h.from))} · ${state(h)}</small><div class="hlpChat">`+
      (h.prompt?`<div class="hlpAsk">${esc(h.prompt)}</div>`:'')+say.map(x=>x.tool?line(x):`<div class="md">${md2(x.say)}</div>`).join('')+
      (end?`<div class="md">${md2(h.result)}</div>`:'')+(h.state==='running'?'<p class="hlpSay hlpLive">Working…</p>':!say.length&&!h.result?'<p class="hlpSay">This one shared nothing about its work.</p>':'')+'</div>';
  }
  function draw(){
    const now=shown=window.tandemTabs?.active||'',h=open&&find(open),all=[...list.values()].filter(h=>!hidden.has(h.id)).sort((a,b)=>b.start-a.start),own=all.filter(h=>home(h)===now&&now),more=all.length-own.length,rows=every?all:own;
    box.classList.toggle('chatting',!!h);box.hidden=!h&&(closed||!all.length||!own.length&&!every&&!all.some(h=>h.state==='running'));if(box.hidden)return box.replaceChildren();
    if(h){const old=box.querySelector('.hlpChat'),was=old&&box.shown===h.id?old.scrollHeight-old.scrollTop-old.clientHeight<40?-1:old.scrollTop:-1;
      box.innerHTML=chat(h);box.shown=h.id;const c=box.querySelector('.hlpChat');c.scrollTop=was<0?c.scrollHeight:was;place();return}
    box.shown='';const live=rows.filter(h=>h.state==='running').length;
    const grip=document.activeElement?.matches?.('#helperBox .hlpGrip');
    box.innerHTML=`<header>${GRIP}<button type="button" class="hlpFold" aria-expanded="${!folded}"><b>Subagents</b> <small>${live?live+' working':rows.length?'all finished':'none in this chat'}</small></button>${live<rows.length?'<button type="button" class="hlpClear">Clear</button>':''}<button type="button" class="hlpClose" aria-label="Close" title="Close. It comes back when a new subagent starts">×</button></header>`+
      (folded?'':rows.map(h=>`<div class="hlp ${h.state}"><button type="button" class="hlpOpen" data-id="${esc(h.id)}"><b>${esc(title(h))}</b><small class="hlpState">${esc(nm(h.from))} · ${state(h)}</small></button>${cancel(h)}${every?where(h):''}</div>`).join('')+(more||every?`<button type="button" class="hlpEvery">${every?'Show only this chat':more+' in other chats'}</button>`:''));
    place();if(grip)box.querySelector('.hlpGrip')?.focus();
  }
  async function stop(id){
    wait.add(id);redraw();
    try{const d=await(await post('/helpers',{stop:id})).json();if(!d.ok)toast(d.error||'It could not be cancelled. Stop the whole reply instead.')}catch{toast('Could not cancel the subagent.')}
    setTimeout(()=>{wait.delete(id);redraw()},4000);
  }
  const redraw=()=>{draw();for(const el of document.querySelectorAll('.hlpList'))if(el.subs)paint(el,el.subs)};
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('.hlpStop,.hlpOpen,.hlpBack,.hlpClose,.hlpClear,.hlpFold,.hlpEvery,button.hlpFrom');if(!b)return;
    if(b.matches('.hlpStop'))return stop(b.dataset.id);
    if(b.matches('.hlpOpen'))open=b.dataset.id;
    else if(b.matches('.hlpFrom')){const id=b.dataset.chat;if(window.tandemTabs.find(id))window.tandemTabs.open(id);else toast('That chat is not open any more.')}
    else if(b.matches('.hlpEvery'))every=!every;
    else if(b.matches('.hlpBack')){open='';closed=false}
    else if(b.matches('.hlpClose')){if(open)open='';else closed=true}
    else if(b.matches('.hlpFold'))folded=!folded;
    else for(const h of list.values())if(h.state!=='running'&&(every||home(h)===shown))hidden.add(h.id);
    draw();
  });
  // Only the clocks move every second, so nothing you read or select is redrawn away.
  setInterval(()=>{if(shown!==(window.tandemTabs?.active||'')||[...list.values()].some(h=>!homes.has(h.id)&&h.state==='running'&&home(h)))draw();for(const el of document.querySelectorAll('.hlpCard.running,#helperBox .hlp.running,#helperBox.chatting')){
    const h=find(el===box?open:el.dataset.id||el.querySelector('.hlpOpen')?.dataset.id),s=el.querySelector('.hlpState');if(h?.state==='running'&&s)s.textContent=(el.matches('.hlpCard')?'':nm(h.from)+' · ')+state(h)}},1000);
  addEventListener('tandem',e=>{const d=e.detail;
    if(d.t==='helper'){if(!list.has(d.helper.id))closed=false;list.set(d.helper.id,d.helper);if(d.helper.state!=='running')wait.delete(d.helper.id);draw()}
    else if(d.t==='snapshot')load();
  });
  addEventListener('tandem-open',()=>draw());
  function load(){post('/helpers',{}).then(r=>r.json()).then(r=>{if(!Array.isArray(r.helpers))return;for(const h of r.helpers)list.set(h.id,h);draw()}).catch(()=>{})}
  window.tandemSubs={since:(who,from,to=Infinity,chat)=>[...list.values()].filter(h=>h.from===who&&(!chat||!home(h)||home(h)===chat)&&h.start>=from&&h.start<to).sort((a,b)=>a.start-b.start),paint(el,subs){el.subs=subs;paint(el,subs)}};
})();
