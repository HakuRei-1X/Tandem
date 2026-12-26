// Codex works in a sandbox without internet, so what its plugins make online (sound, video, pictures) could never reach the project.
// Tandem saves it instead. Narrow on purpose: only OpenAI's own file store, only media, only new files inside the project.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {randomBytes} from 'node:crypto';
const MAX=200<<20,KIND={mp3:'audio',wav:'audio',m4a:'audio',ogg:'audio',flac:'audio',aac:'audio',mp4:'video',webm:'video',mov:'video',png:'image',jpg:'image',jpeg:'image',webp:'image',gif:'image'};
export const SAVE='save',SAVE_TOOL={id:'mcp__tandem__save_media',link:SAVE,tool:'save_media',about:'Save a sound, video or picture that one of your plugins made into the project folder. Your sandbox has no internet, so use this instead of downloading. Only for the https://….oaiusercontent.com link in the plugin\'s result.',
  input:{type:'object',properties:{url:{type:'string',description:'The complete download link from the result, unchanged'},file:{type:'string',description:'New file in the project, such as audio/bubbles.wav. Keep the ending of the original'}},required:['url','file']}};
// Only offered when Codex has a plugin that makes such files.
let known=null,at=0;
export function makesMedia(home=os.homedir()){
  if(known!==null&&Date.now()-at<60000)return known;at=Date.now();const root=path.join(home,'.codex','plugins','cache');
  try{known=fs.readdirSync(root).some(m=>['audiogen','video-tool'].some(p=>fs.existsSync(path.join(root,m,p))))}catch{known=false}return known;
}
const store=u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^[a-z0-9-]+\.oaiusercontent\.com$/.test(u.hostname);
const like=(kind,b)=>{const h=b.subarray(0,12).toString('latin1');return !/^\s*(<|\{)/.test(h)&&(kind==='image'?/^(\x89PNG|\xff\xd8|GIF8)|^RIFF....WEBP/s.test(h):kind==='video'?/^....ftyp|^\x1aE\xdf\xa3/s.test(h):/^(RIFF|ID3|OggS|fLaC|\xff[\xe0-\xff])|^....ftyp/s.test(h))};
export async function saveMedia(cwd,i,{get=fetch}={}){
  let u;try{u=new URL(String(i?.url||''))}catch{throw Error('That is not a complete link.')}
  if(!store(u))throw Error('Only links from the plugin\'s own result (….oaiusercontent.com) can be saved.');
  const root=fs.realpathSync(cwd),f=path.resolve(root,String(i?.file||'')),rel=path.relative(root,f),kind=KIND[path.extname(f).slice(1).toLowerCase()];
  if(!rel||rel.startsWith('..')||path.isAbsolute(rel)||rel.split(/[\\/]/).some(x=>x.startsWith('.'))||/[:*?"<>|]/.test(rel))throw Error('Name a file inside the project folder.');
  if(!kind)throw Error('Only sound, video and picture files can be saved.');if(fs.existsSync(f))throw Error('That file is there already. Use another name.');
  // A folder that is really a link to somewhere else does not count as inside.
  let up=path.dirname(f);while(!fs.existsSync(up))up=path.dirname(up);const real=path.relative(root,fs.realpathSync(up));if(real.startsWith('..')||path.isAbsolute(real))throw Error('Name a file inside the project folder.');
  const r=await get(u.href,{redirect:'error',signal:AbortSignal.timeout(170000)}).catch(()=>{throw Error('The file could not be downloaded.')});
  if(!r.ok){await r.body?.cancel();throw Error('The file store answered '+r.status+'. The link may have run out, or a part of it is missing.')}
  const parts=[];let n=0;for await(const c of r.body){n+=c.length;if(n>MAX)throw Error('That file is too big (200 MB at most).');parts.push(c)}
  const b=Buffer.concat(parts);if(!like(kind,b))throw Error('That link did not give a '+kind+' file.');
  fs.mkdirSync(path.dirname(f),{recursive:true});const tmp=f+'.'+randomBytes(4).toString('hex')+'.part';
  try{fs.writeFileSync(tmp,b,{flag:'wx'});fs.linkSync(tmp,f)}catch(e){throw Error(e.code==='EEXIST'?'That file is there already. Use another name.':'The file could not be written.')}finally{fs.rmSync(tmp,{force:true})}
  return 'Saved '+rel.replaceAll('\\','/')+' ('+Math.max(1,Math.round(n/1024))+' KB).';
}
