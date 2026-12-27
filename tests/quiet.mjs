// Loaded into every test server. Tests press every button, and some of those open things on the real screen: the Windows snipping bar,
// folders, terminals, notifications. Here such a program is swapped for one that ends at once, and written to runs/blocked.txt.
import cp from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import {syncBuiltinESMExports} from 'node:module';
const spawn=cp.spawn,LOG=path.join(import.meta.dirname,'runs','blocked.txt');
export function loud(exe,args){
  const name=path.basename(String(exe)).toLowerCase(),at=args.findIndex(x=>/^-encodedcommand$/i.test(x)),all=args.join(' ')+(at<0?'':' '+Buffer.from(String(args[at+1]),'base64').toString('utf16le'));
  if(/ms-screenclip|snippingtool/i.test(name+' '+all))return 'snipping screen';
  if(/NotifyIcon/.test(all))return 'notification';
  if(/^explorer(\.exe)?$/.test(name))return 'folder window';
  if(/^cmd(\.exe)?$/.test(name)&&/(^|[\s"])start\s+"/i.test(all))return 'terminal window';
  return '';
}
cp.spawn=function(exe,args,opt){
  const why=Array.isArray(args)&&loud(exe,args);if(!why)return spawn.apply(this,arguments);
  try{fs.appendFileSync(LOG,new Date().toTimeString().slice(0,8)+' port '+process.env.TANDEM_PORT+' '+why+'\n')}catch{}
  return spawn(process.execPath,['-e','0'],{...opt,detached:false,windowsHide:true});
};
syncBuiltinESMExports();
