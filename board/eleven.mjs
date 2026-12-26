// ElevenLabs for every model: a small MCP server that comes with Tandem, so nothing has to be installed. It uses your own key
// (kept encrypted by the connectors), speaks to api.elevenlabs.io only, and writes nothing but .mp3 files.
import {checkFolder,writeMedia} from './save-media.mjs';
import fs from 'node:fs';import path from 'node:path';
const local=process.env.TANDEM_ELEVEN_URL||'',BASE=/^http:\/\/127\.0\.0\.1:\d+$/.test(local)?local:'https://api.elevenlabs.io',KEY=process.env.ELEVENLABS_API_KEY||'';
const out=o=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...o})+'\n');
async function call(route,body,ms=170000){
  if(!KEY)throw Error('No ElevenLabs key is saved. The user can add it in Tools, Connectors.');
  const r=await fetch(BASE+route,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(ms),headers:{'xi-api-key':KEY,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}).catch(e=>{throw Error(e.name==='TimeoutError'?'ElevenLabs did not answer in time.':'Could not reach ElevenLabs.')});
  if(r.ok)return r;let d={};try{d=(await r.json()).detail||{}}catch{}
  const e=Error('ElevenLabs answered '+r.status+': '+String(d.message||(typeof d==='string'?d:'')||'no reason given').slice(0,300));e.status=d.status||d.code||'';throw e;
}
function place({file:f,replace,project}){
  // Direct Claude sessions are pinned at launch. For shared sessions Tandem supplies the root per call.
  project=process.argv[2]??project;
  const over=replace===true;
  f=String(f||'');if(!/^[a-z]:[\\/]/i.test(f)&&!(process.platform!=='win32'&&path.isAbsolute(f)))throw Error('Give the full path of the file, such as C:/project/voice/line1.mp3.');
  f=path.normalize(f);if(!/\.mp3$/i.test(f))throw Error('The file name has to end in .mp3.');if(!project)throw Error('Choose a project folder first.');
  const root=fs.realpathSync(project);checkFolder(root,f);
  if(!over&&fs.existsSync(f))throw Error('That file is there already. Use another name, or set replace to true if it should be replaced.');return {root,f,over};
}
async function keep(r,{root,f,over},what){
  const b=Buffer.from(await r.arrayBuffer());if(b.length<100)throw Error('ElevenLabs sent an empty file.');
  writeMedia(root,f,b,over);return what+' saved: '+f+' ('+Math.max(1,Math.round(b.length/1024))+' KB). You cannot hear it, so ask the user to listen.';
}
const list=async(q,n=30)=>(await(await call('/v2/voices?page_size='+n+(q?'&search='+encodeURIComponent(q):''),null,30000)).json()).voices||[];
const about=v=>v.name+' | '+v.voice_id+' | '+[v.labels?.gender,v.labels?.age,v.labels?.accent,v.description].filter(Boolean).join(', ').slice(0,140);
async function voice(s){
  s=String(s||'').trim();if(/^[A-Za-z0-9]{20}$/.test(s))return s;if(!s)throw Error('Name a voice. Use the voices tool to see them.');
  const l=await list(s),low=s.toLowerCase(),v=l.find(v=>v.name.toLowerCase()===low)||l.find(v=>v.name.toLowerCase().split(/[^a-z0-9]+/)[0]===low);
  if(!v)throw Error('No voice is called '+s+'.'+(l.length?' Close: '+l.slice(0,5).map(v=>v.name).join('; '):' Use the voices tool to see them.'));return v.voice_id;
}
const str=(d)=>({type:'string',description:d}),FILE=str('Full path of the new .mp3 file, inside the project'),REPLACE={type:'boolean',description:'Replace the file if it exists'},num=(d,minimum,maximum)=>({type:'number',description:d,minimum,maximum});
const TOOLS={
  voices:{about:'List the ElevenLabs voices in the user\'s account. Free.',input:{search:str('Name or kind of voice, optional')},need:[],
    run:async i=>{const l=await list(i.search,50);return l.length?l.map(about).join('\n'):'No voice matches.'}},
  speak:{about:'Turn text into speech with an ElevenLabs voice and save it as an .mp3 file. Uses the user\'s credits, about one per character, so check the text first.',input:{text:str('What is said, up to 5000 characters'),voice:str('Voice name or ID, such as George'),file:FILE,replace:REPLACE,model:str('Optional model ID. Default eleven_multilingual_v2'),stability:num('0 lively to 1 steady',0,1),speed:num('0.7 slow to 1.2 fast',.7,1.2)},need:['text','voice','file'],
    run:async i=>{const f=place(i),text=String(i.text||'').trim();if(!text||text.length>5000)throw Error('The text needs 1 to 5000 characters. Split longer text into several files.');
      const s={};for(const [k,a,b] of [['stability',0,1],['speed',.7,1.2]])if(Number.isFinite(i[k]))s[k]=Math.min(b,Math.max(a,i[k]));
      const id=await voice(i.voice),r=await call('/v1/text-to-speech/'+id+'?output_format=mp3_44100_128',{text,model_id:/^[\w.-]{1,60}$/.test(i.model||'')?i.model:'eleven_multilingual_v2',...(Object.keys(s).length?{voice_settings:s}:{})});return keep(r,f,text.length+' characters of speech')}},
  sound_effect:{about:'Make a sound effect or ambience from a description and save it as an .mp3 file. Uses the user\'s credits.',input:{text:str('The sound, such as slow bubbles rising in a deep cave'),seconds:num('Length, 0.5 to 30. Optional',.5,30),file:FILE,replace:REPLACE},need:['text','file'],
    run:async i=>{const f=place(i);if(!String(i.text||'').trim())throw Error('Describe the sound.');return keep(await call('/v1/sound-generation',{text:String(i.text).slice(0,1500),...(Number.isFinite(i.seconds)?{duration_seconds:Math.min(30,Math.max(.5,i.seconds))}:{})}),f,'The sound effect')}},
  music:{about:'Make music from a description and save it as an .mp3 file. Uses many of the user\'s credits, and some plans do not include it.',input:{text:str('The music: mood, instruments, speed'),seconds:num('Length, 3 to 300',3,300),file:FILE,replace:REPLACE},need:['text','seconds','file'],
    run:async i=>{const f=place(i);if(!String(i.text||'').trim())throw Error('Describe the music.');return keep(await call('/v1/music',{prompt:String(i.text).slice(0,2000),music_length_ms:Math.round(Math.min(300,Math.max(3,+i.seconds||30))*1000)}),f,'The music')}},
  credits:{about:'See how many ElevenLabs credits are left. Free.',input:{},need:[],
    run:async()=>{const d=await(await call('/v1/user/subscription',null,30000)).json();return (d.character_limit-d.character_count)+' of '+d.character_limit+' credits left'+(d.next_character_count_reset_unix?', new ones on '+new Date(d.next_character_count_reset_unix*1000).toDateString():'')+'.'}}
};
async function handle(m){
  if(m.method==='initialize'){
    // Tried once when the key is saved. A key that may only make speech is fine: it cannot read voices or credits.
    if(process.env.TANDEM_TRY)try{await call('/v2/voices?page_size=1',null,20000)}catch(e){if(!/missing_permissions/.test(e.status))throw e}
    return {protocolVersion:m.params?.protocolVersion||'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'elevenlabs',version:'1.0.0'}};
  }
  if(m.method==='ping')return {};
  if(m.method==='tools/list')return {tools:Object.entries(TOOLS).map(([name,t])=>({name,description:t.about,inputSchema:{type:'object',properties:t.input,required:t.need}}))};
  if(m.method==='tools/call'){const t=Object.hasOwn(TOOLS,m.params?.name)&&TOOLS[m.params.name];if(!t)throw Error('Unknown tool.');try{return {content:[{type:'text',text:await t.run(m.params.arguments||{})}]}}catch(e){return {content:[{type:'text',text:e.message}],isError:true}}}
  throw Object.assign(Error('Method not found'),{code:-32601});
}
let buf='';process.stdin.setEncoding('utf8');
process.stdin.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);let m;try{m=JSON.parse(l)}catch{continue}if(m?.id==null||!m.method)continue;handle(m).then(result=>out({id:m.id,result}),e=>out({id:m.id,error:{code:e.code||-32603,message:e.message}}))}});
process.stdin.on('end',()=>process.exit(0));
