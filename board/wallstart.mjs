// Starts Wallpaper Engine for a live background in Tandem only. The engine always puts your last wallpapers back on the
// desktop when it starts, so those are closed again. If it was running already, it is yours and nothing is touched.
import {spawn,execFile} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function folder(env=process.env){
  const steam=path.join(env['ProgramFiles(x86)']||'C:/Program Files (x86)','Steam');let libs=[steam];
  try{libs.push(...[...fs.readFileSync(path.join(steam,'steamapps','libraryfolders.vdf'),'utf8').matchAll(/"path"\s+"([^"]+)"/g)].map(m=>m[1].replace(/\\\\/g,'\\')))}catch{}
  return libs.map(l=>path.join(l,'steamapps','common','wallpaper_engine')).find(d=>fs.existsSync(path.join(d,'wallpaper64.exe')))||'';
}
const real={
  running:()=>new Promise(r=>execFile('tasklist',['/FI','IMAGENAME eq wallpaper*','/NH','/FO','CSV'],{windowsHide:true},(e,out)=>r(/"wallpaper(?:32|64)\.exe"/i.test(out||'')))),
  start:exe=>spawn(exe,[],{cwd:path.dirname(exe),detached:true,stdio:'ignore',windowsHide:true}).on('error',()=>{}).unref(),
  tell:(exe,args)=>new Promise(r=>execFile(exe,args,{cwd:path.dirname(exe),windowsHide:true,timeout:4000},()=>r())),
  sleep
};
let going=null;
export const start=(dir=folder(),io=real)=>going||=(async()=>{
  if(!dir)return {ok:false};
  if(await io.running())return {ok:true,was:true};
  const exe=path.join(dir,'wallpaper64.exe');io.start(exe);
  let up=false;for(let i=0;i<40&&!(up=await io.running());i++)await io.sleep(250);
  if(!up)return {ok:false};
  // It takes a moment to load. The second round catches a screen that came late.
  for(const wait of [1500,1500]){await io.sleep(wait);for(let m=0;m<4;m++)await io.tell(exe,['-control','closeWallpaper','-monitor',String(m)])}
  return {ok:true,was:false};
})().finally(()=>{going=null});
