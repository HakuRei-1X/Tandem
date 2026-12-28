// Codex works in a sandbox without internet, so what its plugins make online (sound, video, pictures) could never reach the project.
// Tandem saves it instead. Narrow on purpose: only OpenAI's own file store, only media, only new files inside the project.
import {codexHome} from './setup.mjs';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {randomBytes} from 'node:crypto';
const MAX=200<<20,KIND={mp3:'audio',wav:'audio',m4a:'audio',ogg:'audio',flac:'audio',aac:'audio',mp4:'video',webm:'video',mov:'video',png:'image',jpg:'image',jpeg:'image',webp:'image',gif:'image'};
export const SAVE='save',SAVE_TOOL={id:'mcp__tandem__save_media',link:SAVE,tool:'save_media',about:'Save a sound, video or picture that one of your plugins made into the project folder. Your sandbox has no internet, so use this instead of downloading. Only for the https://….oaiusercontent.com link in the plugin\'s result.',
  input:{type:'object',properties:{url:{type:'string',description:'The complete download link from the result, unchanged'},file:{type:'string',description:'New file in the project, such as audio/bubbles.wav. Keep the ending of the original'}},required:['url','file']}};
// Only offered when Codex has a plugin that makes such files.
const known=new Map(); // plugin folder -> [when, answer]
export function makesMedia(home=''){
  const root=path.join(home?path.join(home,'.codex'):codexHome(),'plugins','cache'),was=known.get(root);if(was&&Date.now()-was[0]<60000)return was[1];let yes=false;
  try{yes=fs.readdirSync(root).some(m=>['audiogen','video-tool'].some(p=>fs.existsSync(path.join(root,m,p))))}catch{}known.set(root,[Date.now(),yes]);return yes;
}
const store=u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^[a-z0-9-]+\.oaiusercontent\.com$/.test(u.hostname);
const signatures={
  wav:/^RIFF....WAVE/s,webp:/^RIFF....WEBP/s,mp3:/^(ID3|\xff[\xfb\xfa\xf3\xf2\xe3\xe2])/,
  ogg:/^OggS/,flac:/^fLaC/,aac:/^(ID3|\xff[\xf0\xf1\xf8\xf9])/,
  webm:/^\x1aE\xdf\xa3/,png:/^\x89PNG\r\n\x1a\n/,gif:/^GIF8[79]a/,jpg:/^\xff\xd8\xff/,
  mp4:/^....ftyp/s,mov:/^....(?:ftyp|moov|mdat|wide)/s
};
function like(ext,b){
  const signature=signatures[{jpeg:'jpg',m4a:'mp4'}[ext]||ext];
  return b.length>=12&&signature.test(b.subarray(0,12).toString('latin1'));
}
export function checkFolder(root,f){
  const rel=path.relative(root,f);
  if(!rel||path.isAbsolute(rel)||/[:*?"<>|]/.test(rel)||rel.split(path.sep).some(x=>x.startsWith('.')||/[. ]$/.test(x)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(x)))
    throw Error('Name a file inside the project folder.');
  let dir=root;
  for(const part of rel.split(path.sep).slice(0,-1)){
    dir=path.join(dir,part);
    const stat=fs.lstatSync(dir,{throwIfNoEntry:false});
    if(!stat)break;
    if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Use a folder inside the project without links.');
  }
}
export function writeMedia(root,f,b,replace=false){
  checkFolder(root,f);
  fs.mkdirSync(path.dirname(f),{recursive:true});
  const tmp=f+'.'+randomBytes(12).toString('hex')+'.part';
  const fd=fs.openSync(tmp,'wx');
  try{
    try{fs.writeFileSync(fd,b)}finally{fs.closeSync(fd)}
    if(replace)fs.renameSync(tmp,f);else try{fs.linkSync(tmp,f)}catch(e){if(e.code==='EEXIST')throw e;fs.copyFileSync(tmp,f,fs.constants.COPYFILE_EXCL)} // USB drives often cannot link.
  }catch(e){throw Error(e.code==='EEXIST'?'That file is there already. Use another name.':'The file could not be written.')}
  finally{fs.rmSync(tmp,{force:true})}
}
export async function saveMedia(cwd,i,{get=fetch}={}){
  let u;try{u=new URL(String(i?.url||''))}catch{throw Error('That is not a complete link.')}
  if(!store(u))throw Error('Only links from the plugin\'s own result (….oaiusercontent.com) can be saved.');
  const root=fs.realpathSync(cwd),f=path.resolve(root,String(i?.file||'')),rel=path.relative(root,f),ext=path.extname(f).slice(1).toLowerCase(),kind=KIND[ext];
  checkFolder(root,f);
  if(!Object.hasOwn(KIND,ext))throw Error('Only sound, video and picture files can be saved.');if(fs.existsSync(f))throw Error('That file is there already. Use another name.');
  const r=await get(u.href,{redirect:'error',signal:AbortSignal.timeout(170000)}).catch(()=>{throw Error('The file could not be downloaded.')});
  if(!r.ok){await r.body?.cancel();throw Error('The file store answered '+r.status+'. The link may have run out, or a part of it is missing.')}
  const parts=[];let n=0;for await(const c of r.body){n+=c.length;if(n>MAX)throw Error('That file is too big (200 MB at most).');parts.push(c)}
  const b=Buffer.concat(parts);if(!like(ext,b))throw Error('That link did not give a '+kind+' file.');
  writeMedia(root,f,b);
  return 'Saved '+rel.replaceAll('\\','/')+' ('+Math.max(1,Math.round(n/1024))+' KB).';
}
