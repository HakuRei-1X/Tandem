// Phone access: the chats of the Sandbox on one paired phone. Off until you switch it on.
// The phone never reaches Tandem's own server. This small one knows only: read chats, send, stop, answer a question.
// It listens on one address only: this PC's home network, or its Tailscale network. A phone is paired by you, on this PC.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import crypto from 'node:crypto';
import {qrSvg} from './qr.mjs';
const sha=x=>crypto.createHash('sha256').update(String(x)).digest('hex'),plain=ip=>String(ip||'').replace(/^::ffff:/,'');
const isTs=ip=>{const m=/^100\.(\d+)\./.exec(plain(ip));return !!m&&+m[1]>=64&&+m[1]<=127},isHome=ip=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(plain(ip));
const TYPES={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.mp4':'video/mp4','.webm':'video/webm'};
export const phoneFile=p=>!!TYPES[path.extname(String(p||'')).toLowerCase()];
const PAGE_RULES="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

export function createPhone({port,file,page,tell,secret=()=>false}){
  // For the tests only: listen on this PC itself, so Windows Firewall has nothing to ask.
  const TEST=process.env.TANDEM_PHONE_TEST==='1';
  let on=false,mode='wifi',devices=[],srv=null,ip='',pairing=null,err='',retry=null,saved='';
  try{const v=JSON.parse(fs.readFileSync(file,'utf8'));on=v.on===true;mode=v.mode==='anywhere'?'anywhere':'wifi';devices=(Array.isArray(v.devices)?v.devices:[]).filter(d=>d&&/^[0-9a-f]{64}$/.test(d.hash)).slice(0,1)}catch{}
  const save=must=>{const s=JSON.stringify({on,mode,devices},null,1);if(s===saved)return;try{fs.writeFileSync(file+'.tmp',s);fs.renameSync(file+'.tmp',file);saved=s}catch(e){if(must)throw Error('Windows did not let Tandem save this. Try again. ('+(e.code||e.message)+')')}};
  const nets=()=>Object.entries(os.networkInterfaces()).flatMap(([name,l])=>(l||[]).filter(n=>n.family==='IPv4'&&!n.internal).map(n=>({name,ip:n.address})));
  const tsIp=()=>nets().find(n=>isTs(n.ip)&&/tailscale/i.test(n.name))?.ip||'',homeIp=()=>nets().find(n=>isHome(n.ip)&&!/vEthernet|VirtualBox|VMware|WSL|Hyper-V|Tailscale/i.test(n.name))?.ip||'';
  const tsHere=()=>['C:\\Program Files','C:\\Program Files (x86)'].some(d=>fs.existsSync(d+'\\Tailscale\\tailscale.exe')),mine=x=>TEST?/^127\./.test(plain(x)):mode==='anywhere'?isTs(x):isHome(x);
  const pub=()=>({on,mode,ip,listening:!!srv?.listening,error:err,tailscale:{installed:tsHere(),ip:tsIp()},devices:devices.map(d=>({id:d.id,name:d.name,seen:d.seen})),connected:watchers.size>0||listeners.size>0,
    pairing:pairing?{state:pairing.state,expires:pairing.expires,...(pairing.state==='waiting'?{code:pairing.code}:{}),...(pairing.state==='new'?{url:pairing.url,qr:pairing.qr,number:pairing.number}:{})}:null});
  const changed=()=>tell({t:'phone',phone:pub()});

  // ---------- what the phone sees: the page describes it, and only while a phone looks ----------
  let view={chats:[],open:null},logos={},want='';const watchers=new Set(),files=new Map();
  // Notices: what every open window says is waiting, and what finished. No text of a message ever goes into one.
  const wins=new Map(),ends=new Map(),told=new Map(),listeners=new Set(),TAB=/^[0-9a-f]{16}$/;let seqNow=Date.now();
  const watch=()=>({on:watchers.size>0,chat:want}),ask=()=>page({t:'phoneWatch',...watch()});
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'',ID=/^[a-z0-9]{4,40}$/;
  const push=(w,d)=>{if(!w.res.writableEnded)w.res.write('data: '+JSON.stringify(d)+'\n\n')};
  // Only what changed goes over the air.
  function show(w){
    const marks=JSON.stringify(logos);if(w.logos!==marks){w.logos=marks;push(w,{t:'logos',logos})}const list=JSON.stringify(view.chats);if(w.list!==list){w.list=list;push(w,{t:'chats',chats:view.chats})}
    // "Closed" is only true when the PC has looked for exactly this chat.
    const o=view.open;if(!o){if(want&&view.chat===want&&w.none!==want){w.none=want;w.id=null;w.head='';push(w,{t:'none',chat:want})}return}
    w.none='';if(w.id!==o.id){w.id=o.id;w.head='';w.msgs=new Map()}
    const {msgs,...head}=o,h=JSON.stringify([head,msgs.map(m=>m.id)]),news=msgs.filter(m=>w.msgs.get(m.id)!==JSON.stringify(m));
    if(h===w.head&&!news.length)return;w.head=h;w.msgs=new Map(msgs.map(m=>[m.id,JSON.stringify(m)]));push(w,{t:'open',...head,order:msgs.map(m=>m.id),msgs:news});
  }
  function setView(b){
    files.clear();const ais=l=>(Array.isArray(l)?l:[]).filter(x=>/^[a-z]{2,20}$/.test(x)).slice(0,6);
    // Logos travel as pictures, which cannot run anything.
    logos=Object.fromEntries(Object.entries(b.logos&&typeof b.logos==='object'?b.logos:{}).filter(([k,v])=>/^[a-z]{2,20}$/.test(k)&&typeof v==='string'&&v.length<60000&&/^data:image\/svg\+xml,[^"<>\s]+$/.test(v)).slice(0,30));
    const chats=(Array.isArray(b.chats)?b.chats:[]).filter(c=>c&&ID.test(c.id)&&!secret(str(c.cwd,2000))).slice(0,80).map(c=>({id:c.id,name:str(c.name,120),who:str(c.who,160),ais:ais(c.ais),state:['ask','work','new',''].includes(c.state)?c.state:'',doing:str(c.doing,160),last:str(c.last,160),at:+c.at||0,project:str(c.project,80)}));
    const o=b.open,ok=o&&chats.some(c=>c.id===o.id)&&o.id===want;
    view={chats,chat:str(b.chat,40),open:ok?{id:o.id,name:str(o.name,120),busy:o.busy===true,to:str(o.to,200),stage:str(o.stage,20),tasks:(Array.isArray(o.tasks)?o.tasks:[]).slice(0,40).map(x=>({title:str(x.title,200),state:str(x.state,10),by:str(x.by,80)})),
      asks:(Array.isArray(o.asks)?o.asks:[]).slice(0,12).map(a=>({key:str(a.key,300),kind:str(a.kind,20),by:str(a.by,80),title:str(a.title,200),text:str(a.text,20000),long:a.long===true,warn:str(a.warn,200),yes:str(a.yes,40),no:str(a.no,40),...(Array.isArray(a.questions)?{questions:a.questions.slice(0,6).map(q=>({question:str(q.question,1000),multi:q.multi===true,options:(Array.isArray(q.options)?q.options:[]).slice(0,10).map(x=>({label:str(x.label,300),description:str(x.description,500)}))}))}:{})})),
      msgs:(Array.isArray(o.msgs)?o.msgs:[]).slice(-60).map(m=>({id:str(m.id,40),who:['you','ai','info'].includes(m.who)?m.who:'info',label:str(m.label,80),ai:ais([m.ai])[0]||'',text:str(m.text,16000),cut:m.cut===true,time:+m.time||0,live:m.live===true,doing:str(m.doing,160),error:str(m.error,600),thumbs:(Array.isArray(m.thumbs)?m.thumbs:[]).filter(x=>typeof x==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)&&x.length<120000).slice(0,4),
        files:(Array.isArray(m.files)?m.files:[]).filter(f=>typeof f==='string'&&path.isAbsolute(f)&&!/^[\\/]{2}/.test(f)&&phoneFile(f)&&!secret(f)).slice(0,6).map(f=>{const id=sha(f).slice(0,24);files.set(id,f);return {id,name:path.basename(f),video:/\.(mp4|webm)$/i.test(f)}})}))}:null};
    for(const w of watchers)show(w);return watch();
  }

  // ---------- notices ----------
  const KINDS=['need','done','problem'],kinds=()=>Object.fromEntries(KINDS.map(k=>[k,devices[0]?.kinds?.[k]!==false]));
  // An id keeps its number for as long as it is remembered, so the phone never rings twice for one thing.
  function note(x){
    if(!x||!ID.test(x.chat)||!KINDS.includes(x.kind)||!str(x.key,300))return null;
    const key=str(x.key,300),id=sha(x.chat+'|'+key).slice(0,24),fresh=!told.has(id),seq=fresh?++seqNow:told.get(id);told.delete(id);told.set(id,seq);if(told.size>500)told.delete(told.keys().next().value);
    return {id,seq,fresh,key,chat:x.chat,name:str(x.name,120),cwd:str(x.cwd,2000),kind:x.kind,quick:x.kind==='need'&&x.quick===true,at:+x.at||0};
  }
  const list=x=>Array.isArray(x)?x:[],recent=w=>Date.now()-w.at<150000;
  function notices(){
    const all=new Map(),k=kinds();
    for(const [win,w] of wins)if(recent(w))for(const a of w.asks)all.set(a.id,{...a,win});
    for(const [id,e] of ends){if(Date.now()-e.at>=86400000)ends.delete(id);else all.set(id,e)}
    return [...all.values()].filter(x=>k[x.kind]&&!secret(x.cwd)).sort((a,b)=>a.seq-b.seq).slice(-40);
  }
  function tellNotes(){
    if(!watchers.size&&!listeners.size)return;
    const m={t:'notes',notes:notices().map(({id,seq,chat,name,kind,quick,at})=>({id,seq,chat,name,kind,quick,at})),kinds:kinds(),tandem:[...wins.values()].some(recent)},s=JSON.stringify(m);
    for(const w of [...watchers,...listeners])if(w.notes!==s){w.notes=s;push(w,m)}
  }
  const dropEnds=chats=>{let gone=false;for(const [id,e] of ends)if(chats.includes(e.chat)){ends.delete(id);gone=true}if(gone)tellNotes()};
  function setNotes(b){
    if(!on||!devices.length||!ID.test(b.win))return {on:false,ended:[]};
    const asks=list(b.asks).slice(0,40).map(note).filter(Boolean);wins.delete(b.win);wins.set(b.win,{at:Date.now(),asks});if(wins.size>6)wins.delete(wins.keys().next().value);
    dropEnds(list(b.read).slice(0,40));
    // What the phone is looking at needs no notice.
    for(const x of list(b.ends).slice(0,20)){const e=note(x);if(e?.fresh&&!(watchers.size&&want===e.chat))ends.set(e.id,e);if(ends.size>500)ends.delete(ends.keys().next().value)}
    tellNotes();return {on:true,ended:[...new Set([...ends.values()].map(e=>e.chat))]};
  }
  const forget=()=>{wins.clear();ends.clear();told.clear()},endAll=()=>{for(const w of [...watchers,...listeners])w.res.end();listeners.clear();forget()};

  // ---------- what the phone may do ----------
  const jobs=new Map(),seen=new Map();let n=0;
  // The promise is the real result. A job the page never took is dropped after 9 s; a taken one waits for its result.
  const say=x=>new Promise(done=>{const id=++n,end=r=>{clearTimeout(late);jobs.delete(id);done(r)},late=setTimeout(()=>{if(!jobs.get(id)?.taken)end({error:'Tandem on your PC did not answer. Is it open?'})},9000);jobs.set(id,{taken:false,done:end});page({t:'phoneDo',n:id,...x})});
  // The phone does not wait for ever. What the PC took may still happen.
  const soon=p=>new Promise(done=>{const late=setTimeout(()=>done({error:'Your PC took this, but has not answered yet. Look in the chat before you send it again.'}),25000);p.then(r=>{clearTimeout(late);done(r)})});
  const long=max=>({error:'That is too long. The limit is '+max+' characters.'});
  function act(o){
    const chat=ID.test(o.chat)?o.chat:'',once=str(o.once,60);
    if(o.do==='open'){
      if(watchers.size&&![...watchers].some(w=>w.tab===(TAB.test(o.tab)?o.tab:'')))return {error:'Tandem is open in another tab.',elsewhere:true};
      want=chat;view={chats:view.chats,open:null};for(const w of watchers){w.none='';w.id=null;w.head='';w.msgs=new Map()}dropEnds([chat]);ask();return {ok:true}}
    if(o.do==='kinds'){if(!devices[0])return {error:'This phone is not paired.'};devices[0].kinds=Object.fromEntries(KINDS.map(k=>[k,o.kinds?.[k]!==false]));save();tellNotes();return {ok:true}}
    // From a notice: no chat has to be open for it.
    if(o.do==='quick'){const a=notices().find(x=>x.id===o.id&&x.kind==='need');if(!a)return {error:'That question already ended.'};if(!a.quick)return {error:'Open it in the app to answer.',open:true};
      return soon(say({do:'answer',chat:a.chat,key:a.key,yes:o.yes===true,skip:false,feedback:'',answers:[],quick:true,win:a.win}))}
    // A second try of the same message gets the answer of the first one.
    if(o.do==='send'&&seen.has(once))return soon(seen.get(once));
    if(!chat||!view.chats.some(c=>c.id===chat))return {error:'That chat is not there any more.'};
    if(o.do==='send'){const text=typeof o.text==='string'?o.text.trim():'';if(!text)return {error:'That message is empty.'};if(text.length>20000)return {error:'This message is too long. The limit is 20000 characters.'};if(!once)return {error:'Try again.'};
      const p=say({do:'send',chat,text});seen.set(once,p);p.then(r=>{p.over=true;if(r.error)seen.delete(once)});if(seen.size>300)for(const [k,v] of seen)if(v.over){seen.delete(k);break}
      return soon(p)}
    if(o.do==='stop'||o.do==='same')return soon(say({do:o.do,chat}));
    if(o.do==='answer'){const a=view.open?.id===chat&&view.open.asks.find(x=>x.key===o.key);if(!a)return {error:'That question already ended.'};
      if(o.yes===true&&a.warn&&o.sure!==true)return {error:'Confirm it first.',sure:true};
      const feedback=typeof o.feedback==='string'?o.feedback:'',answers=list(o.answers).slice(0,6).map(x=>typeof x==='string'?x:'');
      if(feedback.length>4000)return long(4000);if(answers.some(x=>x.length>2000))return long(2000);
      return soon(say({do:'answer',chat,key:a.key,yes:o.yes===true,skip:o.skip===true,feedback,answers}))}
    return {error:'Unknown action.'};
  }
  // The page takes a job first, so it is done once, also with two windows open.
  function done(b){const j=jobs.get(b.n);if(!j)return {ok:false};if(b.take){if(j.taken)return {ok:false};j.taken=true;return {ok:true}}if(!j.taken)return {ok:false};j.done(b.error?{error:str(b.error,300)}:{ok:true,...(ID.test(b.chat)?{chat:b.chat}:{})});return {ok:true}}

  // ---------- the small server ----------
  const fails=new Map();
  const dev=req=>{const m=/(?:^|;\s*)tandem_phone=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'');return m?devices.find(d=>d.hash===sha(m[1]))||null:undefined};
  function handler(req,res){
    const from=plain(req.socket.remoteAddress),head={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY'};
    const send=(code,v,more={})=>{res.writeHead(code,{...head,'content-type':'application/json',...more});res.end(JSON.stringify(v))},html=()=>{res.writeHead(200,{...head,'content-type':'text/html; charset=utf-8','content-security-policy':PAGE_RULES});res.end(fs.readFileSync(path.join(import.meta.dirname,'mobile.html')))};
    if(!mine(from)||req.headers.host!==ip+':'+port)return send(403,{error:'Not allowed'});
    let url;try{url=new URL(req.url,'http://x')}catch{return send(400,{error:'Not allowed'})}
    const f=fails.get(from);if(f?.until>Date.now())return send(429,{error:'Too many attempts. Try again in 15 minutes.'});
    const bad=()=>{const x=fails.get(from)||{n:0,until:0};if(++x.n>=10){x.until=Date.now()+15*60000;x.n=0}fails.set(from,x);if(fails.size>500)fails.delete(fails.keys().next().value)};
    // A page of another site cannot set this header, so it cannot press anything here.
    const read=fn=>{if(req.headers['x-tandem-phone']!=='1')return send(403,{error:'Not allowed'});let b='',big=false;req.setEncoding('utf8');req.on('data',d=>{if(!big&&(b+=d).length>200000){big=true;b='';send(413,{error:'That is too long to send.'})}});req.on('end',()=>{if(big)return;let o;try{o=JSON.parse(b)}catch{}if(!o||typeof o!=='object')return send(400,{error:'Not allowed'});Promise.resolve(fn(o)).catch(e=>send(500,{error:e.message}))})};
    if(req.method==='GET'&&url.pathname==='/icon.png'){res.writeHead(200,{...head,'content-type':'image/png'});return res.end(fs.readFileSync(path.join(import.meta.dirname,'icon','phone.png')))}
    if(req.method==='GET'&&url.pathname==='/app.webmanifest')return send(200,{name:'Tandem',short_name:'Tandem',start_url:'/',display:'standalone',background_color:'#000000',theme_color:'#000000',icons:[{src:'/icon.png',sizes:'512x512',type:'image/png'}]},{'content-type':'application/manifest+json'});
    if(url.pathname==='/pair'&&req.method==='GET')return html();
    if(url.pathname==='/pair'&&req.method==='POST')return read(o=>{
      if(!pairing||pairing.expires<Date.now())return send(410,{error:'This pairing code has ended. Make a new one on the PC.'});
      if(pairing.state==='new'){
        if(typeof o.secret!=='string'||sha(o.secret)!==pairing.hash&&o.secret!==pairing.number){bad();return send(403,{error:'Wrong pairing code.'})}
        Object.assign(pairing,{state:'waiting',from,code:String(crypto.randomInt(1000,10000)),poll:crypto.randomBytes(16).toString('hex'),ua:String(req.headers['user-agent']||'')});changed();return send(200,{code:pairing.code,poll:pairing.poll})}
      if(typeof o.poll!=='string'||o.poll!==pairing.poll||from!==pairing.from){bad();return send(403,{error:'Another phone is pairing now.'})}
      if(pairing.state==='waiting')return send(202,{waiting:true});
      if(pairing.state==='rejected'){pairing=null;changed();return send(403,{error:'Your PC said no to this phone.'})}
      const key=crypto.randomBytes(32).toString('hex'),ua=pairing.ua,old=devices;devices=[{id:crypto.randomBytes(6).toString('hex'),hash:sha(key),name:/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android phone':'Phone',seen:Date.now()}];
      try{save(true)}catch(e){devices=old;return send(500,{error:e.message})}
      pairing=null;endAll();changed();return send(200,{ok:true},{'set-cookie':'tandem_phone='+key+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=15552000'})});
    const d=dev(req);
    if(!d){if(d===null)bad();if(req.method==='GET'&&url.pathname==='/'){res.writeHead(302,{...head,location:'/pair'});return res.end()}return send(401,{error:'This phone is not paired.'})}
    d.seen=Date.now();
    if(req.method==='GET'&&url.pathname==='/')return html();
    if(req.method==='GET'&&url.pathname==='/live'){
      const tab=url.searchParams.get('tab'),c=url.searchParams.get('chat'),first=!watchers.size;
      res.writeHead(200,{...head,'content-type':'text/event-stream'});const w={res,tab:TAB.test(tab)?tab:'',list:'',id:null,head:'',none:'',msgs:new Map()};
      // One tab is live, the newest.
      for(const x of watchers){watchers.delete(x);if(x.tab!==w.tab)push(x,{t:'elsewhere'});x.res.end()}watchers.add(w);
      const chat=ID.test(c)?c:'';if(chat!==want){want=chat;view={chats:view.chats,open:null}}if(first)view={chats:[],open:null};else show(w);
      dropEnds([chat]);tellNotes();ask();changed();const t=setInterval(()=>res.write(': \n\n'),20000);res.on('close',()=>{clearInterval(t);watchers.delete(w);if(!watchers.size){files.clear();view={chats:[],open:null};ask()}changed()});return}
    // For notices only: it never makes the PC describe its chats.
    if(req.method==='GET'&&url.pathname==='/notes'){
      res.writeHead(200,{...head,'content-type':'text/event-stream'});const w={res};
      while(listeners.size>=3){const old=listeners.values().next().value;listeners.delete(old);old.res.end()}listeners.add(w);
      tellNotes();changed();const t=setInterval(()=>res.write(': \n\n'),20000);res.on('close',()=>{clearInterval(t);listeners.delete(w);changed()});return}
    if(req.method==='POST'&&url.pathname==='/do')return read(async o=>send(200,await act(o)));
    if(req.method==='GET'&&url.pathname==='/file')return give(req,res,files.get(url.searchParams.get('id')),send,head);
    send(404,{error:'Not found'});
  }
  // Only pictures and videos that the open chat shows, one by one.
  function give(req,res,p,send,head){
    let real,st;try{real=fs.realpathSync.native(p);st=fs.statSync(real)}catch{}
    if(!st?.isFile()||!phoneFile(real)||secret(real)||/^[\\/]{2}/.test(real))return send(404,{error:'That file is not there any more.'});
    const type=TYPES[path.extname(real).toLowerCase()],r=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');let a=0,z=st.size-1,code=200;
    if(r&&(r[1]||r[2])){if(r[1]){a=+r[1];if(r[2])z=Math.min(z,+r[2])}else a=Math.max(0,st.size-r[2]);if(a>z){res.writeHead(416,{...head,'content-range':'bytes */'+st.size});return res.end()}code=206}
    res.writeHead(code,{...head,'content-type':type,'accept-ranges':'bytes','content-length':z-a+1,...(code===206?{'content-range':'bytes '+a+'-'+z+'/'+st.size}:{})});
    if(!st.size)return res.end();const s=fs.createReadStream(real,{start:a,end:z});s.on('error',()=>res.destroy());res.on('close',()=>s.destroy());s.pipe(res);
  }
  function start(){
    clearTimeout(retry);if(srv||!on)return;err='';ip=TEST?'127.0.0.1':mode==='anywhere'?tsIp():homeIp();
    if(!ip){err=mode==='anywhere'?tsHere()?'Open Tailscale on this PC and sign in. This starts by itself then.':'Tailscale is not installed on this PC yet.':'This PC is not in a home network right now.';retry=setTimeout(start,10000);changed();return}
    const s=srv=http.createServer(handler);s.requestTimeout=30000;s.maxConnections=60;
    s.on('error',e=>{if(srv!==s)return;srv=null;err=e.code==='EADDRINUSE'?'Another program uses port '+port+'.':'Could not start: '+(e.code||e.message);retry=setTimeout(start,15000);changed()});
    s.listen(port,ip,()=>srv===s&&changed());
  }
  function stop(){clearTimeout(retry);const s=srv;srv=null;pairing=null;ip='';err='';forget();if(s){s.close();s.closeAllConnections()}}
  const tick=setInterval(()=>{if(pairing&&pairing.expires<Date.now()){pairing=null;changed()}
    // Another network, or Tailscale signed out: listen where this PC is now.
    if(on&&srv?.listening&&!TEST){const now=mode==='anywhere'?tsIp():homeIp();if(now!==ip){stop();start()}}
    if(watchers.size)ask();tellNotes();save()},10000);tick.unref();
  if(on)setTimeout(start,500);
  return {pub,watch,setView,setNotes,done,close:()=>{clearInterval(tick);stop()},
    set(b){
      if((b.mode==='wifi'||b.mode==='anywhere')&&b.mode!==mode){mode=b.mode;stop();start()}
      if(b.on===true&&!on){on=true;try{save(true)}catch(e){on=false;throw e}start()}else if(b.on===false&&on){on=false;stop()}
      if(b.pair){if(!srv?.listening)throw Error(err||'It is still starting. Try again in a moment.');const s=crypto.randomBytes(16).toString('hex'),url='http://'+ip+':'+port+'/pair#'+s;pairing={state:'new',hash:sha(s),expires:Date.now()+3*60000,number:String(crypto.randomInt(1e7,1e8)),url,qr:qrSvg(url)}}
      if(b.cancel)pairing=null;
      if(b.approve&&pairing?.state==='waiting'&&b.code===pairing.code)pairing.state='approved';
      if(b.reject&&pairing?.state==='waiting')pairing.state='rejected';
      if(b.remove){devices=devices.filter(d=>d.id!==b.remove);endAll()}
      save(b.on===false||!!b.remove);changed();return pub();
    }};
}
