// A second copy of what you chose: wallpaper, fonts, colors, layout and your own pictures. The window keeps these in the browser
// storage of Windows' web view, which can be emptied without a warning. Tandem puts them back before the page draws.
import fs from 'node:fs';import path from 'node:path';
const PICS=['profileImages','photo','wall','cursor','font'],MOST=12e6;
export function createKept({here}){
  const file=path.join(here,'kept.json'),dir=path.join(here,'kept-pictures'),pic=k=>path.join(dir,k+'.json');
  const read=f=>{try{const x=JSON.parse(fs.readFileSync(f,'utf8'));return x&&x.items&&typeof x.items==='object'?x:null}catch{return null}};
  const write=(f,s)=>{fs.writeFileSync(f+'.tmp',s);fs.renameSync(f+'.tmp',f)};
  const now=()=>read(file)||read(file+'.old');
  return {
    // Only the window itself gets this: the server refuses every request without the window's key.
    script(){const k=now(),pics=PICS.filter(x=>fs.existsSync(pic(x)));return '<script>window.tandemKept='+JSON.stringify({items:k?.items||null,again:k?.again===true,pics}).replace(/[<\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))+'</script>'},
    picture:k=>PICS.includes(k)&&fs.existsSync(pic(k))?fs.readFileSync(pic(k)):null,
    handle(b){
      if(b.action==='save'){
        const items={};let n=0;for(const [k,v] of Object.entries(b.items&&typeof b.items==='object'?b.items:{}))if(typeof v==='string'&&k.length<=200&&n+k.length+v.length<MOST){items[k]=v;n+=k.length+v.length}
        const had=read(file),count=Object.keys(items).length;if(!count)return {error:'Nothing to keep.'};
        if(had&&count<Object.keys(had.items).length/2)fs.copyFileSync(file,file+'.old');
        write(file,JSON.stringify({v:1,at:Date.now(),items}));return {ok:true};
      }
      if(b.action==='picture'){
        if(!PICS.includes(b.key))return {error:'Unknown picture.'};
        if(b.value==null)fs.rmSync(pic(b.key),{force:true});else{fs.mkdirSync(dir,{recursive:true});write(pic(b.key),JSON.stringify(b.value))}
        return {ok:true};
      }
      return {error:'Unknown action.'};
    }
  };
}
