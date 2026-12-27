// A page becomes pictures and a film with exact frames, and cannot reach anything else. node film.mjs <port>
import {start} from './launch.mjs';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';import {pathToFileURL} from 'node:url';
let n=0,bad=0;const ok=(v,l,x='')=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+l+(v?'':' '+(JSON.stringify(x)||'').slice(0,1400)))},sl=ms=>new Promise(r=>setTimeout(r,ms));
const t=await start({port:+process.argv[2]}),B=path.join(t.root,'board'),P=t.project,use=f=>import(pathToFileURL(path.join(B,f)).href),S=await use('studio.mjs'),A=await use('allow.mjs'),{openPage}=await use('page-film.mjs'),w=(f,s)=>fs.writeFileSync(path.join(P,f),s);
const cli=(...a)=>new Promise(k=>{const p=spawn(process.execPath,[path.join(B,'studio.mjs'),...a],{cwd:P,windowsHide:true});let o='';p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>o+=d);p.on('close',code=>k({code,out:o}))});
try{
  w('a.html','<!doctype html><style>div{position:absolute;width:50px;height:50px;left:0;background:red}#a{animation:g 2s linear forwards}#b{top:60px;transition:left 1s linear}#c{top:120px}@keyframes g{to{left:200px}}</style><div id=a></div><div id=b></div><div id=c></div><script>window.L=[];a.onanimationend=()=>L.push("end");setTimeout(()=>b.style.left="200px",500);let k=0;(function f(){c.style.left=(k++)+"px";requestAnimationFrame(f)})();fetch("http://127.0.0.1:'+t.port+'/").then(()=>L.push("LEAK"),()=>{});fetch("/none.txt").then(r=>L.push(r.status))</script>');
  const p=await openPage(path.join(P,'a.html'),{root:P,width:640,height:360}),at=()=>p.js('[a,b,c].map(x=>Math.round(x.getBoundingClientRect().left)).join()');await sl(700);await p.to(0);const zero=await at();
  for(let i=1;i<=30;i++)await p.to(i*1000/30);const one=await at();for(let i=31;i<=66;i++)await p.to(i*1000/30);const L=await p.js('L.join()');p.close();
  ok(/^0,0,/.test(zero)&&/^100,(97|98|99|100),(30|31)$/.test(one),'CSS, transitions and frames follow one exact clock',[zero,one]);
  ok(/end/.test(L)&&!/LEAK/.test(L)&&/404/.test(L)&&p.wrong.some(x=>/Not loaded: http:\/\/127/.test(x)),'the page hears when it ends, and cannot reach this PC',[L,p.wrong]);
  let r;try{(await openPage(path.join(B,'index.html'),{root:P})).close();r='open'}catch(e){r=e.message}ok(r!=='open','only pages of the project',r);console.log('  said: '+r);
  const c='"'+process.execPath.replace(/\\/g,'/')+'" "'+path.join(B,'studio.mjs').replace(/\\/g,'/')+'" ';
  ok(A.makes(c+'page look a.html --at 0,1',P)&&A.makes(c+'page film a.html b.mp4 --seconds 2',P)&&A.makes(c+'video pace a.mp4',P)&&!A.makes(c+'page film a.html ../b.mp4',P),'it runs without a question, only inside the project');
  // Keys, holds, clicks and a second page, each written down by the page itself; and a whole page with parts that appear on scroll.
  {const F=await import('file:///'+path.join(process.env.TFROM||path.resolve('..'),'board/page-film.mjs').replace(/\\/g,'/')).catch(e=>e);
    w('k.html','<style>#far{margin-top:3000px;height:80px;opacity:0;transition:opacity .4s}#far.in{opacity:1}#hero{height:100vh}</style><div id=hero><button onclick="log.push(\'play\')">Play now</button><input id=n><a href="k2.html">Next</a></div><div id=far>Far</div><script>window.log=[];let f=0;(function r(){f++;requestAnimationFrame(r)})();addEventListener("keydown",e=>log.push(e.code+"@"+Math.round(performance.now()/100)));addEventListener("keyup",e=>log.push("up"+e.code+"@"+Math.round(performance.now()/100)));window.got=()=>[...log,n.value,f>100];new IntersectionObserver(l=>l.forEach(e=>e.isIntersecting&&e.target.classList.add("in"))).observe(far)</script>');w('k2.html','<h1>Two</h1>');
    const p=await F.openPage(path.join(P,'k.html'),{root:P,width:800,height:600});try{const no=[];for(const d of F.deeds('0.5:Space,1:ArrowRight+0.8,2:click=play,2.2:click=#n,2.4:type=Rei,2.6:click=Nowhere')){await p.play(d.at);if(!await p.act(d))no.push(d.said)}
      const g=await p.js('got()');ok(g.join()==='Space@5,upSpace@6,ArrowRight@10,upArrowRight@18,play,Rei,true'&&no.join()==='2.6:click=Nowhere','keys, holds, clicks and typing reach a page at the right moment',[g,no]);
      const h=await p.tall();await p.whole(path.join(P,'k.jpg'),h);const v=await p.js('[hero.offsetHeight,getComputedStyle(far).opacity]');ok(v.join()==='600,1'&&fs.existsSync(path.join(P,'k.jpg')),'a picture of the whole page has the parts that appear on scroll, and its real height',v);
      await p.act({click:true,on:'Next'});ok(await p.js('document.body.innerText')==='Two','a click opens the next page');await p.play(9000)}catch(e){ok(false,'playing a page',e.message)}finally{p.close()}
    ok(['x:Space','1:nope','1:rm+2'].every(x=>{try{F.deeds(x);return false}catch{return true}})&&A.makes(c+'page look k.html --do "0.5:Space,1:click=Play now"',P),'a wrong word is refused, and playing asks nothing');}
  if(S.ffmpeg()){
    w('b.html','<style>body{margin:0}</style><canvas id=c width=320 height=180></canvas><script>const x=c.getContext("2d");window.duration=12;window.seek=t=>{const k=Math.floor(t/2);x.fillStyle=k%2?"#fff":"#000";x.fillRect(0,0,320,180);x.fillStyle="#f40";x.fillRect((t%2)*120,60,60,60)}</script>');
    const [l,f,g]=await Promise.all([cli('page','look','a.html','--at','0,1'),cli('page','film','a.html','o.mp4','--seconds','3','--width','640','--height','360'),cli('page','film','b.html','flat.mp4','--width','320','--height','180')]);
    ok(l.code===0&&fs.existsSync(/^[A-Z]:.*\.jpg$/m.exec(l.out.replace(/\r/g,''))?.[0]||'none'),'look makes a picture',l);const i=await S.info(path.join(P,'o.mp4')).catch(e=>e.message);ok(f.code===0&&i.seconds===3,'film makes a video of the right length',[f,i]);
    const q=await cli('video','pace','flat.mp4');ok(/6 shots/.test(q.out)&&/rhythm is flat/.test(q.out),'a video with equal shots is named as such',[g,q]);
  }
  // Codex cannot start these in its sandbox, so Tandem runs them for it.
  {
    const L=await use('studio-link.mjs');
    ok(L.judge(['page','look','a.html','--at','0'],P)==='yes'&&L.judge(['blender','run','a.blend','s.py'],P)==='ask'&&L.judge(['video','cut','a.mp4','--replace'],P)==='ask','looking runs, a script or writing over a file asks');
    ok([['page','film','a.html','../b.mp4'],['blender','run','../a.blend','s.py'],['page','look','C:/Windows/a.html'],['video','cut','../a.mp4','--replace'],['page','open','a.html'],['page','look','a.html','-x'],'page look',[1]].every(x=>!/^(yes|ask)$/.test(L.judge(x,P))),'nothing outside the project, no other options');
    const r=await L.runStudio(P,{args:['page','look','a.html','--at','0,1']});ok(!r.bad&&/\.jpg/.test(r.text),'a page is looked at for Codex',r);
    let asked=0;const no=await L.runStudio(P,{args:['blender','run','a.blend','s.py']},{permit:async()=>{asked++;return {allow:false,reason:'No.'}}});ok(asked===1&&no.bad&&no.text==='No.','a no from the user is a no',no);
    let end;const q=L.runStudio(P,{args:['page','look','a.html','--at','0,1']},{gone:x=>{end=x;return ()=>{}}});await sl(300);end();ok((await q).text==='Stopped.','Stop ends it');
  }
}catch(e){ok(false,'stopped',e.stack)}await t.stop();console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
