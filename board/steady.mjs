// Windows refuses to replace a file while a virus scanner, a backup or a cloud folder reads it. That lasts a moment, so
// try again for up to half a second before a chat or a setting counts as not saved. Works for every fs.renameSync in the server.
import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';
const once=fs.renameSync,HELD=new Set(['EPERM','EBUSY','EACCES']),bell=new Int32Array(new SharedArrayBuffer(4));
fs.renameSync=(from,to)=>{for(let wait=5,spent=0;;wait=Math.min(wait*2,80)){try{return once(from,to)}catch(e){if(!HELD.has(e.code)||spent>=500||!fs.existsSync(from))throw e;Atomics.wait(bell,0,0,wait);spent+=wait}}};
syncBuiltinESMExports();
