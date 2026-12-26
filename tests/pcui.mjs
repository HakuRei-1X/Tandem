// Desktop layout, motion, keyboard access and the separate pop-out. No real chats or models.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {start} from './launch.mjs';
import {open} from './page.mjs';

const t=await start({port:+process.argv[2]});
const p=await open(t,{width:1440,height:860});
const requests=[];
const local=createServer((req,res)=>{
  requests.push(req.method+' '+req.url);
  res.writeHead(200,{'Content-Type':'application/json','Connection':'close'});
  res.end(JSON.stringify({data:[{id:'Trail-Test'}]}));
});
const E=s=>p.eval(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
let n=0,bad=0;
function ok(v,name){
  if(v)n++;else bad++;
  console.log((v?'PASS ':'FAIL ')+name);
}
const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
const width=s=>E(q(s)+'.offsetWidth'),height=s=>E(q(s)+'.clientHeight');
const size=async(w,h)=>{await p.resize(w,h);await wait(240)};
const act=code=>E("(()=>{const T=tandemTabs,t=T.find(T.active),box=T.box;"+code+"})()");
const input=async s=>{
  await act("box.value="+JSON.stringify(s)+";box.dispatchEvent(new Event('input',{bubbles:true}));");
  await wait(170);
};
const rail='.paneGrip[data-pane=rail]',dock='.paneGrip[data-pane=dock]',feed='.cxFeed',box='#cxMessage';
const step=async(sel,key,mod)=>{await E(q(sel)+'.focus()');await p.key(key,mod);await wait(120)};
const inside=sel=>E("(()=>{const r="+q(sel)+"?.getBoundingClientRect();return r?.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1})()");
const grid=()=>E(`['.cxSide','.cxMain','#logDock'].map(s=>document.querySelector(s).offsetWidth)`);
const focus=async()=>{await p.key('f',{ctrl:true,shift:true});await wait(280)};
const motion=async value=>p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value}]});
const setFont=async (size,spacing)=>{
  await E("window.showProfile('fonts');true");
  await p.waitFor("document.querySelector('#personal[open] input[type=range][max=\"24\"]')");
  ok(await E(`[...document.querySelectorAll('#personal input[type=range]')].every(el=>el.getBoundingClientRect().bottom<=document.querySelector('#personal main').getBoundingClientRect().bottom)`),'both reading sliders are visible above the typeface list at '+size+'px');
  await E(`(()=>{const sliders=document.querySelectorAll('#personal input[type=range]');
    for(const el of sliders){el.value=el.max==='24'?${size}:${spacing};el.dispatchEvent(new Event('input',{bubbles:true}))}
  })()`);
  await p.key('Escape');await wait(260);
};
try{
  await p.waitFor("window.tandemDaily&&window.tandemTabs&&tandemTabs.active&&TOKEN");
  await wait(520);
  await E("tandemTabs.newChat();true");
  local.listen(0,'127.0.0.1');await once(local,'listening');
  const address='http://127.0.0.1:'+local.address().port+'/v1';
  await E("document.querySelector('#localChat [data-base]').value="+JSON.stringify(address)+";true");
  const savedLocal=await E("[localStorage.lcBase,localStorage.lcModel]");
  await p.type(box,'Keep this message until I choose a model.');await p.key('Enter');
  await p.waitFor("document.activeElement.matches('.cxMenuQ')");
  ok(await inside('#cxMenuNote')&&await E("document.querySelector('.cxPickOne').ariaExpanded==='true'&&document.querySelector('.cxClip').ariaExpanded!=='true'"),'the model picker opens from Choose a model with its next step visible');
  await p.waitFor("document.querySelector('.cxMenuList').textContent.includes('Trail-Test')");
  ok(requests.join()==='GET /v1/models'&&await E("localMain.duo.current()===''&&localMain.duo.ids().includes('Trail-Test')"),'opening the picker lists connected models without sending a prompt or choosing a default');
  ok(JSON.stringify(await E("[localStorage.lcBase,localStorage.lcModel]"))===JSON.stringify(savedLocal),'background discovery does not change the saved local connection');
  await E("tandemTabs.paint();true");await size(980,620);
  ok(await E("document.querySelector('.cxMenu').getBoundingClientRect().left>=document.querySelector('.cxComposer').getBoundingClientRect().left")&&await inside('.cxMenuQ'),'repainting and resizing keep the model picker at the message box');
  await p.key('Escape');
  ok(await E("document.activeElement.matches('.cxPickOne')&&tandemTabs.box.value==='Keep this message until I choose a model.'"),'Escape returns focus to Choose a model and keeps the unsent draft');
  await E("document.querySelector('#localChat [data-find]').click();true");
  await p.waitFor("localMain.duo.current()==='Trail-Test'");
  ok(requests.length===2&&await E("localStorage.lcModel==='Trail-Test'"),'the explicit Connect action still selects and saves a model');
  await E("window.openLocalLLM();true");
  await p.waitFor("document.querySelector('#localChat[open] [data-save-server]')");
  ok(!await width('#localChat [data-list]')&&!await width('#localChat [aria-label="Saved connections"]'),'a single model and an empty saved list need no duplicate selectors');
  await p.click('#localChat [data-save-server]');
  ok(await width('#localChat [aria-label="Saved connections"]')>0,'saving a server reveals the saved connections selector');
  await E(`(()=>{const d=document.querySelector('#localChat'),field=d.querySelector('[data-base]'),saved=d.querySelector('[aria-label="Saved connections"]');
    field.value='127.0.0.1:9';field.dispatchEvent(new Event('input'));field.dispatchEvent(new Event('change'));
    saved.value='0';saved.dispatchEvent(new Event('change'));
  })()`);
  ok(await E("localMain.duo.current()==='Trail-Test'&&localStorage.lcBase==="+JSON.stringify(address)),'choosing a saved server restores its address and model');
  await p.click('#localChat [aria-label="Remove saved connection"]');
  ok(!await width('#localChat [aria-label="Saved connections"]')&&await E("document.activeElement.matches('#localChat [data-base]')"),'removing the last saved connection returns focus to the address');
  await p.click('#localChat [data-close]');await wait(170);
  await new Promise(done=>local.close(done));
  const probe=await t.post('/local-chat',{base:address,action:'models',discoverOnly:true});
  ok(probe.status===200&&probe.models?.length===0,'an idle server gives the picker an empty list');
  const explicit=await t.post('/local-chat',{base:address,action:'models'});
  ok(explicit.status===502&&!!explicit.error,'Connect still reports an unavailable server');
  await input('');await size(1440,860);
  await act(`const a={id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'};
    T.setMembers(t,[a]);t.cwd=${JSON.stringify(t.project)};t.name='Welcome page';
    t.msgs=[{id:'a1',time:Date.now()-32000,who:'you',label:'You',text:'What should someone see first?'},
      {id:'a2',time:Date.now()-28000,who:a.id,label:a.label,model:a.model,provider:a.provider,text:'Show the route length and its walking time.'}];
    T.persist(t);T.paint();T.kit.side();`);
  await p.waitFor("document.querySelector('.paneGrip[data-pane=rail]')?.ariaValueNow");
  if(!await width('#logDock'))await p.click('#dockBtn');
  await wait(320);
  const [list,,panel]=await grid();
  ok(list>0&&panel>0&&await width(rail)>0&&await width(dock)>0,'both visible side panels have interactive dividers');
  ok(await E(`[...document.querySelectorAll('.paneGrip:not([hidden])')].every(x=>x.role==='separator'&&x.ariaOrientation==='vertical'&&+x.ariaValueMin<=+x.ariaValueNow&&+x.ariaValueNow<=+x.ariaValueMax&&x.ariaValueText.includes('pixels'))`),'dividers report orientation, width and bounds');
  await step(rail,'ArrowRight');await step(dock,'ArrowLeft',{shift:true});
  const [left,,right]=await grid();
  ok(left===list+20&&right===panel+4,'arrow keys follow the divider and Shift moves four pixels');
  const pt=await E("(()=>{const r="+q(rail)+".getBoundingClientRect();return {x:r.left+4,y:r.top+r.height/2}})()");
  const mouse=(type,x,extra={})=>p.send('Input.dispatchMouseEvent',{type,x,y:pt.y,button:'left',clickCount:1,...extra});
  await mouse('mousePressed',pt.x);await mouse('mouseMoved',pt.x+56,{buttons:1});await wait(130);
  await mouse('mouseReleased',pt.x+56);await wait(160);
  ok(await width('.cxSide')===left+56,'pointer drag changes the visible width');
  ok(await E("!document.documentElement.classList.contains('dragPane')"),'drag ends and text selection returns');
  await step(rail,'End');const saved=await E("localStorage.paneWidths"),sides=await grid();
  await size(901,560);
  ok(await width('.cxMain')>=400&&await inside('.cxBar .cxSend'),'a saved wide panel cannot cover the conversation or Send');
  ok(await E("localStorage.paneWidths")===saved,'automatic fitting leaves preferred widths untouched');
  await size(850,560);
  ok(await width('.cxSide')&&!(await width('#logDock'))&&!(await width(dock)),'narrow layout only shows the active divider');
  await p.click('#dockBtn');await wait(260);
  ok(!(await width(rail))&&await width(dock)&&await width('.cxMain')>=400,'narrow side panel still leaves room to read');
  await size(720,540);
  ok(!(await width(rail))&&!(await width(dock))&&await inside('#foldLog'),'a full-width panel has no stray divider and can be closed');
  await p.click('#foldLog');await size(1440,860);
  ok(JSON.stringify(await grid())===JSON.stringify(sides),'widening restores both panel widths');
  await step(rail,'Home');await step(dock,'Home');
  ok(await width('.cxSide')===list&&await width('#logDock')===panel,'Home restores automatic sizing');
  await step(rail,'ArrowRight');
  await E(q(rail)+".dispatchEvent(new MouseEvent('dblclick'))");await wait(160);
  ok(await width('.cxSide')===list,'double-click resets a dragged width');

  const before=await grid();await input('Keep this draft while I read.');
  await p.click('.cxFocus');await wait(230);
  ok(await E("document.querySelector('.cxFocus').ariaPressed==='true'")&&!(await width('.cxSide'))&&!(await width('#logDock')),'Focus mode opens a centered reading column');
  ok(await width('.cxMain')<=1040&&await inside('.cxFocus')&&await inside('.cxBar .cxSend'),'reading view keeps exit and send within reach');
  await focus();
  ok(JSON.stringify(await grid())===JSON.stringify(before)&&await E("tandemTabs.box.value==='Keep this draft while I read.'"),'shortcut restores the previous layout and draft');
  await p.click('#dockBtn');await wait(240);await focus();await focus();
  ok(!(await width('#logDock'))&&await width('.cxSide')===list,'focus also restores a deliberately closed panel');
  await p.key('k',{ctrl:true});await p.type('.dyPal input','focus mode');
  ok(await E("document.querySelector('.dyHit span')?.textContent==='Focus mode'"),'Focus mode is searchable in the command menu');
  await p.key('Enter');await wait(250);await p.click('#dockBtn');await wait(250);
  ok(await width('#logDock')>0&&await E("!document.querySelector('#tabPage').classList.contains('cxReading')"),'opening an individual panel exits focus mode');

  await size(980,620);await input('Line of a longer draft.\n'.repeat(24));
  ok(await height(feed)>=255&&await height(box)<140,'long drafts leave most of the laptop conversation visible');
  ok(await inside('.cxExpand')&&await inside('.cxBar .cxSend'),'expand and send buttons stay visible');
  const small=await height(box);await p.click('.cxExpand');await wait(180);
  ok(await height(box)>small&&await height(feed)>100&&await E("tandemTabs.box===document.activeElement"),'expand gives the editor more height and keeps typing focus');
  await p.click('.cxExpand');await wait(160);
  ok(await height(box)===small&&await E("tandemTabs.box.value.endsWith('draft.\\n')"),'collapse preserves the draft and restores reading room');
  await input('');
  ok(!await width('.cxExpand')&&await height(box)<=54,'short drafts need no extra button');
  await setFont(19,1.8);
  ok(await E("[...document.querySelectorAll('.cxFeed .cxMsg .md,#cxMessage,.cxHi>div')].every(el=>getComputedStyle(el).fontSize==='19px'&&Math.abs(parseFloat(getComputedStyle(el).lineHeight)-34.2)<.1)"),'Fonts updates replies, the editor and the mention overlay together');

  // At laptop width, Tools must leave the draft visible, even after resizing.
  await p.click('.cxKit');await wait(220);
  const footprint=await E(`(()=>{const r=document.querySelector('.cxMenu').getBoundingClientRect(),b=document.querySelector('.cxComposer').getBoundingClientRect();return r.bottom<=b.top&&r.width*r.height/(innerWidth*innerHeight)<.34})()`);
  ok(footprint&&await inside('.cxMenu'),'the tool picker uses less than a third of the screen and clears the draft');
  ok(await E("document.querySelectorAll('.cxSections button').length>=6"),'tool categories have shortcuts');
  await p.click('.cxSections button','Build and create');await wait(120);
  ok(await E("document.activeElement.matches('.cxMenuList .cxOpt')&&document.activeElement.closest('section').querySelector('h6').textContent==='Build and create'"),'category shortcut reaches and focuses its first tool');
  await p.click('.cxMenuQ');const top=await E("document.querySelector('.cxMenuQ').getBoundingClientRect().top");
  await p.type('','project map');await wait(90);
  ok(await E("document.querySelector('.cxMenuList .cxOptL').textContent==='Project map'&&document.querySelector('.cxSections').hidden"),'search still finds tools across categories');
  ok(Math.abs((await E("document.querySelector('.cxMenuQ').getBoundingClientRect().top"))-top)<1,'search stays in place while results shrink');
  await size(900,560);
  ok(await inside('.cxMenu')&&await E("document.querySelector('.cxMenuQ').value==='project map'"),'resizing keeps menu and search text on screen');
  await p.click('.cxMenuF button','Clear search');await p.click('.cxMenuClose');
  ok(await E("document.activeElement.matches('.cxKit')&&document.querySelector('.cxMenu').hidden"),'Close returns keyboard focus to Tools');
  await size(1250,770);await p.click('.cxKit');
  await p.click('.cxDirectory .cxOpt','Project ›');await wait(170);
  ok(await inside('.cxMenu')&&await E("document.querySelector('.cxMenuF').innerText.includes('All tools')"),'project submenu fits and has a route back');
  await p.key('Escape');await wait(120);

  const activeMotion=()=>E("(()=>{const x=document.querySelector('.cxMenu');return getComputedStyle(x).animationName==='fbDrop'&&Math.max(...getComputedStyle(x).animationDuration.split(',').map(parseFloat))>.08})()");
  await E("document.documentElement.classList.remove('still')");await motion('no-preference');
  await p.click('.cxKit');ok(await activeMotion(),'normal motion gives menus a brief entrance');await p.key('Escape');
  await E("document.documentElement.classList.add('still')");await p.click('.cxKit');
  ok(!await activeMotion()&&await E("getComputedStyle(document.querySelector('.paneGrip'),'::after').transitionDuration==='0s'"),'Tandem motion setting disables menu and divider effects');await p.key('Escape');
  await E("document.documentElement.classList.remove('still')");await motion('reduce');await p.click('.cxKit');
  ok(!await activeMotion(),'the Windows reduced motion preference also suppresses motion');await p.key('Escape');await motion('no-preference');

  await act(`const a=T.kit.members(t)[0],members=[a,...['Sonnet','Haiku','Analyst'].map((label,i)=>({id:'claude|ui-'+i,kind:'model',provider:'claude',model:'ui-'+i,label}))];
    T.setMembers(t,members);
    for(const b of members.slice(1))t.msgs.push({id:b.id,who:b.id,time:Date.now(),label:b.label,model:b.model,provider:b.provider,text:'Choose the shorter walk.'});
    T.persist(t);T.paint();`);
  await p.click('#viewTabs [data-view=split]');await size(901,560);
  await setFont(24,2.2);
  ok(!await width('.cxExpand'),'a long placeholder does not look like an overflowing draft');
  await input('A long draft for several readers. '.repeat(20));
  ok(await height('.cxPaneFeed')>=95&&await inside('.cxPaneForm button')&&await inside('.cxActs .cxSend'),'maximum reading size leaves room for both editors and the reply');
  ok(await width('.cxPane')===await width('.cxPanes'),'a narrow conversation shows one full model pane');
  ok(await E("document.querySelectorAll('.cxPane').length===4&&getComputedStyle(document.querySelector('.cxPane .md')).fontSize==='24px'"),'all model panes remain available and honor large text');
  await p.click('.cxPaneDetails');
  ok(await height('.cxPane>.cxUse')>0&&await height('.cxPaneFeed')>35,'a short pane can reveal usage without covering the reply');
  await p.click('.cxPaneDetails');
  ok(await E("getComputedStyle(document.querySelector('#viewTabs [data-view=split]'),'::after').animationName==='cxSelect'"),'layout selection feedback is attached to the active tab');
  const current=await E("document.querySelector('.cxTab[aria-selected=true]')?.dataset.id");
  await p.click('.cxGo[data-go="1"]');await wait(550);
  ok(await E("document.querySelector('.cxTab[aria-selected=true]')?.dataset.id")!==current,'the Next model button switches panes');
  await size(1580,960);
  ok(await width('.cxPane')*2<=await width('.cxPanes')&&await width('.cxPane')>300,'two readable panes return on a wider screen');
  ok(!await width('.cxPaneDetails')&&await height('.cxPane>.cxUse')>0,'tall panes show details in place without an extra button');

  // Track the actual selected pane across the one- and two-column breakpoints.
  await input('');await setFont(15,1.6);
  await act("T.setMembers(t,T.kit.members(t).slice(0,2));T.paint()");
  await size(1390,810);
  ok(!await width('.cxGo')&&await height('.cxBar')<=53,'two visible replies need no inactive arrows or extra row for Send');
  await size(980,620);await motion('reduce');
  const whole=name=>E(`(()=>{
    const tab=[...document.querySelectorAll('.cxTab')].find(b=>b.textContent===${JSON.stringify(name)});
    const pane=[...document.querySelectorAll('.cxPane')].find(b=>b.dataset.id===tab?.dataset.id);
    const fits=el=>{const r=el.getBoundingClientRect(),parent=el.parentElement.getBoundingClientRect();return r.width>0&&r.left>=parent.left-1&&r.right<=parent.right+1};
    return tab?.ariaSelected==='true'&&fits(pane)&&fits(tab)
  })()`);
  await step('.cxTab[aria-selected=true]','Home');
  ok(await whole('Opus'),'Home selects the first model and keeps its tab visible');
  await p.key('ArrowRight');await wait(160);
  ok(await whole('Sonnet'),'arrow keys bring the complete next reply and model name into view');
  await size(1180,700);
  ok(await whole('Sonnet'),'intermediate resize leaves a whole pane instead of two partial replies');
  await size(1500,800);await size(980,620);
  ok(await whole('Sonnet'),'widening to two panes and shrinking restores the chosen reply');
  await step('.cxTab[aria-selected=true]','ArrowLeft');
  ok(await whole('Opus'),'Left arrow moves back one model');
  await p.key('End');await wait(160);
  ok(await whole('Sonnet'),'End brings the last model into view');
  await motion('no-preference');

  await t.raw('/mini-state',{rows:[],still:true,see:70});
  const floating=(await (await fetch(t.base+'/mini',{headers:t.headers})).json()).mini;
  ok(floating?.still===true&&floating?.see===70,'the desktop status window receives motion and opacity preferences');

  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:"if(location.pathname==='/pop.html'){window.onHost=[];window.chrome??={};window.chrome.webview={postMessage:m=>onHost.push(m),addEventListener:()=>{}}}"});
  await p.goto('/pop.html');await p.waitFor("document.querySelector('#box')&&window.onHost.includes('ready')");
  await size(308,280);
  const show=async id=>{
    await E(`ch.onmessage({data:{from:'main',chat:${JSON.stringify(id)},name:'A long example chat title',who:'Opus',busy:true,still:true,look:{'--chat-size':'19px','--chat-height':'1.8'},asks:[],msgs:Array.from({length:12},(_,i)=>({id:String(i),label:'Opus',html:'A reply about a trail.'}))}});true`);
    await wait(150);
  };
  await show('first');
  ok(await inside('#stop')&&await inside('#big')&&await inside('#top')&&await inside('#send'),'floating window controls fit at the minimum client size');
  await p.type('#box','First draft. '.repeat(22));await wait(140);
  ok(await height('#log')>130&&await E("getComputedStyle(document.querySelector('article>div')).fontSize==='19px'"),'a long floating draft leaves half the window for readable replies');
  await show('second');
  ok(await E("document.querySelector('#box').value===''"),'switching the floating chat does not carry over another draft');
  await p.type('#box','Second draft');await show('first');
  ok(await E("document.querySelector('#box').value.startsWith('First draft')"),'returning to the first floating chat restores its draft');
  await E("document.querySelector('#log').scrollTop=0");await wait(130);
  ok(await inside('#latest'),'scrolling back reveals Jump to latest');
  await p.click('#latest');await wait(120);
  ok(await E("log.scrollHeight-log.scrollTop-log.clientHeight<2&&document.querySelector('#latest').hidden"),'Jump to latest returns to the conversation end');
  await E("ch.onmessage({data:{from:'main',gone:'Chat closed'}});true");
  ok(await E("document.querySelector('#send').disabled&&box.disabled&&box.value.startsWith('First draft')"),'closed floating chats cannot silently consume a draft');
  ok(!p.errors.length,'no renderer errors');
  if(p.errors.length)console.log(p.errors.slice(0,4));
}catch(e){bad++;console.log('FAIL '+e.stack)}
finally{if(local.listening)local.close();await p.close();await t.stop()}
console.log(n+' passed, '+bad+' failed');
process.exit(bad?1:0);
