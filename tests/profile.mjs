// Profile settings and the file window: tiles, online-only files, unsaved changes, name, pointer settings.
// node profile.mjs <port>
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';
const t=await start({port:+process.argv[2]}),p=await open(t,{width:1500,height:900}),E=p.eval,nap=ms=>new Promise(r=>setTimeout(r,ms));
let n=0,bad=0;const ok=(c,s,x)=>{c?n++:bad++;console.log((c?'PASS ':'FAIL ')+s+(c||x===undefined?'':' '+JSON.stringify(x)))},SHOT=process.env.SHOTS,shot=x=>SHOT&&p.screenshot(SHOT+'/'+x+'.png');
const btn=(s,x)=>p.click('#personal '+s,x),pics=path.join(t.project,'pics');
try{
  await p.waitFor("window.tandemTabs?.active&&window.showProfile&&S.agents?.claude");await nap(500);
  fs.mkdirSync(path.join(pics,'Old photos'),{recursive:true});
  const png=await E(`(()=>{const c=document.createElement('canvas');c.width=600;c.height=400;const x=c.getContext('2d');x.fillStyle='#7cc4ff';x.fillRect(0,0,600,400);x.fillStyle='#222';x.arc(300,200,120,0,7);x.fill();return c.toDataURL('image/png').split(',')[1]})()`);
  for(let i=0;i<17;i++)fs.writeFileSync(path.join(pics,'photo '+i+' #1 100%.png'),Buffer.from(png,'base64'));fs.writeFileSync(path.join(pics,'zz not a picture.png'),'nope');
  await E(`localStorage.lastFiles=${JSON.stringify(pics)}`);
  // One file pretends to be online only, and Windows cannot fetch it.
  await E(`(()=>{const f=window.fetch;window.__away=false;window.fetch=async(u,o)=>{if(__away&&String(u).includes('photo%203'))throw TypeError('Failed to fetch');const r=await f(u,o);if(String(u)==='/setup'&&String(o?.body).includes('"files"')){const d=await r.json();for(const x of d.files||[])if(x.name.startsWith('photo 3'))x.away=true;return new Response(JSON.stringify(d),{status:200})}return r}})()`);
  for(const v of ['stats','photo','projects','colors','fonts','style','mini','browser']){await E(`showProfile('${v}')`);await nap(450);const w=await E("(()=>{const m=document.querySelector('#personal main');return m.scrollWidth-m.clientWidth})()");ok(w<=0,v+' has no sideways scrolling',w);await shot(v)}
  await E("showProfile('photo')");await nap(300);
  ok(await E("document.querySelector('#personal .saveImages').disabled"),'nothing to save yet');
  const openPicker=async()=>{await btn('.imageActions button','Choose picture');await p.waitFor("document.querySelectorAll('.tdGrid>.tdRow').length===18");await nap(900)};
  await openPicker();await shot('picker');
  const g=await E(`(()=>{const l=[...document.querySelectorAll('.tdGrid>.tdRow')].map(b=>({r:b.getBoundingClientRect(),over:b.scrollHeight-b.clientHeight,bg:getComputedStyle(b).backgroundColor}));let hit=0;for(const a of l)for(const b of l)if(a!==b&&a.r.left<b.r.right-1&&b.r.left<a.r.right-1&&a.r.top<b.r.bottom-1&&b.r.top<a.r.bottom-1)hit++;return {hit,over:Math.max(...l.map(x=>x.over)),imgs:[...document.querySelectorAll('.tdGrid img')].filter(i=>i.naturalWidth).length,away:[...document.querySelectorAll('.tdGrid>.tdRow')].filter(b=>/Online only/.test(b.textContent)&&!b.querySelector('img')).length}})()`);
  ok(g.hit===0&&g.over<=0,'tiles do not overlap and hold their names',g);ok(g.imgs>=8,'pictures show a preview',g);ok(g.away===1,'an online-only file says so and is not fetched for a preview',g);
  await E('__away=true');await p.click('.tdGrid>.tdRow','photo 3');await p.click('.tdUse');await nap(500);
  ok(/could not download photo 3/.test(await E("[...document.querySelectorAll('.toast')].map(x=>x.textContent).join()")),'choosing it explains what to do');
  await openPicker();await p.click('.tdGrid>.tdRow','zz not');await p.click('.tdUse');await nap(400);ok(/not a picture/.test(await E("document.querySelector('#personal main').textContent")),'a broken picture is explained');
  await openPicker();await p.click('.tdGrid>.tdRow','photo 5');await p.click('.tdUse');await p.waitFor("!!document.querySelector('.pfCrop')");await nap(300);await shot('crop');await p.click('.pfCrop footer button','Apply');await nap(300);
  ok(await E("!document.querySelector('#personal .saveImages').disabled&&/Not saved yet/.test(document.querySelector('#personal main').textContent)"),'a new picture can be saved');
  await E(`(()=>{const [a,b]=document.querySelectorAll('#personal main>label input');a.value='Rin Test';a.oninput();b.value='@rin';b.oninput()})()`);await shot('photo-new');
  await E("showProfile('fonts')");await nap(300);await E("showProfile('photo')");await nap(500);
  ok(await E("document.querySelector('#personal main>label input').value==='Rin Test'&&document.querySelector('.pfPreview .pfAvatar').classList.contains('filled')"),'changes wait while you look at another page');
  await btn('.saveImages','Save');await nap(700);
  ok(await E("preferredName==='Rin Test'&&document.documentElement.classList.contains('hasPhoto')&&document.querySelector('#personal').dataset.view==='photo'&&document.querySelector('#personal .saveImages').disabled&&/@rin/.test(document.querySelector('.pfMe').textContent)"),'name, handle and picture are saved');
  await shot('photo-saved');
  await E(`(()=>{const a=document.querySelector('#personal main>label input');a.value='Oops';a.oninput()})()`);await btn('.imageActions button','Undo changes');await nap(400);
  ok(await E("document.querySelector('#personal main>label input').value")==='Rin Test','Undo changes brings back what was saved');
  // The pointer: only the settings it uses are on, and Upload asks for a picture.
  await E("showProfile('style')");await nap(300);const off=()=>E("[...document.querySelectorAll('#personal label.off')].map(l=>l.dataset.key).join()");
  ok(await off()==='pointer,width,x,y','the system pointer has nothing to set',await off());
  const shape=v=>E(`(()=>{const s=document.querySelector('#personal label.pf-select select');s.value='${v}';s.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await shape('Ring');await nap(200);ok(await off()==='x,y','a ring has a color and a size',await off());await shape('Upload');await nap(700);
  ok(await E("!!document.querySelector('.tdFiles')&&document.querySelector('#personal label.pf-select select').value==='Ring'"),'Upload asks for a picture first');
  await p.click('.tdGrid>.tdRow','photo 7');await p.click('.tdUse');await nap(800);ok(await E("document.querySelector('#personal label.pf-select select').value==='Upload'&&!!document.querySelector('.cursorSample')")&&await off()==='pointer','an uploaded pointer has click points');await shot('style-upload');
  // Closing: only a click that begins and ends outside.
  const m=(type,x,y)=>p.send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  await m('mousePressed',800,500);await m('mouseMoved',60,500);await m('mouseReleased',60,500);ok(await E("document.querySelector('#personal').open"),'letting go of the mouse outside does not close it');
  await E("showProfile('photo')");await nap(300);await openPicker();await m('mousePressed',60,500);await m('mouseReleased',60,500);await nap(200);ok(await E("document.querySelector('#personal').open&&!document.querySelector('.tdFiles')"),'a click outside closes only the file window');
  await m('mousePressed',60,500);await m('mouseReleased',60,500);await nap(200);ok(await E("!document.querySelector('#personal').open"),'the next click outside closes the profile');
  await p.reload();await p.waitFor("window.showProfile&&S.agents?.claude&&document.documentElement.classList.contains('hasPhoto')");ok(await E("preferredName")==='Rin Test','name and picture are there after a restart of the page');
  if(SHOT){await p.resize(800,620);for(const v of ['photo','style']){await E(`showProfile('${v}')`);await nap(500);await shot('small-'+v)}await btn('nav button[data-view=photo]');await nap(300);await openPicker();await shot('small-picker')}
  if(p.errors.length)ok(false,'no page errors',p.errors);
}catch(e){ok(false,e.message)}finally{await p.close();await t.stop?.()}
console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
