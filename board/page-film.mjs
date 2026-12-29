// Shows a web page at chosen moments, or films its animation frame by frame. The page gets a clock of its own, so every
// frame is exact however slow the PC is. It may read only its project folder and a few places that serve public web libraries.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn,spawnSync} from 'node:child_process';
const LIBS=['cdn.jsdelivr.net','unpkg.com','cdnjs.cloudflare.com','esm.sh','fonts.googleapis.com','fonts.gstatic.com'],HOST='https://page.tandem/',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TYPE={html:'text/html; charset=utf-8',htm:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',avif:'image/avif',gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav',woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',otf:'font/otf',glb:'model/gltf-binary',gltf:'model/gltf+json',wasm:'application/wasm',txt:'text/plain; charset=utf-8'};
export const browser=()=>[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean).flatMap(d=>['Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe'].map(f=>path.join(d,f))).find(f=>fs.existsSync(f))||'';
// Runs inside the page before its own scripts. Timers, frames, dates and CSS animations all follow one clock that only moves when asked.
const CLOCK=`(()=>{if(window.__film)return;let now=0,n=1,seed=1234567;const start=${new Date().setHours(12,0,0,0)},D=Date,timers=new Map(),known=new WeakMap();let frames=new Map();
Math.random=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
window.Date=class extends D{constructor(...a){a.length?super(...a):super(start+now)}static now(){return start+now}};performance.now=()=>now;
window.requestAnimationFrame=f=>{frames.set(++n,f);return n};window.cancelAnimationFrame=i=>frames.delete(i);
const add=(f,ms,a,every)=>{timers.set(++n,{f,at:now+Math.max(+ms||0,1),a,every:every?Math.max(+ms||0,4):0});return n};window.setTimeout=(f,ms,...a)=>add(f,ms,a);window.setInterval=(f,ms,...a)=>add(f,ms,a,true);window.clearTimeout=window.clearInterval=i=>timers.delete(i);
const run=(f,a)=>{try{typeof f==='function'?f(...a):(0,eval)(String(f))}catch(e){console.error(e?.stack||String(e))}};
const css=()=>{for(const a of document.getAnimations()){if(a.timeline!==document.timeline)continue;let k=known.get(a);if(!k){if(a.playState==='paused')continue;k={from:now-(+a.currentTime||0)};known.set(a,k);if(now===0)k.from=0;a.pause()}if(k.done)continue;const end=a.effect?.getComputedTiming().endTime,t=(now-k.from)*(a.playbackRate||1);if(end!==Infinity&&t>=end){k.done=true;try{a.finish()}catch{}if(window.CSSAnimation&&a instanceof CSSAnimation&&a.effect?.target&&!a.effect.pseudoElement)a.effect.target.dispatchEvent(new AnimationEvent('animationend',{animationName:a.animationName,elapsedTime:(+a.effect.getComputedTiming().activeDuration||0)/1000,bubbles:true}))}else a.currentTime=t}};
addEventListener('animationend',e=>{if(e.isTrusted)e.stopImmediatePropagation()},true); // Said once, by the clock above.
window.__film={async to(t){let guard=0;for(;;){let next=null;for(const [i,x] of timers)if(x.at<=t&&(!next||x.at<next[1].at))next=[i,x];if(!next||++guard>20000)break;const [i,x]=next;now=Math.max(now,x.at);if(x.every)x.at=now+x.every;else timers.delete(i);run(x.f,x.a);await null}
now=t;const l=frames;frames=new Map();for(const f of l.values())run(f,[now]);await null;css();if(typeof window.seek==='function')await window.seek(t/1000);
for(const v of document.querySelectorAll('video'))if(v.duration){const to=v.loop?t/1000%v.duration:Math.min(t/1000,v.duration);if(Math.abs(v.currentTime-to)>.001)await new Promise(ok=>{v.pause();v.addEventListener('seeked',ok,{once:true});v.currentTime=to})}},
long(){let ms=0;for(const a of document.getAnimations()){const e=a.effect?.getComputedTiming().endTime;if(e!==Infinity)ms=Math.max(ms,+e||0)}return {said:+(window.duration||document.documentElement.dataset.duration||document.body?.dataset.duration)||0,css:ms/1000}}}})()`;
const KEYS={Space:32,Enter:13,Escape:27,Tab:9,Backspace:8,Shift:16,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40};
// "0.5:Space,1:ArrowRight+0.8,2:click=Play,3:click=400x300,3:type=Rei" as steps in time. +0.8 holds the key that long.
export function deeds(text){
  const out=[];for(const one of String(text||'').split(',').map(x=>x.trim()).filter(Boolean)){
    const m=/^(\d+(?:\.\d+)?):(.+)$/.exec(one),at=m&&+m[1]*1000,w=m?.[2];if(!m||at>120000||out.length>=80)throw Error('Write it like 0.5:Space,1:ArrowRight+0.8,2:click=Play,3:click=400x300,4:type=hello');
    const p=/^(click|move)=(?:(\d+)x(\d+)|(.+))$/.exec(w),k=/^([A-Za-z]+|\d)(?:\+(\d+(?:\.\d+)?))?$/.exec(w);
    if(w==='reload')out.push({at,said:one,reload:true});
    else if(p)out.push({at,said:one,click:p[1]==='click',...(p[4]?{on:p[4]}:{x:+p[2],y:+p[3]})});else if(w.startsWith('type='))out.push({at,said:one,type:w.slice(5)});
    else if(k&&(k[1].length===1||Object.hasOwn(KEYS,k[1])))out.push({at,said:one,key:k[1]},{at:at+(+k[2]||.08)*1000,said:one,key:k[1],up:true});
    else throw Error('Not a key or an action: '+w+'. Keys: letters, digits, '+Object.keys(KEYS).join(', ')+'. Or click=, move=, type=, reload.');
  }return out.sort((a,b)=>a.at-b.at);
}
export async function openPage(file,{root,width=1920,height=1080,scale=1,phone=false,signal}){
  const exe=browser();if(!exe)throw Error('Edge or Chrome is needed for this.');
  root=fs.realpathSync.native(root);const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tandem-page-')),env={...process.env};for(const k of Object.keys(env))if(/_API_KEY$|_TOKEN$|^TANDEM_/i.test(k))delete env[k];
  const p=spawn(exe,['--headless=new','--remote-debugging-port=0','--user-data-dir='+tmp,'--no-first-run','--no-default-browser-check','--disable-extensions','--disable-sync','--disable-background-networking','--disable-component-update','--mute-audio','--hide-scrollbars','--disable-smooth-scrolling',...(process.env.TANDEM_FILM_CPU?['--disable-gpu']:['--use-angle=d3d11','--disable-gpu-compositing','--ignore-gpu-blocklist']),'--enable-unsafe-swiftshader','--force-color-profile=srgb','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--host-resolver-rules=MAP * ~NOTFOUND, '+LIBS.map(h=>'EXCLUDE '+h).join(', '),'about:blank'],{stdio:'ignore',windowsHide:true,env});
  p.on('error',()=>{});try{os.setPriority(p.pid,os.constants.priority.PRIORITY_BELOW_NORMAL)}catch{}
  let ws,ended=false;const kill=()=>{try{spawnSync('taskkill',['/PID',String(p.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'})}catch{}try{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:6,retryDelay:150})}catch{}},close=()=>{if(ended)return;ended=true;process.off('exit',close);signal?.removeEventListener('abort',close);try{ws?.close()}catch{}kill()};
  process.once('exit',close);signal?.addEventListener('abort',close,{once:true});
  try{
    let info='';for(let i=0;i<600&&!info.includes('\n');i++){try{info=fs.readFileSync(path.join(tmp,'DevToolsActivePort'),'utf8')}catch{}if(p.exitCode!==null&&!info)break;await sleep(75)}if(!info)throw Error('The hidden browser did not start.');
    const tab=(await(await fetch('http://127.0.0.1:'+info.split('\n')[0]+'/json')).json()).find(x=>x.type==='page');ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=()=>no(Error('The hidden browser did not answer.'))});
    let id=0,busy=0,quiet=Date.now(),loaded;const wait=new Map(),wrong=[],bad=m=>{m=String(m||'').slice(0,300);if(m&&!wrong.includes(m)&&wrong.length<12)wrong.push(m)};
    const send=(method,params={},ms=60000)=>new Promise((ok,no)=>{const n=++id,t=setTimeout(()=>{wait.delete(n);no(Error('The page stopped answering.'))},ms);wait.set(n,{ok:v=>{clearTimeout(t);ok(v)},no:e=>{clearTimeout(t);no(e)}});ws.send(JSON.stringify({id:n,method,params}))});
    ws.onclose=()=>{for(const w of wait.values())w.no(Error(signal?.aborted?'Stopped.':'The hidden browser closed.'));wait.clear()};
    const serve=x=>{
      const u=x.request.url,done=(code,body,head=[])=>send('Fetch.fulfillRequest',{requestId:x.requestId,responseCode:code,responseHeaders:[{name:'Access-Control-Allow-Origin',value:'*'},...head],body:body.toString('base64')}).catch(()=>{}),no=()=>send('Fetch.failRequest',{requestId:x.requestId,errorReason:'BlockedByClient'}).catch(()=>{});
      if(/^(data|blob|about):/.test(u))return send('Fetch.continueRequest',{requestId:x.requestId}).catch(()=>{});let url;try{url=new URL(u)}catch{return no()}
      if(!u.startsWith(HOST)){if(url.protocol==='https:'&&LIBS.includes(url.hostname)&&x.request.method==='GET')return send('Fetch.continueRequest',{requestId:x.requestId}).catch(()=>{});bad('Not loaded: '+u.slice(0,160)+' (use a file in the project, or '+LIBS.slice(0,3).join(', ')+')');return no()}
      let f;try{f=fs.realpathSync.native(path.join(root,decodeURIComponent(url.pathname)));if(f!==root&&!f.toLowerCase().startsWith(root.toLowerCase()+path.sep)||!fs.statSync(f).isFile())throw 0}catch{if(!/favicon\.ico$/.test(u))bad('File not found: '+decodeURIComponent(url.pathname));return done(404,Buffer.from('Not found'))}
      const all=fs.readFileSync(f),head=[{name:'Content-Type',value:TYPE[path.extname(f).slice(1).toLowerCase()]||'application/octet-stream'},{name:'Accept-Ranges',value:'bytes'}],r=/^bytes=(\d+)-(\d*)$/.exec(Object.entries(x.request.headers).find(([k])=>k.toLowerCase()==='range')?.[1]||'');
      if(r){const a=+r[1],b=Math.min(r[2]?+r[2]:Infinity,all.length-1,a+8e6-1);return done(206,all.subarray(a,b+1),[...head,{name:'Content-Range',value:'bytes '+a+'-'+b+'/'+all.length}])}done(200,all,head);
    };
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const w=wait.get(m.id);wait.delete(m.id);return m.error?w?.no(Error(m.error.message)):w?.ok(m.result)}const x=m.params;
      if(m.method==='Fetch.requestPaused')serve(x);else if(m.method==='Page.loadEventFired')loaded?.();else if(m.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true}).catch(()=>{});
      else if(m.method==='Network.requestWillBeSent'){busy++;quiet=Date.now()}else if(m.method==='Network.loadingFinished'||m.method==='Network.loadingFailed'){busy=Math.max(0,busy-1);quiet=Date.now()}
      else if(m.method==='Runtime.exceptionThrown'){const d=x.exceptionDetails;bad((d.exception?.description||d.text||'').split('\n').slice(0,2).join(' ').replaceAll(HOST,''))}else if(m.method==='Runtime.consoleAPICalled'&&x.type==='error')bad(x.args.map(a=>a.value??a.description??'').join(' ').replaceAll(HOST,''))};
    for(const d of ['Page','Runtime','Network'])await send(d+'.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});await send('Browser.setDownloadBehavior',{behavior:'deny'}).catch(()=>{});
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:phone});await send('Page.addScriptToEvaluateOnNewDocument',{source:CLOCK});await send('Animation.enable');await send('Animation.setPlaybackRate',{playbackRate:0}); // Nothing moves while the page is still loading.
    const js=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text).slice(0,400));return r.result.value};
    const real=fs.realpathSync.native(file),rel=path.relative(root,real).split(path.sep);if(rel[0]==='..'||path.isAbsolute(rel.join('/')))throw Error('The page must be inside the project folder.');
    const ready=new Promise(r=>{loaded=r});await send('Page.navigate',{url:HOST+rel.map(encodeURIComponent).join('/')});await Promise.race([ready,new Promise(r=>setTimeout(r,20000).unref())]);
    for(const end=Date.now()+12000;Date.now()<end&&(busy>0||Date.now()-quiet<300);)await sleep(50);await js('Promise.all([document.fonts?.ready,...[...document.images].map(i=>i.decode?.().catch(()=>{}))]).then(()=>0)').catch(()=>{});
    let at=0,base=0;const to=async t=>{await js('__film.to('+(t-base)+')');at=t}; // base: when the page was loaded again, so its own clock started at 0.
    // Games and scripts move a little on every frame, so go there frame by frame. A page too heavy for that jumps the rest.
    const play=async t=>{const end=Date.now()+15000;while(at<t-1){const n=Math.min(t,at+250);if(Date.now()>end)return to(t);await js('(async()=>{for(let x='+(at-base)+'+1000/60;x<'+(n-base)+';x+=1000/60)await __film.to(x);await __film.to('+(n-base)+')})()');at=n}if(at===0)await to(0)};
    const mouse=(type,x,y,o={})=>send('Input.dispatchMouseEvent',{type,x,y,...o});
    // A click or Enter can open another page.
    const calm=async()=>{await sleep(120);for(const end=Date.now()+8000;Date.now()<end&&(busy>0||Date.now()-quiet<100);)await sleep(40)};
    // One key, click or typed word, like a person would do it. Gives false when the thing to click is not there.
    const act=async a=>{
      if(a.reload){const again=new Promise(r=>{loaded=r});await send('Page.reload');await Promise.race([again,new Promise(r=>setTimeout(r,10000).unref())]);await calm();base=at;return true} // Saved data must still be there.
      if(a.type){if(!await js('(()=>{let e=document.activeElement;while(e?.shadowRoot?.activeElement)e=e.shadowRoot.activeElement;return !!e&&(e.isContentEditable||e.localName==="iframe"||/^(input|textarea)$/.test(e.localName)&&!e.readOnly&&!e.disabled)})()'))return false;await send('Input.insertText',{text:a.type});return true}
      if(a.key){const k=/^[a-z]$/i.test(a.key)?{key:a.key.toLowerCase(),code:'Key'+a.key.toUpperCase(),windowsVirtualKeyCode:a.key.toUpperCase().charCodeAt(0)}:/^\d$/.test(a.key)?{key:a.key,code:'Digit'+a.key,windowsVirtualKeyCode:48+ +a.key}:{key:a.key==='Space'?' ':a.key,code:a.key==='Shift'?'ShiftLeft':a.key,windowsVirtualKeyCode:KEYS[a.key]},text=k.key.length===1?k.key:a.key==='Enter'?'\r':undefined;await send('Input.dispatchKeyEvent',{type:a.up?'keyUp':text?'keyDown':'rawKeyDown',...k,...(a.up?{}:{text})});if(a.key==='Enter')await calm();return true}
      let {x,y}=a;if(a.on){const find='(()=>{const w='+JSON.stringify(a.on)+';let e=null;try{e=document.querySelector(w)}catch{}if(!e){const l=w.toLowerCase(),all=[...document.querySelectorAll("button,a,[role=button],input,textarea,select,[contenteditable],summary,label,[onclick]")].filter(e=>e.getClientRects().length),t=e=>(e.innerText||e.value||e.getAttribute("aria-label")||"").trim().toLowerCase(),h=e=>[e.placeholder,e.title,e.name,e.id].map(x=>String(x||"").trim().toLowerCase());e=all.find(e=>t(e)===l)||all.find(e=>h(e).includes(l))||all.find(e=>t(e).includes(l))||all.find(e=>h(e).some(x=>x.includes(l)))}if(!e)return null;e.scrollIntoView({block:"nearest",behavior:"instant"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()';let r=await js(find);for(let i=0;r&&i<12;i++){await sleep(40);const q=await js(find);if(!q||q.x===r.x&&q.y===r.y){r=q;break}r=q} // The page may still be moving.
        if(!r)return false;({x,y}=r)}
      await mouse('mouseMoved',x,y);if(a.click){const o={button:'left',clickCount:1};await mouse('mousePressed',x,y,{...o,buttons:1});await mouse('mouseReleased',x,y,o);await calm()}return true;
    };
    return {js,to,play,act,long:()=>js('__film.long()'),tall:()=>js('Math.min(12000,Math.max(document.documentElement.scrollHeight,document.body?.scrollHeight||0))'),wrong,close,
      // On paper. The page's own @page size comes first.
      pdf:async(f,[w,h])=>fs.writeFileSync(f,Buffer.from((await send('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,paperWidth:w,paperHeight:h,marginTop:.4,marginBottom:.4,marginLeft:.4,marginRight:.4})).data,'base64')),
      // What the page leaves empty stays see-through in a PNG.
      clear:()=>send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}}),
      size:(w,h)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:scale,mobile:phone}),
      // The whole page at its real width and height: scrolled through once, so parts that appear on scroll are there.
      whole:async(f,h)=>{const v=height;for(let y=0;y<h;y+=v*.7){await js('scrollTo({top:'+y+',behavior:"instant"})');await sleep(60);await play(at+250)}await js('scrollTo({top:0,behavior:"instant"})');await sleep(60);await play(at+1500);fs.writeFileSync(f,Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:92,captureBeyondViewport:true,clip:{x:0,y:0,width,height:h,scale:1}})).data,'base64'))},
      shot:async(f,png)=>fs.writeFileSync(f,Buffer.from((await send('Page.captureScreenshot',png?{format:'png'}:{format:'jpeg',optimizeForSpeed:true,quality:96})).data,'base64'))};
  }catch(e){close();throw e}
}
