// Recovery after edits, missing attachments and interrupted saves. Uses only disposable data.
import {start} from './launch.mjs';
import {open} from './page.mjs';
// Simulate a failed first history read only when deliberately armed for the next reload.
const init=`if(sessionStorage.failFirstList){
  const request=window.fetch;
  window.fetch=(url,options)=>{
    if(sessionStorage.failFirstList&&url==='/chat-log'&&JSON.parse(options.body).action==='list'){
      delete sessionStorage.failFirstList;
      return Promise.resolve(Response.json({error:'Test failure'},{status:500}));
    }
    return request(url,options);
  };
}`;
const t=await start({port:+process.argv[2]}),p=await open(t,{init});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let good=0,bad=0;
const check=(ok,name)=>{if(ok)good++;else bad++;console.log((ok?'PASS ':'FAIL ')+name)};
const E=s=>p.eval(s),input='.cxComposer textarea';
const active="tandemTabs.find(tandemTabs.active)",value=()=>E('tandemTabs.box.value');
const chat=s=>E("(()=>{const T=tandemTabs,t=T.find(T.active);"+s+"})()");
const save=()=>E("tandemTabs.flush()");
const refresh=async id=>{
  await save();await sleep(730);await p.reload();
  await p.waitFor("!!window.tandemTabs&&tandemTabs.active==="+JSON.stringify(id)+"&&!!TOKEN");
  await sleep(480);
};
const disk=()=>E("post('/chat-log',{action:'list'}).then(r=>r.json()).then(d=>d.chats)");
const queue=async q=>chat("t.queue=["+JSON.stringify(q)+"];t.held=true;T.persist(t);T.paint();return true");
const edit=()=>p.click('[data-q=edit]');
const group=[{id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'},
  {id:'claude|claude-sonnet-5-6',kind:'model',provider:'claude',model:'claude-sonnet-5-6',label:'Sonnet'}];
const note={id:'qa',text:'Check the example',to:[group[0].id]};
const picture=await E("document.createElement('canvas').toDataURL('image/jpeg')");
const withPic={...note,pics:[{thumb:picture,src:picture}]};
try{
  await p.waitFor('!!window.tandemTabs?.active&&!!TOKEN');await sleep(710);
  const id=await chat("T.setMembers(t,"+JSON.stringify(group)+");t.name='Queue test';t.cwd="+JSON.stringify(t.project)+";T.persist(t);T.paint();T.kit.side();return t.id");
  await queue(note);await p.click('[data-q=drop]');
  check(await E("!!document.querySelector('[data-q=undo]')")&&!await chat('return t.queue.length'),'removing a queued item offers Undo');
  await p.click('[data-q=undo]');
  check(await chat('return t.held&&t.queue.length===1&&!t.msgs.length&&t.queue[0].to[0]===t.members[0].id'),'Undo restores the original audience on hold');
  for(const reload of [false,true]){
    if(reload)await queue(note);
    await edit();await p.type('',' again');
    if(reload)await refresh(id);
    check(await E("document.querySelector('.cxAudience')?.textContent==='To Opus'")&&(await value()).includes('again'),'edited draft shows the original recipient'+(reload?' after reload':''));
    const audience=()=>E("[...document.querySelectorAll('.cxToChip[data-on=true]')].map(b=>b.dataset.id)");
    check((await audience()).join()===note.to[0]&&await E("tandemTabs.box.placeholder==='Message Opus'"),'model buttons match the selected recipient'+(reload?' after reload':''));
    if(!reload){
      await p.click('.cxToChip>button:first-child','Sonnet');
      check((await audience()).length===2&&await E("document.querySelector('.cxAudience').textContent.includes('Sonnet')"),'the model buttons can change the audience for this message');
      await p.click('.cxToChip>button:first-child','Sonnet');
    }
    const count=await chat('return t.msgs.length');
    await p.click(input);await p.key('Enter');
    await p.waitFor(active+'.msgs.length>'+count+'&&!tandemTabs.kit.runs.has(tandemTabs.active)',20000);
    check((await audience()).length===2,'the usual audience returns after sending');
    const got=await chat('return t.msgs.slice('+count+').map(m=>({who:m.who,to:m.to}))');
    check(got.length===2&&got[0].to?.length===1&&got[0].to[0]===note.to[0]&&got[1].who===note.to[0],'only Opus answers an edited queue entry'+(reload?' after reload':''));
  }
  const messageIds=()=>chat("return JSON.stringify(t.msgs.map(m=>m.id))");
  const order=await messageIds();
  await p.click('.cxFeed .cxMsg button','More');await p.click('.cxFeed .cxMsg button','Remove');
  check(await messageIds()!==order&&await E("!!document.querySelector('[data-q=undo]')"),'removing a chat message offers Undo');
  await p.click('[data-q=undo]');
  check(await messageIds()===order&&!await chat('return T.kit.runs.has(t.id)'),'Undo restores the conversation order without sending anything');
  // Editing a sent message goes on in a new chat, for the same model. The old chat stays as it was.
  const prior=await chat('return t.msgs.length'),above=await chat('return t.msgs.length-4');
  await E("[...document.querySelectorAll('.cxFeed .cxMsg')].filter(x=>x.classList.contains('you')||x.dataset.who==='you').at(-1)?.querySelectorAll('button').forEach(b=>{if(b.textContent==='Edit')b.click()})");
  await p.waitFor("!!document.querySelector('.cxContinue[open]')");
  await E("(x=>{x.value='Review again';x.oninput()})(document.querySelector('.cxContinue textarea'))");await p.click('.cxContinue button','Continue from here');
  await p.waitFor('tandemTabs.active!=='+JSON.stringify(id)+'&&!tandemTabs.kit.runs.has(tandemTabs.active)&&'+active+".msgs.at(-1)?.who!=='you'&&"+active+'.msgs.length>1',20000);
  check(await chat("const m=t.msgs.slice(-2);return m[0].text==='Review again'&&m[1].who===t.members[0].id"),'the edited message goes to exactly the model it was for, in a new chat');
  check(await E("tandemTabs.find("+JSON.stringify(id)+").msgs.length")===prior,'the old chat is unchanged');
  await E('tandemTabs.open('+JSON.stringify(id)+')');await p.waitFor('tandemTabs.active==='+JSON.stringify(id));await sleep(300);
  await queue({...note,to:['removed-model']});
  const before=await chat('return t.msgs.length');
  check(await E("!document.querySelector('[data-q=hold]')&&document.querySelector('.cxQueue').innerText.includes('Choose a recipient')"),'a removed recipient blocks Resume');
  await edit();await p.key('Enter');await sleep(300);
  check(await chat('return t.msgs.length')===before&&await value()===note.text,'a missing recipient cannot silently turn into everyone');
  await p.click('.cxAudience');await p.click('.cxMenu .cxOpt','Sonnet');await p.click(input);await p.key('Enter');
  await p.waitFor(active+'.msgs.length>'+before+'&&!tandemTabs.kit.runs.has(tandemTabs.active)',20000);
  check(await chat("return t.msgs.at(-1).who===t.members[1].id&&t.msgs.at(-2).to?.length===1"),'the user can choose a new recipient');
  await queue(withPic);await save();
  const saved=(await disk()).find(x=>x.id===id);
  check(saved?.queue?.[0]?.requiredPics===1&&!JSON.stringify(saved.queue).includes('base64'),'the queue remembers picture counts without writing image data');
  await refresh(id);
  check(await E("!document.querySelector('[data-q=hold]')&&!!document.querySelector('.cxQueue [data-q=edit]')&&document.querySelector('.cxQueue').innerText.includes('Reattach 1 picture')"),'a missing picture prevents accidental Resume');
  await edit();const count=await chat('return t.msgs.length');await p.key('Enter');await sleep(220);
  check(await chat('return t.msgs.length')===count&&await value()===note.text&&await E("!!document.querySelector('.cxSkipPics')"),'Enter waits for a picture or explicit removal');
  await p.click('.cxSkipPics');await p.key('Enter');
  await p.waitFor(active+'.msgs.length>'+count+'&&!tandemTabs.kit.runs.has(tandemTabs.active)',20000);
  check(await chat('return !t.msgs.at(-2).shots&&t.msgs.at(-1).who===t.members[0].id'),'sending without a picture is an explicit choice');
  await queue(withPic);await refresh(id);await edit();
  await E("tandemTabs.attach({pics:"+JSON.stringify(withPic.pics)+"})");
  check(await E("!document.querySelector('.cxSkipPics')&&!!document.querySelector('.cxPic img')"),'reattaching the missing picture clears the warning');
  await p.click(input);await p.key('Enter');
  await p.waitFor("!tandemTabs.kit.runs.has(tandemTabs.active)&&!tandemTabs.box.value",20000);
  check(await chat('return t.msgs.at(-2).shots?.length===1&&t.msgs.at(-1).who===t.members[0].id&&!t.msgs.at(-1).error'),'a replacement picture reaches the intended chat');
  // Simulate a full disk, a logical error, and a failure to remove a saved chat.
  const installFaults=()=>E(`(()=>{
    const request=window.fetch;
    window.testFault='';
    window.fetch=(url,init)=>{
      if(String(url)==='/chat-log'&&testFault){
        const b=JSON.parse(init.body);
        if(b.action===testFault||testFault==='logical'&&b.action==='save')
          return Promise.resolve(Response.json({error:'Test failure'},{status:testFault==='logical'?200:500}));
      }
      return request(url,init);
    };
  })()`);
  await installFaults();
  await chat("window.testFault='save';t.name='Research';t.msgs=Array.from({length:120},(_,n)=>({id:'test'+n,time:Date.now()+n,who:'you',text:'Test note '+n}));T.persist(t);T.paint();T.kit.side();return true");
  await save();
  const warning="document.querySelector('.cxStorage')?.innerText||''";
  check((await E(warning)).includes('Retry')&&(await E(warning)).includes('Save a copy')&&await E("document.querySelector('.cxSaved').textContent==='Unsaved changes'"),'a failed save stays visible with recovery actions');
  await E("window.testFault='logical'");await save();
  check((await E(warning)).includes('Retry'),'a server error in a successful HTTP response still needs a retry');
  await E("window.testFault=''");await p.click('.cxStorage button','Retry');
  await p.waitFor("document.querySelector('.cxStorage').hidden&&document.querySelector('.cxSaved').textContent==='Saved on this PC'");
  check((await disk()).find(x=>x.id===id)?.msgs.length===120,'Retry saves the entire conversation');
  await refresh(id);
  check(await chat("return t.msgs.length===120&&t.msgs[0].text==='Test note 0'"),'messages older than the browser cache return after reload');
  const option=async label=>{
    await E("document.querySelector('.cxItem[aria-current=true] .cxDots').click();true");await p.click('.cxMenu .cxOpt',label);
  };
  await option('Make this chat temporary');
  check(await E("document.querySelector('#question').open&&document.querySelector('#askBody').textContent.includes('removes its saved history')"),'making a saved conversation temporary explains the loss');
  await p.click('#question button','Cancel');await sleep(200);
  check(!await chat('return t.temp')&&(await disk()).some(x=>x.id===id)&&await E("localStorage.tandemTabs.includes('Research')"),'cancelling preserves the saved copy and browser cache');
  await option('New temporary chat');
  check(await chat('return t.temp&&!t.msgs.length&&t.members.length===2')&&(await E(warning)).includes('Temporary chat'),'a new temporary conversation starts empty and visibly marked');
  check((await disk()).some(x=>x.id===id),'a new temporary chat leaves its source alone');
  await option('Continue in a new chat');
  check(await chat('return !!t.temp'),'branching a temporary conversation keeps the new copy temporary');
  await p.click('.cxItem','Research');
  await installFaults();await E("window.testFault='delete'");
  await option('Make this chat temporary');await p.click('#accept');await sleep(360);
  check(!await chat('return t.temp')&&(await disk()).some(x=>x.id===id),'failed removal leaves saved history visible');
  await E("window.testFault=''");
  await E("window.cacheLimit=Object.getOwnPropertyDescriptor(window,'localStorage');const real=localStorage;Object.defineProperty(window,'localStorage',{configurable:true,value:new Proxy(real,{get(target,k){const v=target[k];return typeof v==='function'?v.bind(target):v},set(target,k,v){if(k==='tandemTabs')throw Error('Test quota');target[k]=v;return true}})});true");
  await option('Make this chat temporary');await p.click('#accept');await sleep(230);
  check(!await chat('return t.temp')&&(await disk()).some(x=>x.id===id),'a blocked browser cache cannot cause a false temporary status');
  await E("Object.defineProperty(window,'localStorage',window.cacheLimit);true");
  await option('Make this chat temporary');await p.click('#accept');
  await p.waitFor(active+'.temp===true');
  check(!(await disk()).some(x=>x.id===id)&&await E("!localStorage.tandemTabs.includes('Research')")&&(await E(warning)).includes('Temporary chat'),'only a confirmed successful removal changes storage mode');
  await p.click('.cxStorage button','Save this chat');await p.waitFor("document.querySelector('.cxSaved').textContent==='Saved on this PC'");
  check((await disk()).find(x=>x.id===id)?.msgs.length===120,'Save this chat restores the complete conversation');
  await E("sessionStorage.failFirstList='once'");await refresh(id);
  await p.waitFor("document.querySelector('.cxStorage').textContent.includes('Saving is paused')");
  await chat("t.name='Restored history';T.persist(t);return T.flush()");
  const unchanged=(await disk()).find(x=>x.id===id);
  check(unchanged?.msgs.length===120&&unchanged?.name==='Research','failed history reads cannot replace a long chat with the browser cache');
  await p.click('.cxStorage button','Retry');
  await p.waitFor("document.querySelector('.cxSaved').textContent==='Saved on this PC'");
  const restored=(await disk()).find(x=>x.id===id);
  check(restored?.msgs.length===120&&restored?.msgs[0].text==='Test note 0'&&restored?.name==='Restored history','Retry merges the full history before resuming saves');
  const examples=[
    ["What changed? Run the tests.",false],
    ["Any updates? Don’t touch any files.",true],
    ["What changed? Run npm test.",false],
    ["What failed? Run the unit tests.",false],
    ["What changed? Do a review.",false],
    ["Don't forget to run the tests.",false],
    ["Do not make changes, just explain.",true],
    ["Tapos na ba? Paki test ito.",false],
    ["How do I run the tests?",true],
    ["Do not change any files. Run the tests.",false],
    ["What changed? Please run the tests.",false],
    ["Why is it slow? Optimize it.",false],
    ["What changed? Run the full test suite.",false],
    ["What changed? Don't run the tests.",true],
    ["Why is it slow? Make no changes.",true],
    ["What changed? Please do not edit files.",true],
    ["Why is it slow? Can I run the tests?",true],
    ["What changed? Are the tests passing?",true],
    ["What changed? Run the tests?",true],
    ["Do not make changes. What failed?",true],
    ["What is happening?",true],
    ["Tapos na ba?",true],
    ["What did we change?\nRun the tests.",false],
    ["Why is that slow? Optimize this.",false],
    ["Please do not make changes.",true],
    ["dont make the buttons too round",false],
    ["please dont change the logo",false],
    ["why is it slow? dont make it round",false],
    ["what broke? dont change any code",true],
    ["What changed? Only explain.",true],
    ["How do I run the tests?",true]
  ];
  const wrong=await E("("+JSON.stringify(examples)+").filter(([s,expected])=>tandemTabs.kit.asks(s)!==expected).map(pair=>pair[0])");
  check(!wrong.length,'mixed requests and questions are distinct across '+examples.length+' examples'+(wrong.length?' '+JSON.stringify(wrong):''));
  const teamId=await chat("const c=T.newChat(),m=t.members[0];T.setMembers(c,[m]);c.mode='team';c.name='Follow-up';c.team={planner:m.id,builders:[m.id],auditor:m.id,fixes:0,approve:true};T.persist(c);T.paint();T.kit.send(c,'What changed? Run the tests.');return c.id");
  await p.waitFor('!!document.querySelector(".cxGate .go")||!tandemTabs.kit.runs.has(tandemTabs.active)',25000);
  check(await E("!!document.querySelector('.cxGate .go')&&tandemTabs.active==="+JSON.stringify(teamId)),'the explicit task after a question reaches plan approval');
  if(await E("!!document.querySelector('.cxGate .go')"))await p.click('.cxGate button','Cancel');
  check(!p.errors.length,'no page errors');
  if(p.errors.length)console.log(p.errors.slice(0,3));
}catch(error){check(false,error.stack)}
finally{await p.close();await t.stop()}
console.log(good+' passed, '+bad+' failed');process.exit(bad?1:0);
