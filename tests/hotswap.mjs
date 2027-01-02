// All providers are local fixtures. No live profiles or API calls.
import fs from 'node:fs';
import path from 'node:path';
import {start} from './launch.mjs';
import {open} from './page.mjs';
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1280,height:820}),part=process.argv[3];
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),cur='tandemTabs.find(tandemTabs.active)';
let passed=0,failed=0;
function check(value,label,detail=''){
  if(value)passed++;else failed++;
  console.log((value?'PASS ':'FAIL ')+label+(value?'':' '+JSON.stringify(detail).slice(0,500)));
}
const model=(provider,id)=>({kind:'model',id:provider+'|'+id,provider,model:id,label:id});
const O=model('claude','claude-opus-5-6'),S=model('claude','claude-sonnet-5-6'),A=model('codex','gpt-test-a'),B=model('codex','gpt-test-b');
const ill=data=>fs.writeFileSync(path.join(t.state,'sick.json'),JSON.stringify(data));
async function make(list=[S],team=null){
  await p.eval("(()=>{tandemTabs.newChat();const t="+cur+";tandemTabs.setMembers(t,"+JSON.stringify(list)+");t.cwd="+JSON.stringify(t.project)+";t.tools='edit';"+
    (team?"t.mode='team';t.team="+JSON.stringify(team)+";":'')+"tandemTabs.persist(t);tandemTabs.paint()})()");
  await sleep(250);
}
const choose=id=>p.eval('tandemTabs.hotSwap.set('+cur+','+JSON.stringify(id)+')');
const choice=()=>p.eval('tandemTabs.hotSwap.get('+cur+')');
async function say(text){
  const before=t.calls().length;
  await p.type('.cxComposer textarea',text);await p.key('Enter');await sleep(400);
  await p.waitFor('!tandemTabs.kit.runs.has(tandemTabs.active)',45000);
  await sleep(180);
  return t.calls().slice(before).filter(c=>c.prompt);
}
const state=()=>p.eval(cur+'.msgs.map(m=>[m.who,m.hotFor,m.error,m.text?.slice(-140)])');
try{
  await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN&&window.tandemPlus');await sleep(900);
  if(part==='agent'){
    const agent={id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'};
    await make([agent]);await choose(B.id);
    await p.eval('S.agents.claude.blockedUntil=Date.now()+120000');
    const l=await say('SAY(AGENT)');
    check(l.length===1&&l[0].who==='codex'&&(await state()).at(-1)[1]===agent.id,'a known exhausted full agent is skipped',await state());
    await make();await choose(B.id);
    ill({[S.model]:'limit',[B.model]:'delay'});
    const before=t.calls().length;
    await p.type('.cxComposer textarea','SAY(REOPEN)');await p.key('Enter');
    await p.waitFor(cur+'.msgs.some(m=>m.hotFor&&m.streaming)',15000);
    await p.eval('tandemTabs.flush()');await p.reload();
    await p.waitFor('window.tandemTabs&&tandemTabs.active&&'+cur+'.msgs.some(m=>m.hotFor&&!m.streaming&&m.text&&!m.error)&&!tandemTabs.kit.runs.has(tandemTabs.active)',25000);
    const calls=t.calls().slice(before).filter(c=>c.prompt&&c.who==='codex');
    check(calls.length===1,'reloading a handoff attaches to the same backup request',calls.length);
    check((await state()).filter(x=>x[1]).length===1,'reload retains only one backup message',await state());
  }else if(part==='solo'){
    await make();
    const pool=await p.eval(`(()=>{
      const api=window.tandemConnect,model={id:'cloud|demo:one',kind:'model',provider:'cloud',model:'demo:one',label:'Demo'};
      let balance;
      try{
        window.tandemConnect={models:[model],knownEmpty:()=>balance,credit(){throw Error('Unexpected account request')}};
        const t=${cur},before=t.tools;t.tools='off';
        const available=()=>tandemTabs.hotSwap.options(t).some(x=>x.id===model.id);
        const unknown=available();balance=true;const empty=available();t.tools=before;
        return {unknown,empty};
      }finally{window.tandemConnect=api}
    })()`);
    check(pool.unknown&&!pool.empty,'backup selection skips a known empty connection without probing other accounts',pool);
    ill({[S.model]:'limit'});
    let l=await say('SAY(ONE)');
    check(!await choice()&&l.length===1&&!(await state()).some(x=>x[1]),'off by default and never sends to another provider',await state());
    await p.eval("document.querySelector('#logDock .tab[data-tab=usage]').click()");
    await p.click('button.ugHot');
    check(await p.eval("document.querySelector('.ugSwap input[value=off]').checked"),'Usage opens the setting switched off');
    await p.click('.ugSwap input[value=pick]');
    const ids=await p.eval("[...document.querySelectorAll('.ugChoices input')].map(x=>x.value)");
    check(ids.includes(B.id)&&!ids.some(x=>x.startsWith('claude|')),'picker excludes the same exhausted account',ids);
    await p.type('.ugFind','gpt-test-b');
    await p.click('.ugSwap input[value="codex|gpt-test-b"]');
    await p.screenshot('shots/hotswap.png');
    await p.click('.ugSwap header button');
    check(!await choice(),'closing a draft does not consent');
    await p.click('button.ugHot');await p.click('.ugSwap input[value=pick]');
    await p.click('.ugSwap input[value="codex|gpt-test-b"]');
    await p.click('.ugSwap button[data-save=hot]');
    check(await choice()===B.id,'a specific model is saved');
    await p.eval('tandemTabs.flush()');await p.reload();await p.waitFor('window.tandemTabs&&tandemTabs.active&&TOKEN');await sleep(850);
    check(await choice()===B.id,'selection survives reopening the chat');
    l=await say('SAY(TWO)');let msgs=await state();
    check(l.length===2&&msgs.at(-1)[0]===B.id&&msgs.at(-1)[1]===S.id&&!msgs.at(-1)[2],'exactly the selected backup finishes the turn',msgs);
    check(l.at(-1)?.prompt.includes('TWO')&&l.at(-1)?.prompt.includes('Check what is already there'),'backup gets the request and continuation instructions');
    check(await p.eval('tandemTabs.kit.members('+cur+').map(m=>m.id).join()')===S.id,'original model remains selected');
    await p.eval("document.querySelector('[data-view=split]').click()");
    check(await p.eval("document.querySelector('.cxPaneCol').innerText.toLowerCase().includes('gpt-test-b says')"),'the backup reply is visible in split view',msgs);
    await p.eval("document.querySelector('[data-view=unified]').click()");
    ill({[S.model]:'limit',[B.model]:'limit'});l=await say('SAY(THREE)');
    check(l.length===2&&!!(await state()).at(-1)[2],'a backup reaching its own limit stops without a third attempt',await state());
    ill({[S.model]:'rate'});l=await say('SAY(FOUR)');
    check(l.length===1&&!!(await state()).at(-1)[2],'temporary throttling does not send the chat elsewhere',await state());
    ill({});l=await say('SAY(FIVE)');
    check(l.length===1&&(await state()).at(-1)[0]===S.id,'the original is used again once available');
    await make();check(!await choice(),'another chat stays off');
    await choose('codex|removed');ill({[S.model]:'limit'});l=await say('SAY(SIX)');
    check(l.length===1&&/No compatible backup/.test((await state()).at(-1)[2]),'missing explicit model never falls through to automatic',await state());
    await choose('auto');ill({[S.model]:'credits'});l=await say('SAY(SEVEN)');
    check(l.length===2&&(await state()).at(-1)[1]===S.id,'a credit limit can also hand off',await state());
    await choose('');check(!await choice(),'Off clears the saved choice');
  }else{
    const team={planner:O.id,builders:[S.id],auditor:A.id,approve:false,fixes:0};
    ill({[O.model]:'limit'});await make([O,S,A,B],team);
    let l=await say('ALLPASS make the files');
    check(await p.eval(cur+".pipe.stage==='done'")&&!(await state()).some(x=>x[1]),'Hot swap off: the team itself takes over at a usage limit',await state());
    await make([O,S],{planner:O.id,builders:[S.id],auditor:O.id,approve:false,fixes:0});l=await say('ALLPASS make the files');
    check(l.length===1&&await p.eval(cur+".pipe.stage==='failed'"),'Hot swap off: nobody outside the team is asked',await state());
    await make([O,S,A,B],team);await choose(B.id);
    l=await say('ALLPASS make the files');
    const msgs=await state();
    check(await p.eval(cur+".pipe.stage==='done'"),'a selected backup can finish a team job',msgs);
    check(msgs.some(x=>x[1]===O.id&&x[0]===B.id)&&msgs.some(x=>x[1]===S.id&&x[0]===B.id),'backup handles both planning and building',msgs);
    check(l.filter(c=>c.who==='claude').length===1,'later tasks skip the exhausted account during this job',l.map(x=>x.who));
    check(await p.eval(cur+'.pipe.tasks.every(x=>x.by==='+JSON.stringify(B.id)+')'),'board credits the model that did the work');
    await make([O,S],{planner:O.id,builders:[S.id],auditor:O.id,approve:false,fixes:0,chosenOnly:false});await choose(B.id);ill({[S.model]:'limit'});l=await say('ALLPASS make the files');
    check(await p.eval(cur+".pipe.stage==='done'&&"+cur+".pipe.tasks.every(x=>/^gpt-test-b$/i.test(x.who)&&x.by==="+JSON.stringify(B.id)+")"),'a backup from outside the team builds, and the board names it',await state());
    await make([S,A]);await choose('auto');ill({[S.model]:'limit'});
    l=await say('SAY(BOTH)');
    const both=await state();
    check(both.filter(x=>x[0]===A.id).length===1&&both.some(x=>x[0]===B.id&&x[1]===S.id),'Together uses a distinct backup instead of asking the same model twice',both);
  }
  check(!p.errors.length,'no page errors',p.errors);
}catch(e){check(false,'stopped',e.message);console.log('  - '+JSON.stringify(p.errors).slice(0,450));await p.screenshot('shots/fail-hotswap-'+part+'.png').catch(()=>{})}
finally{await p.close();await t.stop()}
console.log(passed+' passed, '+failed+' failed');process.exitCode=failed?1:0;
