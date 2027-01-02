// What you always allow for local and connected models, per project folder, kept in one file.
// A rule covers one program (npm, git, cargo…) working inside the project. Anything unclear is only remembered word for word,
// and risky commands are never remembered: they ask every time, also when you let every command run (kept under '*').
// Only 'all', which you choose yourself, lets the risky ones run too.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';

const RISKY_WORDS=/(^|[\s;&|("'\/\\`{])(rm|unlink|rimraf|shred|truncate|dd|mkfs(?:\.\w+)?|del-cli|trash|eval|ssh|scp|psexec|clear-recyclebin|register-scheduledtask|chmod|chown|del|erase|rmdir|rd|remove-item|ri|format|format-volume|diskpart|shutdown|restart-computer|stop-computer|reg|takeown|icacls|cacls|sudo|runas|clear-content|bcdedit|vssadmin|wbadmin|cipher|schtasks|sc|net|netsh|wmic|taskkill|stop-process|kill|iex|invoke-expression|set-executionpolicy|set-mppreference|add-mppreference|start-process|new-service|set-service|set-itemproperty|new-itemproperty|remove-itemproperty|disable-computerrestore|mshta|rundll32|regsvr32|certutil|bitsadmin)(\.exe)?(?=$|[\s;&|)"'`}])/i;
const RISKY_MORE=/\bgit\b(\s+-C\s+\S+)?(\s+-c\s+\S+)*\s+(push|reset|clean|rebase|checkout\s+--|restore|branch\s+-D|filter-branch|gc\s+--prune)|\b(npm|pnpm|yarn)\s+publish|\bgh\s+(release(?!\s+(list|view)\b)|repo\s+delete|pr\s+merge)|-(e|en|enc|encodedcommand)\s+[A-Za-z0-9+\/=]{20,}|\b(iwr|irm|curl|wget|invoke-webrequest|invoke-restmethod)\b[^|]*\|\s*(iex|sh|bash|powershell|pwsh|cmd)|\b(HKLM|HKCU|HKEY_)|Defender|MpPreference|firewall|\b(set-content|out-file|move-item|mv)\b/i;
// Other ways to delete or overwrite, code that deletes, and text that is decoded or piped into something that runs it.
const RISKY_CODE=/\bfind\b.*\s-(delete|exec|execdir|ok)\b|\brobocopy\b.*\/(mir|purge|move|mov)\b|\bxargs\b|\bgit\b.*\b(stash\s+(drop|clear)|checkout\s+(-f|--force|\.)|switch\s+(-f|--force)|push)|\b(docker|podman)\b.*\b(rm|rmi|prune|down)\b|\b(kubectl|terraform|aws|az|gcloud)\b.*\b(delete|destroy|rm)\b|\bdrop\s+(table|database|schema)\b|(rmsync|rmdirsync|unlinksync|writefilesync|rmtree|removedirs|child_process|subprocess|fromcharcode|frombase64string)|\b(os\.(remove|unlink|rmdir|system|popen)|shutil\.move|pathlib|fs\.(rm|unlink|rmdir|writefile))\b|::(delete|move|writealltext|writeallbytes)\b|\.delete\(|base64\s+(-d|-D|--decode)|\|\s*(sudo\s+)?(ba|z|da)?sh\b|\|\s*(cmd|powershell|pwsh|node|python\d?|py|perl|ruby)(\.exe)?\s*(-\s*)?($|[;&|])/i;
export const RISKY={test:c=>RISKY_WORDS.test(c)||RISKY_MORE.test(c)||RISKY_CODE.test(c)};
// These run whatever text they are given, or download and run it, so a rule for the name alone would allow anything.
const SHELLS=new Set(['bash','sh','zsh','cmd','powershell','pwsh','wsl','env','xargs','find','eval','exec','source','.','call','start','time','nohup','npx','bunx','dlx','uvx','curl','wget','iwr','irm','ssh','scp','docker','awk','sed','perl','tee','dd','cp','copy','xcopy','robocopy','move','ln','mklink','crontab','at','dd','truncate','chmod','chown','git-bash','osascript']);
const INLINE=/^(node|deno|bun|python\d?(\.\d+)?|py|ruby|php|pip\d?|npm|pnpm|yarn|git)$/;
// The programs a command runs, or null when that cannot be told for sure.
export function programs(cmd,cwd=''){
  let c=String(cmd||'').trim();if(!c||c.length>2000||RISKY.test(c)||/[`$%<>\r\n^\\(){}]/.test(cwd?c.split(cwd).join('.'):c)||/["'][^"']*$/.test(c.replace(/"[^"]*"|'[^']*'/g,'')))return null;
  if(cwd)c=c.split(cwd).join('.');
  if(/(^|[\s="'])(\.\.|~|\/|[a-z]:)/i.test(c)||/\.\.[\/]/.test(c))return null; // Outside the project.
  const out=new Set();
  for(const part of c.replace(/"[^"]*"|'[^']*'/g,'Q').split(/&&|\|\||[;|&]/)){
    const w=part.trim().split(/\s+/),p=w[0].toLowerCase().replace(/\.(exe|cmd|bat)$/,'');
    if(!p||!/^[a-z][\w.+-]*$/.test(p)||SHELLS.has(p))return null;
    if(INLINE.test(p)&&w.slice(1).some(x=>/^-(e|c|p|-?eval|-?print|-exec-path.*|-config-env.*|-?require|r|-?import|-?loader|-?prefix|C|-?git-dir.*)$/i.test(x)||/^(exec|dlx|x|config|alias|submodule|filter-branch)$/i.test(x)))return null;
    out.add(p);
  }
  return out.size?[...out]:null;
}
// Commands that only look, inside the project, run without a question. Everything that is not plainly on this list still asks.
const LOOKS={git:/^(status|diff|log|show|blame|rev-parse|ls-files|describe|branch( (-a|-v|-vv|-r|--list|--show-current))*|remote( -v)?|tag( -l)?)$/,plain:/^(ls|pwd|cat|head|tail|wc)$/,version:/^(node|npm|git|python|cargo|rustc|dotnet|java)$/};
// Settings of a repository can make "git status" start another program. Then git asks like everything else.
function quietGit(cwd){
  for(let d=path.resolve(cwd);;){const g=path.join(d,'.git');let s;try{s=fs.statSync(g)}catch{}
    if(s){if(!s.isDirectory())return false;try{return !/fsmonitor|external|textconv|pager|include|hookspath|\bclean\b|smudge|process|alias|program|sshcommand|promisor|partialclone|worktreeconfig/i.test(fs.readFileSync(path.join(g,'config'),'utf8'))}catch{return false}}
    const up=path.dirname(d);if(up===d)return false;d=up}
}
export function looks(cmd,cwd){
  // Models often start with "cd <this project> &&".
  const go=/^\s*cd\s+("([^"]+)"|'([^']+)'|([^\s"']+))\s*&&\s*/.exec(String(cmd||''));if(go){
    // Into this project or a folder of it. From then on only that folder counts. A link that leads out of the project does not.
    const to=path.resolve(cwd,(go[2]||go[3]||go[4]).replace(/^\/([a-z])\//i,'$1:/'));let a,b;try{a=fs.realpathSync.native(to);b=fs.realpathSync.native(cwd)}catch{return false}
    if(a.toLowerCase()===b.toLowerCase()||a.toLowerCase().startsWith(b.toLowerCase().replace(/[\\/]$/,'')+path.sep)){cmd=cmd.slice(go[0].length);cwd=to}}
  cmd=String(cmd||'').replace(/\s+2>\s*(&1|\/dev\/null)(?=[\s;&|]|$)/g,' '); // Hiding messages changes nothing.
  // Quotes around a plain name change nothing, and the model's own temporary folder is as fine to look into as the project.
  cmd=cmd.replace(/"\$\{?TMPDIR\}?"(?=[\s;&|]|$)|\$\{?TMPDIR\}?(?=[\s;&|]|$)/g,'.').replace(/"([\w.:\/-]+)"/g,'$1');
  if(!programs(cmd,cwd)||/["'*?\[\]~#!]/.test(cmd))return false;let root;try{root=fs.realpathSync.native(cwd).toLowerCase()}catch{return false}
  // A link inside the project must not lead out of it.
  const here=a=>{try{const p=fs.realpathSync.native(path.resolve(cwd,a)).toLowerCase();return p===root||p.startsWith(root.endsWith(path.sep)?root:root+path.sep)}catch{return false}};
  return cmd.split(/&&|\|\||[;|]/).every(part=>{
    if(part.includes('&'))return false;const [p,...w]=part.trim().split(/\s+/),flags=w.filter(x=>x.startsWith('-')),names=w.filter(x=>!x.startsWith('-'));
    if(LOOKS.version.test(p)&&w.length===1&&(w[0]==='--version'||w[0]==='-v'&&/^(node|npm)$/.test(p)))return true;
    if(p==='node'&&w.length===2&&w[0]==='--check')return names.length===1&&here(w[1]); // Reads a script without running it.
    if(/^(which|where|echo)$/.test(p))return w.every(x=>/^[\w.,:=+-]+$/.test(x)&&(p==='echo'||/^\w[\w.+-]*$/.test(x))); // Where a program is, or plain words.
    if(LOOKS.plain.test(p))return !flags.some(x=>/^(-[a-zA-Z]*[fF]|--(follow|retry|files0-from))/.test(x))&&names.every(x=>/^\d+$/.test(x)&&/^(head|tail)$/.test(p)||here(x));
    if(p==='git'&&w[0]==='--no-pager'){w.shift();flags.shift()}
    // Only options known to look: git also takes shortened ones, and some write a file or start a program.
    if(p!=='git'||!w.length||!flags.every(x=>/^(-\d+|-[nabpsuwvr]|-sb|-vv|--|--(stat|shortstat|numstat|oneline|short|porcelain|cached|staged|name-only|name-status|graph|all|list|show-current|decorate|no-color|abbrev-ref|show-toplevel|tags|branch|no-patch|patch|merges|no-merges|follow|(since|until|author|grep|max-count|unified)=[\w.:\/-]+))$/.test(x)))return false;
    const whole=/^(branch|remote|tag)$/.test(w[0]);return LOOKS.git.test(whole?w.join(' '):w[0])&&quietGit(cwd);
  });
}
// Tandem's own video and Blender tools (studio.mjs) only read, or make a new file next to the old one. Those run without a question.
// "blender run" starts a script the model wrote and --replace writes over a file, so these ask like any command.
const STUDIO=path.join(path.dirname(fileURLToPath(import.meta.url)),'studio.mjs').toLowerCase();
const isFile=(a,b)=>{try{return path.isAbsolute(a)&&/^[a-z]:/i.test(a)&&fs.realpathSync.native(a).toLowerCase()===fs.realpathSync.native(b).toLowerCase()}catch{return false}};
// Every file is in the project or in the model's own temporary folder, also when a link leads there.
const real=p=>{for(let d=p,rest='';;){try{return path.join(fs.realpathSync.native(d),rest).toLowerCase()}catch{const up=path.dirname(d);if(up===d)return p.toLowerCase();rest=path.join(path.basename(d),rest);d=up}}},drive=p=>p.replace(/^\/([a-z])\//i,'$1:/');
// The words after studio.mjs.
export function fits(w,cwd){
  if(w.includes('--replace'))return false;if(!w.length||w.length===1&&/^(video|blender|page)$/.test(w[0]))return true;
  if(!(w[0]==='video'&&/^(info|watch|words|cut|silence|join|patch|shrink|subtitles|burn|pace)$/.test(w[1])||w[0]==='page'&&/^(look|film|picture|pdf)$/.test(w[1])||w[0]==='blender'&&/^(look|render|export)$/.test(w[1])))return false;
  const ok=[cwd,path.join(os.tmpdir(),'tandem-work')].map(d=>real(path.resolve(d)));
  return w.slice(2).every(x=>{if(/^--[a-z]+$/.test(x))return true;if(/^[\\/]{2}/.test(x)||x.startsWith('-'))return false;const p=real(path.resolve(cwd,drive(x)));return ok.some(d=>p===d||p.startsWith(d.endsWith(path.sep)?d:d+path.sep))});
}
// Models often put several in one command, and the long paths in a short name first: S="…/studio.mjs"; "$N" "$S" video info a.mp4
export function makes(cmd,cwd){
  const parts=[''];for(const m of String(cmd||'').matchAll(/"[^"]*"|'[^']*'|&&|;|\r?\n|[^]/g))/^(&&|;|\r?\n)$/.test(m[0])?parts.push(''):parts[parts.length-1]+=m[0];
  const names={},abs=drive;let some=false;
  return parts.every(one=>{
    let c=one.trim().replace(/\s+2>&1(?=\s*(\||$))/,'').replace(/\s*\|\s*(head|tail)(\s+(-n\s*)?-?\d+)?$/,'').replace(/^&\s*/,'');if(!c)return true;
    // Moving to another folder would change what the file names mean.
    if(/^(cd|chdir|pushd|popd|sl|set-location|push-location|pop-location)\b/i.test(c)){const go=/^cd\s+(?:"([^"]+)"|'([^']+)'|([^\s"']+))$/.exec(c),to=go&&abs(go[1]||go[2]||go[3]);return !!to&&/^[a-z]:/i.test(to)&&path.resolve(to).toLowerCase()===path.resolve(cwd).toLowerCase()}
    // A name may only stand for Node or these tools.
    const set=/^\$?([A-Za-z]{1,8})\s*=\s*(?:"([^"$`]+)"|'([^']+)'|([^\s"'$`]+))$/.exec(c);if(set){const v=set[2]||set[3]||set[4];if(!isFile(abs(v),process.execPath)&&!isFile(abs(v),STUDIO))return false;names[set[1]]=v;return true}
    const w=[];let at=0;const part=/\s*(?:"\$\{?([A-Za-z]{1,8})\}?"|\$([A-Za-z]{1,8})|"([^"`$\r\n%!]*)"|'([^'\r\n]*)'|([\w.,:\/\\=+@-]+))(?=\s|$)/y;
    while(at<c.length){part.lastIndex=at;const m=part.exec(c);if(!m)return false;const n=m[1]||m[2];if(n&&(!Object.hasOwn(names,n)||m[2]&&/\s/.test(names[n])))return false;w.push(n?names[n]:m[3]??m[4]??m[5]);at=part.lastIndex}
    if(w.length<2||!isFile(abs(w[0]),process.execPath)||!isFile(abs(w[1]),STUDIO))return looks(c,cwd);
    some=true;return fits(w.slice(2),cwd);
  })&&some;
}
// A new folder, or one ordinary file copied or renamed to a name that is still free, inside the project or the model's own temporary
// folder. A bare \ asks: Bash drops it, so the name would be another one. Nothing can get lost, so whoever may change files here needs no question. temp: that temporary folder, for $TMPDIR.
export function tidy(cmd,cwd,temp){
  const parts=[''];for(const m of String(cmd||'').matchAll(/"[^"]*"|'[^']*'|&&|;|\r?\n|[^]/g))/^(&&|;|\r?\n)$/.test(m[0])?parts.push(''):parts[parts.length-1]+=m[0];
  const base=real(path.resolve(cwd)),roots=[base,...(temp?[real(path.resolve(temp))]:[])],files=new Set(),dirs=new Set(),gone=new Set();let some=false;
  const place=x=>{if(/^[\\/]{2}|^-/.test(x)||/:/.test(x.replace(/^[a-z]:(?=[\\/])/i,''))||x.split(/[\\/]/).some(n=>/[. ]$/.test(n)&&n!=='.'&&n!=='..')||/^[\\/]/.test(drive(x)))return null;
    const p=real(path.resolve(cwd,drive(x))),r=roots.find(d=>p===d||p.startsWith(d.endsWith(path.sep)?d:d+path.sep));if(!r)return null;
    return p.slice(r.length).split(path.sep).some(n=>n.startsWith('.')||/^(claude|agents|gemini|tandem)\.md$|secret|credential|token|passw|\.(pem|key|pfx|p12|kdbx)$|^(auth\.json|id_(rsa|dsa|ecdsa|ed25519).*)$/i.test(n))?null:p};
  const stat=p=>{try{return fs.lstatSync(p)}catch{return null}},isDir=p=>dirs.has(p)||!gone.has(p)&&!!stat(p)?.isDirectory(),taken=p=>files.has(p)||dirs.has(p)||!gone.has(p)&&!!stat(p);
  return parts.every(one=>{
    const c=one.trim();if(!c)return true;const w=[],part=/\s*(?:"\$\{?TMPDIR\}?((?:\/[^"`$\r\n%!*?\\]*)?)"|\$\{?TMPDIR\}?((?:\/[\w.,+@-]+)*)|"([^"`$\r\n%!*?]*)"|'([^'\r\n*?]*)'|([\w.,:\/=+@-]+))(?=\s|$)/y;let at=0;
    while(at<c.length){part.lastIndex=at;const m=part.exec(c);if(!m){w.length=0;break}const t=m[1]??m[2];if(t!==undefined&&!temp)return false;w.push(t!==undefined?path.join(temp,t):m[3]??m[4]??m[5]);at=part.lastIndex}
    const kind=w[0],flags=w.slice(1).filter(x=>x.startsWith('-')),names=w.slice(1).filter(x=>!x.startsWith('-'));
    if(!/^(mkdir|cp|mv)$/.test(kind||''))return !files.size&&!dirs.size&&!gone.size?looks(c,cwd):/^(ls|pwd)(\s+-[la1h]+)?$/.test(c)||looks(c,cwd);
    if(kind==='mkdir'){if(!names.length||!flags.every(x=>/^-(p|v|pv|vp)$/.test(x)))return false;some=true;return names.every(x=>{const p=place(x);if(!p||files.has(p)||stat(p)&&!stat(p).isDirectory())return false;dirs.add(p);return true})}
    if(names.length!==2||!flags.every(x=>/^-(n|v|nv|vn)$/.test(x)))return false;
    const from=place(names[0]);let to=place(names[1]);if(!from||!to||gone.has(from)||!files.has(from)&&!(stat(path.resolve(cwd,drive(names[0])))||stat(from))?.isFile())return false;
    if(isDir(to))to=path.join(to,path.basename(from));if(taken(to)||!place(to))return false;
    files.add(to);if(kind==='mv'){gone.add(from);files.delete(from)}some=true;return true;
  })&&some;
}
// A folder outside the project: rules for a program do not reach it, only the exact words said yes to there.
const away=where=>where.startsWith('..')||path.isAbsolute(where);
export function createAllow(file){
  let all={};try{const v=JSON.parse(fs.readFileSync(file,'utf8'));if(v&&typeof v==='object')all=v}catch{}
  const key=cwd=>path.resolve(cwd).toLowerCase(),word=(where,text)=>where+'\n'+text;
  const save=off=>{try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(all,null,1));fs.renameSync(file+'.tmp',file)}catch(e){if(off)throw Error('It is off now, but Windows did not let Tandem save that, so it could come back after a restart. Try again. ('+(e.code||e.message)+')')}};
  const jobs=new Set(); // Chats whose running work may use every command until it is done. Never saved here.
  const of=cwd=>Object.hasOwn(all,key(cwd))?all[key(cwd)]:{programs:[],exact:[]};
  return {
    // false: ask. true: only risky ones ask. 'all': nothing asks.
    every(on){if(typeof on==='boolean'||on==='all'){if(on)all['*']={every:on};else delete all['*'];save(!on)}const v=all['*']?.every;return v==='all'?v:v===true},
    job(chat,on){if(!chat)return false;if(on===true)jobs.add(chat);else if(on===false)jobs.delete(chat);return jobs.has(chat)},
    jobs(off){if(off)jobs.clear();return jobs.size>0},
    // Nothing asks: you chose that for everything, or for the work in this chat.
    free(chat){return this.every()==='all'||jobs.has(chat)},
    // What the "Always" button would remember: programs, the exact words, or nothing for a risky command.
    offer(cwd,text,where=''){if(RISKY.test(text))return null;const p=!away(where)&&programs(text,cwd);return p?{programs:p}:{exact:true}},
    // edit: {temp} for somebody who may already change files without a question.
    covers(cwd,where,text,chat,edit){if(this.free(chat))return true;if(edit&&!where&&tidy(text,cwd,edit.temp))return true;if(RISKY.test(text))return false;if(!where&&(looks(text,cwd)||makes(text,cwd)))return true;if(this.every())return true;const r=of(cwd);if(r.exact.includes(word(where,text)))return true;const p=!away(where)&&programs(text,cwd);return !!p&&p.every(x=>r.programs.includes(x))},
    add(cwd,where,text){const o=this.offer(cwd,text,where);if(!o)return false;const r=structuredClone(of(cwd));if(o.programs)r.programs=[...new Set([...r.programs,...o.programs])].slice(-60);else r.exact=[...new Set([...r.exact,word(where,text)])].slice(-60);all[key(cwd)]=r;save();return true},
    list(cwd,remove){
      if(!cwd)return [];const r=of(cwd);
      if(typeof remove==='string'){r.programs=r.programs.filter(p=>'p:'+p!==remove);r.exact=r.exact.filter(e=>'e:'+e!==remove);if(!r.programs.length&&!r.exact.length)delete all[key(cwd)];save(true)} // Also when it is gone here already: the last try may not have been saved.
      return [...r.programs.map(p=>({id:'p:'+p,text:p,where:'',program:true})),...r.exact.map(e=>{const [where,...t]=e.split('\n');return {id:'e:'+e,where,text:t.join('\n')}})];
    }
  };
}
