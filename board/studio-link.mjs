// The page, video and Blender tools for Codex. Its sandbox can start neither a browser nor FFmpeg, so Tandem runs the tool instead.
// Only this one program, never a command line. What only looks or makes a new file inside the project runs at once, like for the
// other models. A Blender script, or writing over a file, asks the user first. Everything outside the project is refused.
import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';import {fits} from './allow.mjs';
const SCRIPT=path.join(path.dirname(fileURLToPath(import.meta.url)),'studio.mjs');
export const STUDIO='studio',STUDIO_TOOL={id:'mcp__tandem__media_tools',link:STUDIO,tool:'media_tools',about:'Look at or film a web page, save a drawing or page as PNG (page picture) or PDF (page pdf), work with video, or use Blender, on files in the project. Your sandbox cannot run these as a command, so use this. Arguments as a list, for example ["page","look","index.html","--at","1,3"]. To test a game or buttons, add "--do","0.5:Space,1:ArrowRight+0.8,2:click=Play": the pictures then show it being played. To change only part of a finished video, film just those seconds ("page","film","index.html","part.mp4","--from","12","--to","15") and put them in with "video","patch","old.mp4","part.mp4","new.mp4","--from","12", instead of filming all of it again. An empty list shows all options.',
  input:{type:'object',properties:{args:{type:'array',items:{type:'string'},description:'The words after studio.mjs, each on its own'}},required:['args']}};
// 'yes' runs, 'ask' needs the user, anything else is the reason why not.
export function judge(args,cwd){
  if(!Array.isArray(args)||args.length>60||args.some(a=>typeof a!=='string'||a.length>2000||/[\0\r\n]/.test(a)))return 'Give the arguments as a list of words.';
  if(fits(args,cwd))return 'yes';const bare=args.filter(a=>a!=='--replace'),run=bare[0]==='blender'&&bare[1]==='run';
  if((run||bare.length<args.length)&&fits(run?['blender','look',...bare.slice(2)]:bare,cwd))return 'ask';
  return 'Only the options of this tool, and only files inside the project folder.';
}
export async function runStudio(cwd,input,{permit,gone,start=spawn}={}){
  const args=input?.args,how=judge(args,cwd);if(how!=='yes'&&how!=='ask')return {bad:true,text:how};
  if(how==='ask'){const g=await permit();if(!g?.allow)return {bad:true,text:g?.reason||'The user said no to this. Do not try it another way. Ask what they want instead.'}}
  return new Promise(ok=>{
    const env={...process.env};for(const k of Object.keys(env))if(/_API_KEY$|_TOKEN$|^TANDEM_LINK/i.test(k))delete env[k];
    let p,out='',over=false;const end=r=>{if(over)return;over=true;off?.();ok(r)};
    try{p=start(process.execPath,[SCRIPT,...args],{cwd,env,windowsHide:true,stdio:['ignore','pipe','pipe']})}catch(e){return ok({bad:true,text:'Error: '+e.message})}
    const off=gone?.(()=>{try{start('taskkill',['/PID',String(p.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'}).on('error',()=>{})}catch{}end({bad:true,text:'Stopped.'})});
    for(const s of [p.stdout,p.stderr]){s.setEncoding('utf8');s.on('data',d=>{out=(out+d).slice(-60000)})}
    p.on('error',e=>end({bad:true,text:'Error: '+e.message}));p.on('close',code=>end({...(code?{bad:true}:{}),text:out.replace(/^\d+%\r?\n/gm,'').trim()||(code?'It stopped without a reason.':'Done.')}));
  });
}
