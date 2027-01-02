// Where saved chats live: in Documents, apart from the program, so removing or replacing Tandem's folder does not take them along.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const DOCS=path.join(os.homedir(),'Documents');
export const CHATS=path.join(DOCS,'Tandem chats'),BACKUPS=['Tandem backups','Orbitry backups'].map(n=>path.join(DOCS,n));
const NOTE='These are your saved Tandem chats and the pictures in them.\r\nPlease do not delete this folder. Backups are in "Tandem backups", next to it.\r\n';
function files(dir,out=[]){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())files(p,out);else if(e.isFile())out.push(p)}return out}
// Every file is copied and compared before the old folder goes. A newer chat that is already there stays.
export function move(from,to){
  if(!fs.existsSync(from))return;
  for(const f of files(from)){
    const t=path.join(to,path.relative(from,f)),a=fs.statSync(f),b=fs.statSync(t,{throwIfNoEntry:false});if(b&&b.mtimeMs>=a.mtimeMs)continue;
    fs.mkdirSync(path.dirname(t),{recursive:true});const part=t+'.part';fs.copyFileSync(f,part);
    if(!fs.readFileSync(part).equals(fs.readFileSync(f)))throw Error('A chat could not be copied: '+path.basename(f));
    fs.utimesSync(part,a.atime,a.mtime);fs.renameSync(part,t);
  }
  fs.rmSync(from,{recursive:true,force:true});
}
// An installed Tandem uses the folder in Documents. A copy of the code without the program keeps its own chats.
export function openStore(here){
  const own={chats:path.join(here,'chats'),local:path.join(here,'local-chats')};
  if(!fs.existsSync(path.join(here,'..','Tandem.exe')))return own;
  const now={chats:CHATS,local:path.join(CHATS,'local')};
  try{fs.mkdirSync(now.local,{recursive:true});const n=path.join(CHATS,'Do not delete.txt');if(!fs.existsSync(n))fs.writeFileSync(n,NOTE);move(own.chats,now.chats);move(own.local,now.local);return now}
  catch(e){return {...own,error:e.message}}
}
