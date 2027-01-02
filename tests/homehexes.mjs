// Home's hexagons: every AI, the slide, the pulse, the terminals, and the live wallpaper in their place. No real chats, models or Wallpaper Engine.
import {start} from './launch.mjs';
import {open} from './page.mjs';
import {PROVIDERS} from '../board/connect.mjs';
// The wall has 14 faces. OpenAI and Claude API share the Codex and Claude ones; the others have no drawn mark yet.
const LATER=['openai','anthropic','minimax','cohere','groq','cerebras','sambanova','nvidia','together','fireworks','deepinfra','huggingface'];
// Stands in for the desktop app: one scene, shown underneath the page.
const fake="(()=>{const on=[],say=d=>setTimeout(()=>on.forEach(f=>f({data:d})),20);window.wallSent=[];window.chrome=window.chrome||{};chrome.webview={addEventListener:(t,f)=>{if(t==='message')on.push(f)},removeEventListener(){},postMessage(m){if(typeof m!=='string'||!m.startsWith('wall:'))return;const d=JSON.parse(m.slice(5));wallSent.push(d.op);if(d.op==='list')say({type:'wallLibrary',running:true,items:[{id:'1',kind:'scene',title:'Test scene',preview:'',video:''}]});if(d.op==='open')say({type:'wallNative',id:d.id,on:true})}}})()";
const t=await start({port:+process.argv[2]||48821}),p=await open(t,{width:1080,height:1880,init:fake}),wait=ms=>new Promise(r=>setTimeout(r,ms));
let n=0,bad=0;const ok=(v,name)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+name)},move=(x,y)=>p.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}),shot=async name=>{if(process.env.SHOTS)await p.screenshot(process.env.SHOTS+'/'+name+'.png')};
try{
  await p.waitFor('window.homeHexes?.ready');if(await p.eval("document.querySelector('#tHome').hidden"))await p.click('#goHome');
  await wait(300);ok(await p.eval('homeHexes.running&&homeHexes.shown'),'the hexagons move while Home is open');
  const names=await p.eval('homeHexes.names');ok(names.length===14&&['Claude','Codex',...PROVIDERS.filter(x=>!LATER.includes(x.id)).map(x=>x.name)].every(x=>names.includes(x)),'the 14 AIs with a drawn mark are there');
  for(const [w,h] of [[1080,1880],[1920,1040],[1280,720],[700,800]]){
    await p.resize(w,h);await wait(200);
    const see=await p.eval("(()=>{const s=new Set(),t=homeHexes.canvas.getBoundingClientRect().top;for(let x=20;x<innerWidth;x+=24)for(let y=t+10;y<innerHeight-80;y+=24)s.add(homeHexes.hit(x,y).name);const c=homeHexes.canvas,y=innerHeight*.7,x=innerWidth*.45;homeHexes.at(20);const p=homeHexes.hit(x,y),edge=()=>{for(let k=innerWidth;k>-600;k--){const q=homeHexes.hit(k,y);if(q.col===p.col&&q.row===p.row)return k}},from=edge();homeHexes.at(22);const k=edge();return {all:s.size,left:from-k,wide:c.width>=innerWidth-20}})()");
    ok(see.all===14&&see.left>8&&see.left<250&&see.wide,'all 14 are on screen and slide left at '+w+'x'+h+' ('+Math.round(see.left)+' px in 2 s)');
  }
  await p.resize(1080,1880);await wait(300);
  // The pixels, not only the numbers: the pulse goes from the top right to the bottom left, in one AI's colour.
  const glow=await p.eval("(()=>{const c=homeHexes.canvas,g=c.getContext('webgl2'),read=(fx,fy)=>{const w=c.width*.24|0,h=c.height*.14|0,b=new Uint8Array(w*h*4);g.readPixels(c.width*fx|0,c.height*(1-fy)-h|0,w,h,g.RGBA,g.UNSIGNED_BYTE,b);let s=0;for(let i=0;i<b.length;i+=4)s+=b[i]+b[i+1]+b[i+2];return s/(w*h)};const T=homeHexes.turn,out=[];for(const f of [.44,.53,.64]){homeHexes.at(T*4+T*f);out.push([read(.46,.42),read(.06,.42),read(.16,.78)])}return out})()");
  const peak=i=>glow.map(x=>x[i]).indexOf(Math.max(...glow.map(x=>x[i])));ok(await p.eval("(()=>{const w=x=>{const y=1100,a=homeHexes.hit(x,y);let l=x,r=x;const same=k=>{const q=homeHexes.hit(k,y);return q.col===a.col&&q.row===a.row};while(same(l))l--;while(same(r))r++;return r-l};return w(900)>w(200)*1.7})()"),'hexagons are close on the right and far away on the left');
  ok(peak(0)===0&&peak(2)===2,'the pulse crosses from the near top right to the far bottom left');
  const turn=await p.eval("(()=>{const o=[];for(let i=0;i<14;i++){homeHexes.at(homeHexes.turn*i+1);o.push(homeHexes.pulse.name)}return o})()");ok(new Set(turn).size===14&&await p.eval('homeHexes.turn')>=6,'each pulse takes the next AI\'s colour, slowly');
  await move(400,1300);await wait(700);const o=await p.eval('homeHexes.open');ok(o.some(x=>x.on>.9),'pointing at a hexagon opens its terminal');await shot('hex-hover');
  await move(500,400);await wait(1200);ok(!(await p.eval('homeHexes.open')).length,'it closes when the cursor leaves, and stays closed over Home');
  const pace=await p.eval("new Promise(r=>{let a=[],l=0;const f=t=>{if(l)a.push(t-l);l=t;a.length<150?requestAnimationFrame(f):r(a.sort((x,y)=>x-y)[142])};requestAnimationFrame(f)})");ok(pace<25,'95% of frames arrive within '+pace.toFixed(1)+' ms');
  ok(await p.eval("document.querySelector('.homeCredit').offsetHeight>0&&document.querySelector('.homeCredit').href==='https://omp.sh/'"),'omp is credited');
  // Appearance > Wallpaper on Home.
  const box=async()=>{await p.click('#themeBtn');await wait(150);return p.eval("(()=>{const b=document.querySelector('#homeWallSetting');return {on:b.checked,off:b.disabled}})()")};
  let b=await box();ok(!b.on&&b.off,'without a wallpaper the setting is off and cannot be used');await p.key('Escape');
  await p.eval("localStorage.tandemHomeDaily='';localStorage.wallpaper='1';localStorage.tandemHomeStart='on';sessionStorage.removeItem('tandemEntered')");await p.reload();await wait(600);await p.waitFor('window.homeHexes?.ready');
  if(await p.eval("document.querySelector('#tHome').hidden"))await p.click('#goHome');await wait(500);
  ok(await p.eval("homeHexes.running&&!wallSent.includes('open')"),'with a wallpaper chosen, Home still shows the hexagons and starts no scene');
  b=await box();ok(!b.on&&!b.off,'the setting can now be used');await p.click('#homeWallSetting');await p.waitFor("document.documentElement.classList.contains('nativeWall')",4000);await wait(200);await p.key('Escape');await wait(200);
  // A picture under the page, where the desktop app puts the scene.
  await p.eval("document.body.insertAdjacentHTML('afterbegin','<div style=\"position:fixed;inset:0;z-index:-1;background:linear-gradient(160deg,#3b82a0,#d9a066)\"></div>')");
  ok(await p.eval("!homeHexes.running&&!homeHexes.shown&&!document.querySelector('#tHome').hidden&&getComputedStyle(document.documentElement).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(document.body).backgroundColor==='rgba(0, 0, 0, 0)'"),'switched on, the wallpaper shows on Home and the hexagons stop');await shot('hex-wall');
  await p.click('[data-go=resume]');await wait(300);ok(await p.eval("[...document.querySelectorAll('#app>*')].some(e=>!e.matches('.top')&&e.offsetHeight>200&&getComputedStyle(e).visibility==='visible')"),'chats show again after leaving Home');await p.click('#goHome');await wait(300);
  await box();await p.click('#homeWallSetting');await wait(300);await p.key('Escape');ok(await p.eval("homeHexes.running&&homeHexes.shown&&wallSent.at(-1)!=='open'&&wallSent.includes('park')"),'switched off, the hexagons are back and the scene rests');
  await p.click('[data-go=resume]');await wait(300);ok(!await p.eval('homeHexes.running'),'it stops when Home closes');
  await p.click('#goHome');await wait(300);ok(await p.eval('homeHexes.running'),'and starts again');
  await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await wait(300);ok(!await p.eval('homeHexes.running'),'reduced motion holds it still');
  await p.send('Emulation.setEmulatedMedia',{features:[]});await wait(200);
  ok(await p.eval("new Promise(r=>{const c=homeHexes.canvas,x=c.getContext('webgl2').getExtension('WEBGL_lose_context');x.loseContext();setTimeout(()=>x.restoreContext(),200);setTimeout(()=>r(homeHexes.ready&&homeHexes.running&&!c.getContext('webgl2').getError()),900)})"),'it comes back after the graphics driver restarts');
  // A large profile picture is shrunk smoothly for Home.
  await p.eval("(async()=>{const c=document.createElement('canvas');c.width=c.height=1600;const g=c.getContext('2d');g.fillStyle='#2f6fc4';g.fillRect(0,0,1600,1600);for(let i=0;i<90;i++){g.strokeStyle=i%2?'#ffe3da':'#c23b55';g.lineWidth=7;g.beginPath();g.arc(800,800,i*9,0,7);g.stroke()}const b=await new Promise(r=>c.toBlob(r)),d=await new Promise(r=>{const q=indexedDB.open('tandemPersonal',1);q.onsuccess=()=>r(q.result)});await new Promise(r=>{const x=d.transaction('media','readwrite');x.objectStore('media').put(b,'photo');x.oncomplete=r});d.close()})()");
  await p.reload();await p.waitFor("document.documentElement.style.getPropertyValue('--home-photo')");if(await p.eval("document.querySelector('#tHome').hidden"))await p.click('#goHome');await wait(300);
  ok(await p.eval("(async()=>{const e=document.querySelector('.homeProfile span'),v=getComputedStyle(e),i=new Image();i.src=v.backgroundImage.slice(5,-2);await i.decode();return v.backgroundRepeat==='no-repeat'&&i.naturalWidth===124})()"),'a large profile picture gets a smooth small copy on Home');await shot('hex-photo');
  ok(!p.errors.length,'no page errors '+p.errors.join(' | '));
}finally{await p.close();await t.stop()}
console.log(n+' passed, '+bad+' failed');process.exitCode=bad?1:0;
