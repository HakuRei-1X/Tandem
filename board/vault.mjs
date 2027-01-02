// Library: every file the agents made or changed, and every file the user sent, gathered from chat history.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE=path.dirname(fileURLToPath(import.meta.url));
// Where a picture from a chat is kept: by its own number in new chats.
const picture=(ref,id,chats)=>{const p=/^[a-f0-9]{64}$/.test(ref||'')&&/^[\w-]{1,80}$/.test(id||'')?path.join(chats,'pictures',id,ref+'.jpg'):'';return p&&fs.existsSync(p)?p:''};

const KINDS={'.png':'image','.jpg':'image','.jpeg':'image','.gif':'image','.webp':'image','.bmp':'image','.svg':'image',
  '.mp4':'video','.webm':'video','.mov':'video','.mp3':'audio','.wav':'audio','.ogg':'audio',
  '.pdf':'document','.docx':'document','.doc':'document','.txt':'document','.md':'document','.xlsx':'document','.csv':'document','.pptx':'document',
  '.zip':'archive','.7z':'archive','.rar':'archive','.exe':'app','.msi':'app'};
const kindOf=p=>KINDS[path.extname(p).toLowerCase()]||'code';
const isPath=p=>typeof p==='string'&&/^[a-z]:[\\/]/i.test(p)&&p.length<400;

const AGENT={codex:{provider:'codex',model:'codex',label:'Codex'},claude:{provider:'claude',model:'claude',label:'Claude'}};
const say=t=>{const s=String(t||'').split('Attached local files (paths only):')[0].replace(/\s+/g,' ').trim();return s.length>70?s.slice(0,68).trimEnd()+'…':s};
export function library(hist,showFile,chats=[],dir=HERE,kept=path.join(dir,'chats')){
  const items=new Map(),lost=[];
  function add(p,origin,by,time,created,chat,caption){
    if(!isPath(p))return;
    p=path.normalize(p);const id=p.toLowerCase();
    let it=items.get(id);
    if(!it){
      let st;try{st=fs.statSync(p)}catch{return}
      if(!st.isFile())return;
      it={path:p,name:path.basename(p),folder:path.dirname(p),kind:kindOf(p),size:st.size,modified:st.mtimeMs,origin,by:[],chats:[],uses:0,time,created:!!created};
      items.set(id,it);
    }
    if(origin==='user')it.origin='user';
    if(created)it.created=true;
    if(by&&!it.by.some(x=>x.label===by.label))it.by.push(by);
    if(chat&&!it.chats.includes(chat)&&it.chats.length<8)it.chats.push(chat);
    if(caption&&!it.caption)it.caption=caption;
    it.uses++;
    if(time>it.time)it.time=time;
  }
  for(const c of hist.commands||[]){
    if(c.status==='error'||!Array.isArray(c.files))continue;
    const made=c.kind==='Write'?c.files:c.kind==='edit'?c.files.filter(f=>new RegExp('(^|, )add '+path.basename(f).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(c.text||'')):[];
    for(const f of c.files)add(f,'ai',AGENT[c.agent],c.end||c.start||0,made.includes(f));
  }
  for(const k of ['codex','claude'])for(const m of hist[k]||[]){
    if(m.role!=='user')continue;
    for(const p of m.fullPaths||[])add(p,'user',null,m.time||0,false,'',say(m.text));
    const block=String(m.text||'').split('Attached local files (paths only):\n')[1];
    if(block)for(const line of block.split('\n')){try{add(JSON.parse(line),'user',null,m.time||0,false)}catch{}}
  }
  for(const c of chats)for(const m of c.msgs){
    if(m.who==='you'){
      for(const s of m.shots||[]){const p=s.full||picture(s.ref,c.id,kept);if(p)add(p,'user',null,m.time,false,c.name,say(m.text));else lost.push({m,c})}
      const block=String(m.prompt||m.text||'').split('Attached local files (paths only):\n')[1];
      if(block)for(const line of block.split('\n')){try{add(JSON.parse(line),'user',null,m.time,false,c.name)}catch{}}
    }else for(const f of m.files||[])add(isPath(f.path)?f.path:path.join(m.cwd||c.cwd||'',f.path||''),'ai',{provider:m.provider||'',model:m.model||'',label:m.label||'AI'},m.time,!f.del&&f.add>0,c.name);
  }
  try{for(const line of fs.readFileSync(showFile,'utf8').split(/\r?\n/)){const p=line.trim().replace(/^["']|["']$/g,'');if(isPath(p))try{add(p,'ai',null,fs.statSync(p).mtimeMs,true)}catch{}}}catch{}
  // Older chats kept only a small preview. The copy the model got was written within two minutes of the message.
  if(lost.length)try{
    const cache=path.join(dir,'attachment-cache'),files=fs.readdirSync(cache).filter(n=>/^[a-f0-9]{64}\.jpg$/.test(n)).map(n=>({p:path.join(cache,n),at:fs.statSync(path.join(cache,n)).mtimeMs})).filter(f=>!items.has(path.normalize(f.p).toLowerCase())).sort((a,b)=>a.at-b.at);
    for(const {m,c} of lost.sort((a,b)=>a.m.time-b.m.time)){const i=files.findIndex(f=>f.at>=m.time-5000&&f.at<=m.time+120000);if(i>=0)add(files.splice(i,1)[0].p,'user',null,m.time,false,c.name,say(m.text))}
  }catch{}
  // The limit counts only files made by AI, so they never push out what you sent.
  const all=[...items.values()].sort((a,b)=>b.time-a.time);let n=0;return all.filter(i=>i.origin==='user'||n++<1500);
}
