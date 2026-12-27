// A new person without Claude Code or Codex: every model says what is missing, with the button that fixes it.
import {start} from './launch.mjs';import {open} from './page.mjs';
const sl=ms=>new Promise(r=>setTimeout(r,ms)),none='C:/nowhere/none.exe',cur='tandemTabs.find(tandemTabs.active)';let good=0,bad=0;
const ok=(v,n,x)=>{v?good++:bad++;console.log((v?'PASS ':'FAIL ')+n+(v?'':' '+JSON.stringify(x)))};
const t=await start({port:+process.argv[2]||50840,tools:{claude:none,codex:none}}),p=await open(t,{width:1200,height:800});
try{
  await p.waitFor('window.tandemTabs&&TOKEN');await sl(1200);
  for(const [m,app] of [[{id:'claude|claude-opus-5-6',kind:'model',provider:'claude',model:'claude-opus-5-6',label:'Opus'},'Claude Code'],[{id:'codex|gpt-6.3-astra',kind:'model',provider:'codex',model:'gpt-6.3-astra',label:'Astra'},'Codex'],[{id:'agent:claude',kind:'agent',provider:'claude',model:'claude',label:'Claude'},'Claude Code'],[{id:'agent:codex',kind:'agent',provider:'codex',model:'codex',label:'Codex'},'Codex']]){
    await p.eval('tandemTabs.newChat();tandemTabs.setMembers('+cur+',['+JSON.stringify(m)+']);tandemTabs.paint()');await sl(300);
    await p.click('.cxComposer textarea');await p.type('','make me a website');await p.key('Enter');
    const said="document.querySelector('.cxFeed')?.innerText||''";let s='';for(let i=0;i<40&&!s.includes('Set up '+app);i++){await sl(250);s=await p.eval(said)}
    ok(s.includes('Set up '+app)&&s.includes('is not installed on this PC'),m.id+' says what is missing, with a button',s.slice(-300));
  }
  await p.eval("[...document.querySelectorAll('.cxFeed button')].find(b=>/^Set up /.test(b.innerText)).click()");await sl(800);
  ok(await p.eval("!!document.querySelector('#welcomeDlg[open]')"),'the button opens the setup');
  ok(!p.errors.length,'no errors on the page',p.errors);
}catch(e){ok(false,'stopped',e.message)}
await p.close();await t.stop();console.log(good+' passed, '+bad+' failed');process.exit(bad?1:0);
