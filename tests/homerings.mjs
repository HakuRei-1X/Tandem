// Home's backdrop, the AI names on it and the omp credit. No real chats or models.
import {start} from './launch.mjs';
import {open} from './page.mjs';
import {PROVIDERS} from '../board/connect.mjs';
const t=await start({port:+process.argv[2]||48821}),p=await open(t,{width:1440,height:900}),wait=ms=>new Promise(r=>setTimeout(r,ms));
let n=0,bad=0;const ok=(v,name)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+name)};
try{
  await p.waitFor('window.homeRings');
  if(await p.eval("document.querySelector('#tHome').hidden"))await p.click('#goHome');
  await wait(500);
  ok(await p.eval('homeRings.running'),'the backdrop moves while Home is open');
  const names=await p.eval("[...document.querySelectorAll('.homeAIs li')].map(x=>x.textContent)");
  ok(names.length===14&&['Claude','Codex',...PROVIDERS.map(x=>x.name)].every(x=>names.includes(x)),'every AI Tandem connects to is named: '+names.join(', '));
  ok(await p.eval("[...document.querySelectorAll('.homeAIs li')].every(x=>x.querySelector('svg'))"),'every name has its mark');
  const clear=()=>p.eval(`(()=>{const c=[...document.querySelectorAll('#tHome nav button,#tHome .homeShelf,#tHome footer,#tHome h1')].filter(x=>x.offsetWidth).map(x=>x.getBoundingClientRect());
    return [...document.querySelectorAll('.homeAIs li,.homeNote')].filter(x=>x.offsetWidth).every(x=>{const r=x.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=52&&r.bottom<=innerHeight&&(x.matches('li')||[...document.querySelectorAll('.homeAIs li')].every(l=>{const b=l.getBoundingClientRect();return !(r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)})&&x.scrollWidth<=x.clientWidth)&&!c.some(b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)})})()`);
  for(const [w,h] of [[1920,1040],[1600,900],[1440,900],[1280,720],[1080,1920],[1080,1880],[700,800]]){
    await p.resize(w,h);await wait(300);ok(await clear(),'names and notes stay on screen, whole and clear of each other at '+w+'x'+h);
    await p.eval('homeRings.at(6)');if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/home-'+w+'.png');
  }
  await p.resize(1080,1920);await wait(300);ok(await p.eval("document.querySelector('.homeAIs li').offsetWidth>0"),'a tall window shows the names');
  await p.resize(1440,900);await wait(300);await p.eval('homeRings.at(14)');if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/home-pass.png');
  {const ms=await p.eval('homeRings.cost()');ok(ms<12,'a frame is cheap: '+ms.toFixed(1)+' ms')}
  // A cursor on the coral ring: the ring eases aside in fine cubes, then comes back.
  ok(await p.eval('homeRings.rings')===4,'four rings');
  const moved=()=>p.eval('homeRings.moved'),calm=await moved();
  await p.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:1240,y:560});await wait(60);const early=await moved();await wait(700);const full=await moved(),dust=await p.eval('homeRings.cubes');
  if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/home-cursor.png');
  ok(calm<1&&early<full&&full>20&&full<=48,'the rings ease away from the cursor: '+[calm,early,full].map(x=>x.toFixed(1)).join(' > '));
  ok(dust>0&&dust<.3,'only small parts are cubes: '+(dust*100).toFixed(1)+'%');
  await p.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:720,y:20});await wait(2600);ok(await moved()<2,'and drift back once it leaves');
  ok(await p.eval("document.querySelector('.homeCredit').offsetHeight>0&&document.querySelector('.homeCredit').href==='https://omp.sh/'"),'omp is credited');
  await p.click('[data-go=chats]');await wait(300);ok(!await p.eval('homeRings.running'),'it stops when Home closes');
  await p.click('#goHome');await wait(300);ok(await p.eval('homeRings.running'),'and starts again');
  await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await wait(300);ok(!await p.eval('homeRings.running'),'reduced motion holds it still');
  ok(!p.errors.length,'no page errors '+p.errors.join(' | '));
}finally{await p.close();await t.stop()}
console.log(n+' passed, '+bad+' failed');process.exitCode=bad?1:0;
