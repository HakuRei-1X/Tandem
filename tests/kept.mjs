// Wallpaper, fonts, colors and pictures come back when the web view's storage is emptied. Every chat has an icon.
import {start} from './launch.mjs';import {open} from './page.mjs';import fs from 'node:fs';import path from 'node:path';
const sl=ms=>new Promise(r=>setTimeout(r,ms));let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+JSON.stringify(x)?.slice(0,700)))};
const t=await start({port:+process.argv[2]}),file=path.join(t.root,'board','kept.json'),read=()=>{try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return {items:{}}}};
const until=async(f,ms=9000)=>{const end=Date.now()+ms;while(Date.now()<end){if(f())return true;await sl(150)}return false};
let i=0;for(const [p,m] of [['claude','claude-sonnet-5-6'],['cloud','deepseek:x'],['cloud','custom1:boss'],['cloud','opencode:abc'],['local','local:Phi-4'],['agent','codex']]){const a=p==='agent';await t.post('/chat-log',{action:'save',chat:{id:'icon'+(++i)+'abcd',type:'model',name:m,member:{id:a?'agent:'+m:p+'|'+m,kind:a?'agent':'model',provider:a?m:p,model:m,label:m},created:1,updated:Date.now()-i*1000,msgs:[{id:'a'+i,time:Date.now(),who:'you',text:'hi'}]}})}
const p=await open(t,{width:1400,height:900}),E=p.eval,ready=()=>p.waitFor("window.tandemTabs?.active&&TOKEN&&window.showProfile");
const wipe=async()=>{await p.send('Page.navigate',{url:'about:blank'});await sl(700);await p.send('Storage.clearDataForOrigin',{origin:t.base,storageTypes:'local_storage,indexeddb'});await sl(300);await p.goto('/');await ready();await sl(700)};
const style="JSON.parse(localStorage.personalStyle||'{}')",picture="(async()=>{const d=await new Promise((o,n)=>{const r=indexedDB.open('tandemPersonal',1);r.onsuccess=()=>o(r.result);r.onerror=n});const v=await new Promise(o=>{const r=d.transaction('media').objectStore('media').get('profileImages');r.onsuccess=()=>o(r.result)});d.close();return v?.photo?.file?[v.photo.file.size,v.photo.file.type,v.photo.ratio]:null})()";
try{
  await ready();await p.waitFor("document.querySelectorAll('.cxItem').length>=6");
  const icons=await E("[...document.querySelectorAll('.cxItem .cxIcons')].map(e=>{const k=e.firstElementChild,g=k?.querySelector('svg');return !!k&&k.getBoundingClientRect().width>8&&(g?g.querySelectorAll('path,circle,rect').length>0:k.textContent.length===1)})");
  ok(icons.length>=6&&icons.every(Boolean),'every chat has an icon that shows something',icons);
  await E("localStorage.wallpaper='workshop/123';localStorage.wallVisibility='70';localStorage.personalStyle=JSON.stringify({font:'Georgia',accent:'#ff8800'});localStorage.cxLayout='split'");
  await E("(async()=>{const c=document.createElement('canvas');c.width=60;c.height=40;c.getContext('2d').fillRect(0,0,60,40);const b=await new Promise(r=>c.toBlob(r));const d=await new Promise(o=>{const r=indexedDB.open('tandemPersonal',1);r.onsuccess=()=>o(r.result)});const s=d.transaction('media','readwrite');s.objectStore('media').put({banner:null,photo:{file:b,ratio:1.5,x:0,y:0,zoom:1}},'profileImages');await new Promise(o=>s.oncomplete=o);d.close()})()");
  await p.reload();await ready();const pic=await E(picture);
  ok(await until(()=>read().items.wallpaper==='workshop/123'&&fs.existsSync(path.join(t.root,'board/kept-pictures/profileImages.json'))),'your choices and picture get a second copy',Object.keys(read().items));
  ok(!read().items.tandemTabs,'chats are not copied into it');
  await wipe();
  const back=await E("({w:localStorage.wallpaper,v:localStorage.wallVisibility,s:"+style+",l:localStorage.cxLayout})");
  ok(back.w==='workshop/123'&&back.v==='70'&&back.s.font==='Georgia'&&back.s.accent==='#ff8800'&&back.l==='split','after losing everything, all choices are back',back);
  ok(/Georgia/.test(await E("getComputedStyle(document.body).fontFamily")),'and in use right away',await E("getComputedStyle(document.body).fontFamily"));
  const again=await E(picture);ok(again&&JSON.stringify(again)===JSON.stringify(pic),'your picture is back too, unchanged',[pic,again,fs.existsSync(path.join(t.root,'board/kept-pictures/profileImages.json')),again?'':await new Promise(r=>setTimeout(r,3000)).then(()=>E(picture))]);
  await sl(5500);await E("localStorage.clear()");ok(await (async()=>{for(let k=0;k<40;k++){if(await E("localStorage.wallpaper==='workshop/123'"))return true;await sl(200)}return false})(),'emptied while open: put back');ok(read().items.wallpaper==='workshop/123','and the copy stays good');
  await E("localStorage.removeItem('wallpaper');localStorage.cxLayout='unified'");await until(()=>!read().items.wallpaper);await p.reload();await ready();await wipe();
  ok(await E("!localStorage.wallpaper&&localStorage.cxLayout==='unified'"),'what you removed yourself stays removed',await E("[localStorage.wallpaper,localStorage.cxLayout]"));
  await p.send('Page.navigate',{url:'about:blank'});await sl(600);const k=read();fs.writeFileSync(file,JSON.stringify({...k,again:true,items:{...k.items,wallpaper:'workshop/9'}}));await p.goto('/');await ready();
  ok(await E("localStorage.wallpaper==='workshop/9'")&&await until(()=>!read().again),'an older set can be brought back once');
  ok((await fetch(t.base+'/')).status===403&&(await fetch(t.base+'/kept-picture/profileImages')).status===403,'nobody but the window can read it');
  const errs=p.errors.filter(x=>!x.includes('@about:blank'));ok(!errs.length,'no page errors',errs);
}catch(e){ok(false,'stopped',e.message)}
await p.close();await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
