// Fake claude.exe / codex.exe. Behaviour is chosen by the prompt; see README.md.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import readline from 'node:readline';import http from 'node:http';
const [who,...args]=process.argv.slice(2),cwd=process.cwd(),STATE=process.env.FAKE_STATE;
const parent=process.ppid;setInterval(()=>{try{process.kill(parent,0)}catch{process.exit(1)}},250).unref();
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),out=o=>process.stdout.write(JSON.stringify(o)+'\n');
const val=k=>{const i=args.indexOf(k);return i<0?'':args[i+1]};
const log=o=>fs.appendFileSync(path.join(STATE,'calls.jsonl'),JSON.stringify({t:Date.now(),who,args,cwd,env:{model:process.env.ANTHROPIC_MODEL||'',base:process.env.ANTHROPIC_BASE_URL||'',win:process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW||''},...o})+'\n');
const PLAN=[{title:'Create task1.txt',details:'Create task1.txt in the project folder with one line of text.',files:['task1.txt']},{title:'Create task2.txt',details:'Create task2.txt in the project folder with one line of text.',files:['task2.txt']}];
const fence=x=>'```tasks\n'+JSON.stringify(x,null,1)+'\n```';
function scene(prompt,canEdit){
  // Only the newest instruction counts, not roles quoted in the conversation above it.
  let role='',at=-1;for(const [r,rx] of [['planner',/You are the planner/g],['builder',/You are a builder/g],['auditor',/You are the auditor/g]])for(const m of prompt.matchAll(rx))if(m.index>at){at=m.index;role=r}
  let s=at>=0?prompt.slice(at):prompt.slice(Math.max(0,prompt.lastIndexOf('[Your turn]'),prompt.lastIndexOf('[Latest message from the user]')));
  if(!role)role=canEdit&&/\btask\b/i.test(s)?'builder':/VERDICT/.test(s)?'auditor':/```tasks/.test(s)?'planner':'';
  const flag=k=>new RegExp('\\b'+k+(role?'(?:_'+role.toUpperCase()+')?':'')+'\\b').test(s);
  return {role,s,flag};
}
function audit(s){if(/\bALWAYSFIX\b/.test(s))return fix();if(/\bALLPASS\b/.test(s))return pass();const f=path.join(STATE,'audits');let n=0;try{n=+fs.readFileSync(f,'utf8')}catch{}fs.writeFileSync(f,String(n+1));return n%2?pass():fix()}
const pass=()=>'VERDICT: PASS\n\nEverything matches the goal.',fix=()=>'VERDICT: FIX\n\ntask1.txt needs one more line.\n\n'+fence([{title:'Add a line to task1.txt',details:'Append one more line to task1.txt.',files:['task1.txt']}]);
// Runs one turn. t(text) streams text, tool(name,input,ok) reports a tool call.
async function turn(prompt,{canEdit,model,t,tool,askPermission}){
  const {role,s,flag}=scene(prompt,canEdit);
  if(flag('SLOW'))await sleep(5000);
  if(flag('LONGWAIT'))await sleep(14000);
  let ill='';try{ill=JSON.parse(fs.readFileSync(path.join(STATE,'sick.json'),'utf8'))[model]||''}catch{}
  if(ill==='delay')await sleep(4000);
  if(ill==='half'||ill==='crash'){await t('First I will look at the file.');await tool('Read',{file_path:path.join(cwd,'readme.txt')},true);if(ill==='crash')process.exit(3);throw Error('You have hit your usage limit. Try again at 6:59 AM.')}
  if(ill==='rate')throw Error('Rate limit reached. Too many requests per minute.');
  if(ill==='out')throw Error("Not logged in · Please run /login in Claude Code in a terminal on the machine where this ran · Programs started in a Claude app session can't use the app's sign-in, but subagents can");
  if(ill==='gone'){out({type:'system',subtype:'api_retry',attempt:3,max_retries:10,error_status:null,error:'unknown'});await sleep(3000);throw Error('API Error: Unable to connect to API (ECONNREFUSED)')}
  if(ill==='credits')throw Error('This account has no credit left.');
  if(ill==='limit')throw Error('You have hit your weekly limit, usage limit reached');if(ill==='loop')for(let i=0;i<9;i++)await tool('Read',{file_path:path.join(cwd,'readme.txt')},true);if(ill==='mute')await sleep(60000);if(ill==='fail')for(let i=0;i<14;i++)await tool('Glob',{pattern:'x'+i},false);
  if(flag('FAIL')&&!/MANYJOB/.test(prompt))throw Error('Scripted error');
  let text;
  if(/You keep a small memory/.test(prompt)){const talk=prompt.split('[Conversation]')[1],f=[...talk.matchAll(/USER: .*?KEEP (\w+) ([^\n]+)/g)].map(m=>({text:m[2],about:m[1]})),rm=[...talk.matchAll(/USER: .*?DROP (\w+)/g)].map(m=>(prompt.match(new RegExp('^(\\w{4,6}) \\(\\w+\\) .*'+m[1],'m'))||[])[1]).filter(Boolean);text='Sure!\n'+JSON.stringify({add:f,remove:rm})}
  else if(/SHOWIT (\S+)/.test(s))text='Here it is.\n\nSHOW: '+s.match(/SHOWIT (\S+)/).pop();
  else if(/WROTE (\S+)/.test(s)){const n=[...s.matchAll(/WROTE (\S+)/g)].pop()[1];await tool('Write',{file_path:path.join(cwd,n),content:'x'},true);text='I built it.'}
  else if(/PILOT(JOB|STUCK|MORE)/.test(prompt)&&!/^\W*\{?"?tasks|tasks block|```tasks/.test(prompt)){const f=path.join(STATE,'pilot-'+path.basename(who)+'.txt');let k=0;try{k=+fs.readFileSync(f,'utf8')}catch{}k++;const kind=prompt.match(/PILOT(JOB|STUCK|MORE)/)[1];if(kind==='JOB')fs.writeFileSync(f,String(k%3));text='pilot part '+k+'.'+(kind==='STUCK'?'\n\n**GOAL BLOCKED**':kind==='JOB'&&k>2?'\n\nGOAL DONE':'')}
  else if(/LOOP(JOB|ASK|SILENT|SAME|LONG)/.test(prompt)){const f=path.join(STATE,'loop-'+path.basename(who)+'.txt');let k=0;try{k=+fs.readFileSync(f,'utf8')}catch{}k++;const kind=[...prompt.matchAll(/LOOP(JOB|ASK|SILENT|SAME|LONG)/g)].at(-1)[1];if(kind==='JOB')fs.writeFileSync(f,String(k%4));if(kind==='LONG')await sleep(700);text=kind==='JOB'?'part '+k+' is made.\n\nLOOP: '+(k<4?'MORE part '+(k+1):'DONE'):kind==='ASK'?'I need to know.\n\n**LOOP: ASK** Which color?':kind==='SAME'?'Hm.\n\nLOOP: MORE the header':kind==='LONG'?'Bit.\n\nLOOP: MORE bit '+Math.random():'Did something.'}
  else if(/\bWEBJOB\b/.test(s)&&askPermission){const y=async(n,i)=>await askPermission('',n,i)?'yes':'no';text='Web '+[await y('WebSearch',{query:'cuts'}),await y('WebFetch',{url:'http://localhost:47821/x',prompt:'a'}),await y('WebFetch',{url:'http://192.168.1.1/',prompt:'a'}),await y('WebFetch',{url:'https://example.com/a',prompt:'a'}),await y('WebFetch',{url:'https://example.org/b',prompt:'a'})].join(' ')+'.'}
  else if(/\bRISKYASK\b/.test(s)&&askPermission){const a=[];for(let i=1;i<4;i++){a.push(await askPermission('rm -r old'+i)?'yes':'no');await sleep(300)}text='Risky '+a.join(' ')+'.'} // Three commands that always ask.
  else if(/\bASK_PERMISSION\b/.test(s)&&askPermission)text='Permission '+(await askPermission()?'allowed':'denied')+'.';
  else if(/\bASK_USER\b/.test(s)&&toolsEnv())text='You answered: '+await askTandem();
  else if(/MAKEPAGE/.test(s)&&role==='builder'){const f=path.join(cwd,'index.html');fs.writeFileSync(f,'<meta name=viewport content="width=device-width"><h1>Team '+Date.now()+'</h1><button onclick="nope.go()">Press</button>');await tool('Write',{file_path:f,content:'x'},true);text='I built it.'}
  else if(s.includes('[This is a question, not a job]'))text='You press the button.\n\n'+fence(PLAN); // A model that plans anyway.
  else if(s.includes('[The user sends this while the team is working')){const w=s.split('\n\n[')[0].split('\n').at(-1);text=/^(why|what is|how long|is it)/i.test(w)?'It is still being made.':/JUSTKNOW/.test(w)?'Noted.\n\n'+fence([]):/PLAINWISH/.test(w)?'I will do that.':'I will add it.\n\n'+fence([{title:'Extra '+w.slice(0,30),details:w,files:['extra.txt']}])}
  // A job that makes very many files, a worker who asks, and an auditor who says FAIL without a list.
  else if(/MANYJOB/.test(s)&&/asks you something\. Answer only that/.test(s))text='Yes. GOLDENANSWER: do it.';
  else if(/MANYJOB/.test(s)&&role==='planner')text='Here is the plan.\n\n'+fence([PLAN[0],{...PLAN[1],after:[1]}]);
  else if(/MANYJOB/.test(prompt)&&/has no tasks block, so nobody can make them/.test(prompt))text='VERDICT: FIX\n\n'+fence([{title:'Create task3.txt',details:'Create task3.txt in the project folder with one line of text.',files:['task3.txt']}]);
  else if(/MANYJOB/.test(s)&&role==='auditor')text=fs.existsSync(path.join(cwd,'task3.txt'))?'All there.\nVERDICT: PASS':'Must fix: task3.txt is missing. MANYJOB\nVERDICT: FAIL';
  else if(/MANYJOB/.test(s)&&role==='builder'&&/task2\.txt/.test(s.split('[Your task')[1]?.slice(0,200)||'')&&!s.includes('GOLDENANSWER')&&!fs.existsSync(path.join(cwd,'task2.txt'))&&(askedLong()<3))text='MANYJOB @Opus 5.6 should I make it?';
  else if(s.includes('Write only the block now'))text='```learned\n- LATEFIND holds matter -> the title stays 2 s\n```';
  else if(/STUDYJOB/.test(s)&&role==='planner')text=(/FORGETS/.test(s)?'':'```shared\nstore.js: SHAREDNAME(id) -> number\n```\n\nI looked.\n\n```learned\n- FOUNDONE steady cuts feel flat -> shots of 0.4 to 5 s\n- FOUNDTWO still camera -> only one camera move\n```\n\n')+fence(PLAN);
  else if(/TALKJOB/.test(s)&&role==='planner')text='Here is the plan.\n\n'+fence([PLAN[0],{...PLAN[1],after:[1]}]);
  else if(role==='planner'){await tool('Glob',{pattern:'**/*'},true);text=/\bFORGOTTASKS\b/.test(s)&&!s.includes('[It has no tasks block')?'My plan: make one file. Do you approve it?':/\bNOTASKS\b/.test(s)?'No code changes are needed.':'Here is the plan.\n\n'+fence(PLAN)}
  else if(role==='auditor'){await tool('Read',{file_path:path.join(cwd,'task1.txt')},fs.existsSync(path.join(cwd,'task1.txt')));text=audit(s)}
  else if(role==='builder'){
    if(/MANYJOB/.test(s)&&/task1\.txt/.test(s.split('[Your task')[1]?.slice(0,200)||'')){const d=path.join(cwd,'many');fs.mkdirSync(d,{recursive:true});for(let i=0;i<200;i++)fs.writeFileSync(path.join(d,'a-long-name-that-fills-the-message-'+'x'.repeat(60)+'-'+i+'.txt'),'x')}
    if(/\bRISKYJOB\b/.test(s)&&askPermission)await askPermission('rm -r old');
    // The task names its file; prefer a "Task" section over the overall goal above it.
    const names=[...s.matchAll(/\b(task\d+\.txt)\b/g)].map(m=>m[1]),name=(s.match(/\btask\b[^\n]*?\b(task\d+\.txt)\b/i)||[])[1]||names[0]||'built.txt',file=path.join(cwd,name);
    if(!canEdit)text='I have no edit tools.';
    else if(/\bLAZY\b/.test(prompt)&&!/Your last try changed no files/.test(prompt))text='Done, I created it.';
    else if(fs.existsSync(file)){const old=fs.readFileSync(file,'utf8');await tool('Read',{file_path:file},true);fs.appendFileSync(file,'another line\n');await tool('Edit',{file_path:file,old_string:old.split('\n')[0],new_string:old.split('\n')[0]+'\nanother line'},true);text='Edited '+name+'.'}
    else{await tool('Glob',{pattern:'*.txt'},true);fs.writeFileSync(file,'line one\nline two\n');await tool('Write',{file_path:file,content:'line one\nline two'},true);text='Created '+name+'.'+(/TALKJOB/.test(s)?' FIRSTWORDS '+'and so on '.repeat(700)+'LASTWORDS of '+name:'')}
  }else text=(model||who)+' says: '+s.replace(/^\[(?:Your turn|Latest message from the user)\]\s*/,'').trim().split('\n').filter(Boolean).pop()?.slice(0,300).replace(/^.*\bNAME(\w+).*$/,(w,n)=>'@'+n[0]+(n==='GPT'?'PT':n.slice(1).toLowerCase())+' hi');
  for(const w of text.match(/[\s\S]{1,24}/g)||[]){await t(w);await sleep(12)}
  return text;
}
function askedLong(){const f=path.join(STATE,'longasked');let n=0;try{n=+fs.readFileSync(f,'utf8')}catch{}fs.writeFileSync(f,String(n+1));return n}
function toolsEnv(){try{return JSON.parse(val('--mcp-config')).mcpServers.tandem.env}catch{return codexTools}}
let codexTools=null;
function askTandem(){const e=toolsEnv(),data=JSON.stringify({agent:e.TANDEM_TOOLS_AGENT,tool:'ask_user',args:{questions:[{question:'Which color?',options:[{label:'Red'},{label:'Blue'}]}]}});
  return new Promise((ok,no)=>{const r=http.request(e.TANDEM_TOOLS_URL,{method:'POST',headers:{'content-type':'application/json','x-tools-key':e.TANDEM_TOOLS_KEY}},res=>{let x='';res.on('data',d=>x+=d);res.on('end',()=>{try{const j=JSON.parse(x);ok(j.text||j.error)}catch{ok(x)}})});r.on('error',no);r.end(data)})}
const append=(f,o)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.appendFileSync(f,JSON.stringify({timestamp:new Date().toISOString(),...o})+'\n')};

{const q=args.join(' ');if(q==='login status'||q==='auth status'){const yes=!fs.existsSync(path.join(STATE,'signedout-'+who));if(who==='claude')console.log(JSON.stringify({loggedIn:yes,email:'secret@example.com'}));else console.error(yes?'Logged in using ChatGPT':'Not logged in');process.exit(yes?0:1)}}
if(args[0]==='login'||args[0]==='auth'&&args[1]==='login'){let got='';if(args.includes('--with-api-key'))for await(const d of process.stdin)got+=d;log({login:args,got:got.trim()});if(args.includes('--device-auth')){console.log('Open https://auth.openai.com/codex/device and enter ABCD-12345');await sleep(1500)}fs.rmSync(path.join(STATE,'signedout-'+who),{force:true});console.log('Successfully logged in');process.exit(0)}
if(who==='claude'&&args[0]==='plugin'){
  const st=path.join(os.homedir(),'.claude','settings.json'),root=path.join(os.homedir(),'.claude','plugins','cache','claude-plugins-official');log({plugin:args});
  if(args[1]==='list')console.log(JSON.stringify({installed:[],available:[{pluginId:'tidy-code@claude-plugins-official',name:'tidy-code',description:'Cleans up code',marketplaceName:'claude-plugins-official',source:{url:'https://github.com/a/tidy.git'},installCount:1200},{pluginId:'bad id@x',name:'bad'}]}));
  if(args[1]==='install'){const d=path.join(root,'tidy-code','1.0.0','.claude-plugin');fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'plugin.json'),JSON.stringify({name:'tidy-code',version:'1.0.0',description:'Cleans up code'}))}
  if(args[1]==='uninstall')fs.rmSync(path.join(root,'tidy-code'),{recursive:true,force:true});
  if(args[1]==='disable'||args[1]==='enable'){let j={};try{j=JSON.parse(fs.readFileSync(st,'utf8'))}catch{}j.enabledPlugins={...j.enabledPlugins,[args[2]]:args[1]==='enable'};fs.writeFileSync(st,JSON.stringify(j))}
  process.exit(0)}
if(args.includes('--version')){console.log((who==='claude'?'2.1.999':'0.0.0')+' (fake '+who+')');process.exit(0)}
// LONGJOB: says something, works in steps, and reads what the user adds before its next step.
const added=[],long=p=>/\bLONGJOB\b/.test(scene(p,true).s),heard=x=>String(x).trim().split('\n').pop();
const subStops=new Map();let cuts=false;const hooks=new Map();
if(who==='claude'){
  const host=val('--input-format')==='stream-json',model=val('--model')||'claude-default',id=val('--resume')||crypto.randomUUID();
  const tools=val('--tools'),deny=args.slice(args.indexOf('--disallowedTools')+1),denied=args.includes('--disallowedTools')&&deny.includes('Edit');
  const canEdit=host?!denied:/\b(Edit|Write)\b/.test(tools);
  const waits=new Map();let n=0,pics=0;
  const file=path.join(os.homedir(),'.claude','projects',cwd.replace(/[^A-Za-z0-9]/g,'-'),id+'.jsonl'),keep=host&&!args.includes('--no-session-persistence');
  async function run(prompt){
    log({prompt,host,session:id,images:pics,tools:args[args.indexOf('--tools')+1]||''});try{const u=JSON.parse(fs.readFileSync(path.join(STATE,'limits.json'),'utf8')).claude;setTimeout(()=>out({type:'rate_limit_event',rate_limit_info:{status:'allowed',rateLimitType:'five_hour',utilization:u,resetsAt:Math.floor(Date.now()/1000)+3600}}),30)}catch{}if(host)out({type:'system',subtype:'init',session_id:id,model});if(/\bBIGOUT\b/.test(prompt.slice(-300))&&cuts){const id='h'+Math.random();const got=new Promise(r=>hooks.set(id,r)),big=Array.from({length:500},(_,i)=>'line '+i+' plain build output here').join('\n')+'\nERROR kiwi\n';out({type:'control_request',request_id:id,request:{subtype:'hook_callback',callback_id:'trim',input:{tool_name:'Bash',tool_input:{command:'npm test'},transcript_path:path.join(os.homedir(),'.claude','projects','x','y.jsonl'),tool_response:{stdout:big,stderr:'',interrupted:false,isImage:false}}}});log({hook:await got})}if(/\bBIGJOB\b/.test(prompt.slice(-300)))for(const [a,b] of [[104000,7000],[99000,6500]]){out({type:'system',subtype:'status',status:'compacting'});await sleep(500);out({type:'system',subtype:'compact_boundary',compact_metadata:{trigger:'auto',pre_tokens:a,post_tokens:b}})}
    if(keep)append(file,{type:'user',cwd,sessionId:id,message:{role:'user',content:prompt}});
    let mid='msg_'+crypto.randomUUID(),open=false,k=0;const ev=event=>out({type:'stream_event',event});
    if(long(prompt)){const say=async x=>{const id='msg_'+crypto.randomUUID();ev({type:'message_start',message:{id}});ev({type:'content_block_start',index:0,content_block:{type:'text',text:''}});ev({type:'content_block_delta',index:0,delta:{type:'text_delta',text:x}});await sleep(50);ev({type:'content_block_stop',index:0});out({type:'assistant',message:{id,content:[{type:'text',text:x}],usage:{input_tokens:10,output_tokens:5}}})};
      await say('Part one.');for(let i=0;i<4;i++){const tid='toolu_long'+i;out({type:'assistant',message:{id:'m'+i,content:[{type:'tool_use',id:tid,name:'Read',input:{file_path:'f'+i+'.txt'}}]}});await sleep(1100);out({type:'user',message:{content:[{type:'tool_result',tool_use_id:tid,content:'ok'}]}});for(const x of added.splice(0)){log({added:x});await say('Heard: '+heard(x))}}
      await say('All finished.');out({type:'result',subtype:'success',is_error:false,result:'All finished.',session_id:id,usage:{input_tokens:10,output_tokens:5}});return}
    const start=()=>{if(!open){ev({type:'message_start',message:{id:mid}});ev({type:'content_block_start',index:0,content_block:{type:'text',text:''}});open=true}};
    if(args.includes('--thinking-display')&&/PONDER/.test(prompt)){ev({type:'content_block_start',index:0,content_block:{type:'thinking',thinking:''}});for(const w of ['Weighing ','the options.']){ev({type:'content_block_delta',index:0,delta:{type:'thinking_delta',thinking:w}});await sleep(500)}ev({type:'content_block_stop',index:0})}
    if(host&&/SPAWNSUBS/.test(prompt)){await Promise.all(['Read the files','Look at the tests'].map(async(d,q)=>{const pid='toolu_sub'+q,by={parent_tool_use_id:pid},say=(type,content)=>out({type,message:{id:'x'+q,content},...by});
      out({type:'assistant',message:{id:'a'+q,content:[{type:'tool_use',id:pid,name:'Agent',input:{description:d,prompt:'Please '+d.toLowerCase()+' carefully.'}}]}});out({type:'system',subtype:'task_started',task_id:'t'+q,tool_use_id:pid,is_backgrounded:false,task_type:'local_agent'});
      say('assistant',[{type:'text',text:'I start with **'+d+'**.'}]);say('assistant',[{type:'tool_use',id:'in'+q,name:'Read',input:{file_path:'a'+q+'.txt'}}]);await sleep(150);say('user',[{type:'tool_result',tool_use_id:'in'+q,content:'x'}]);
      const long=q?9000:2500;let gone=false;subStops.set('t'+q,()=>gone=true);for(let z=0;z<long&&!gone;z+=50)await sleep(50);
      if(!gone)say('assistant',[{type:'text',text:'SECRETREPORT '+q}]);out({type:'system',subtype:'task_notification',task_id:'t'+q,tool_use_id:pid,status:gone?'stopped':'completed',summary:gone?d:'SECRETREPORT '+q});out({type:'user',message:{content:[{type:'tool_result',tool_use_id:pid,content:gone?'[Request interrupted by user]':'ok',is_error:gone}]}})}))}
    try{
      const text=await turn(prompt,{canEdit,model:process.env.ANTHROPIC_MODEL||model,
        t:async w=>{start();ev({type:'content_block_delta',index:0,delta:{type:'text_delta',text:w}})},
        tool:async(name,input,ok)=>{const tid='toolu_'+(++k)+'_'+mid.slice(4,10);out({type:'assistant',message:{id:mid+'t'+k,content:[{type:'tool_use',id:tid,name,input}]}});await sleep(120);out({type:'user',message:{content:[{type:'tool_result',tool_use_id:tid,content:ok?'ok':'File not found',is_error:!ok}]}})},
        askPermission:host?(cmd='npm run fake-build',name='Bash',input=null)=>new Promise(r=>{const rid='req'+(++n);waits.set(rid,r);out({type:'control_request',request_id:rid,request:{subtype:'can_use_tool',tool_name:name,input:input||{command:cmd},description:'Run the fake build'}})}):null});
      if(open)ev({type:'content_block_stop',index:0});
      out({type:'assistant',message:{id:mid,content:[{type:'text',text}],usage:{input_tokens:10,output_tokens:5}}});
      if(keep)append(file,{type:'assistant',cwd,sessionId:id,message:{role:'assistant',content:[{type:'text',text}]}});
      out({type:'result',subtype:'success',is_error:false,result:text,session_id:id,usage:{input_tokens:10,output_tokens:5}});
    }catch(e){out({type:'result',subtype:'error',is_error:true,result:e.message,session_id:id});process.exitCode=1}
  }
  if(host){
    let busy=false;const rl=readline.createInterface({input:process.stdin});
    rl.on('line',async l=>{let m;try{m=JSON.parse(l)}catch{return}
      if(m.type==='control_request'&&m.request?.subtype==='stop_task'){subStops.get(m.request.task_id)?.();return out({type:'control_response',response:{subtype:'success',request_id:m.request_id,response:{}}})}
      if(m.type==='control_request'&&m.request?.subtype==='initialize'){cuts=!!m.request.hooks?.PostToolUse;return}
      if(m.type==='control_response'){const r=m.response;if(hooks.has(r.request_id)){hooks.get(r.request_id)(r.response);hooks.delete(r.request_id);return}waits.get(r.request_id)?.(r.response?.behavior==='allow');waits.delete(r.request_id);return}
      if(m.type==='user'&&busy){const c=m.message.content;added.push(typeof c==='string'?c:c.filter(x=>x.type==='text').map(x=>x.text).join('\n'));return}
      if(m.type!=='user'||busy)return;busy=true;const c=m.message.content;if(/STALE ASK_PERMISSION/.test(JSON.stringify(c))){out({type:'system',subtype:'init',session_id:id,model});out({type:'result',subtype:'success',is_error:false,num_turns:0,duration_api_ms:0,result:'',session_id:id,origin:{kind:'task-notification'},usage:{input_tokens:0,output_tokens:0}});await sleep(400)}pics=typeof c==='string'?0:c.filter(x=>x.type==='image').length;await run(typeof c==='string'?c:c.filter(x=>x.type==='text').map(x=>x.text).join('\n'));});
    rl.on('close',()=>setTimeout(()=>process.exit(),20));
  }else{let s='';for await(const d of process.stdin)s+=d;
    if(val('--output-format')==='text'){log({prompt:s});process.stdout.write('Helper answer.')}else await run(s);process.exit()}
}else if(args[0]==='exec'){
  let prompt='';for await(const d of process.stdin)prompt+=d;log({prompt});
  const canEdit=val('--sandbox')==='workspace-write'||args.some(a=>/sandbox_mode=.?workspace-write/.test(a)),model=val('-m')||'codex-default';let k=0;
  out({type:'thread.started',thread_id:args[1]==='resume'?args.at(-2):crypto.randomUUID()});out({type:'turn.started'});
  // The way the real Codex answers: a note, a wrapped command, then a short answer.
  if(prompt.split('[Latest message from the user]').pop().includes('LIKE CODEX')){const f=/file (\w+\.txt)/.exec(prompt.split('[Latest message from the user]').pop())?.[1]||'like.txt',cmd='"C:\\\\WINDOWS\\\\powershell.exe" -Command "npm test; Set-Content -LiteralPath \''+f+'\' -Value \'hi\'"',c={id:'c1',type:'command_execution',command:cmd};
    out({type:'item.completed',item:{id:'n1',type:'agent_message',text:'First I will write the file in the project folder.'}});out({type:'item.started',item:{...c,status:'in_progress'}});fs.writeFileSync(f,'hi');await sleep(150);out({type:'item.completed',item:{...c,status:'completed'}});out({type:'item.completed',item:{id:'n2',type:'agent_message',text:'done'}});const r=args.includes('resume')?2:1;out({type:'turn.completed',usage:{input_tokens:1000*r,cached_input_tokens:600*r,output_tokens:50*r}});process.exit()}
  try{let acc='';const text=await turn(prompt,{canEdit,model,t:async w=>{acc+=w;out({type:'item.updated',item:{id:'m1',type:'agent_message',text:acc}})},
    tool:async(name,input,ok)=>{const id='i'+(++k),edit=/Edit|Write/.test(name),item=edit?{id,type:'file_change',changes:[{path:input.file_path,kind:'update'}]}:{id,type:'command_execution',command:name+' '+(input.file_path||input.pattern)};
      out({type:'item.started',item:{...item,status:'in_progress'}});await sleep(120);out({type:'item.completed',item:{...item,status:ok?'completed':'failed'}})}});
    out({type:'item.completed',item:{id:'m1',type:'agent_message',text}});out({type:'turn.completed',usage:{input_tokens:10,output_tokens:5}});
    if(val('--output-last-message'))fs.writeFileSync(val('--output-last-message'),text);
  }catch(e){out({type:'turn.failed',error:{message:e.message}});process.exitCode=1}
  setTimeout(()=>process.exit(),20);
}else if(args[0]==='app-server'){
  let id='',opts={},eph=false,file='';const waits=new Map();let rid=9000;
  const rl=readline.createInterface({input:process.stdin}),note=(method,params)=>out({method,params});
  const fileFor=()=>{const d=new Date(),p=x=>String(x).padStart(2,'0');const root=path.join(os.homedir(),'.codex','sessions');
    try{for(const f of fs.readdirSync(root,{recursive:true}))if(String(f).endsWith(id+'.jsonl'))return path.join(root,String(f))}catch{}
    return path.join(root,String(d.getFullYear()),p(d.getMonth()+1),p(d.getDate()),'rollout-'+Date.now()+'-'+id+'.jsonl')};
  rl.on('line',async l=>{let m;try{m=JSON.parse(l)}catch{return}const x=m.params||{},ok=result=>out({id:m.id,result});
    if(!m.method){waits.get(m.id)?.(m.result?.decision==='accept');return}
    if(m.method==='initialize')return ok({});
    if(m.method==='account/rateLimits/read'){let u=0;try{u=JSON.parse(fs.readFileSync(path.join(STATE,'limits.json'),'utf8')).codex}catch{return out({id:m.id,error:{message:'not signed in'}})}return ok({rateLimits:{primary:{usedPercent:u,windowDurationMins:300,resetsAt:Math.floor(Date.now()/1000)+3600},secondary:{usedPercent:7,windowDurationMins:10080,resetsAt:Math.floor(Date.now()/1000)+86400},credits:null,planType:'plus',rateLimitReachedType:null}})}
    if(m.method==='model/list')return ok({data:[{id:'gpt-listed',model:'gpt-listed',displayName:'GPT Listed',hidden:false,supportedReasoningEfforts:[{reasoningEffort:'low'},{reasoningEffort:'high'}]}]});
    if(m.method==='thread/start'||m.method==='thread/resume'){opts=x;id=x.threadId||crypto.randomUUID();eph=!!x.ephemeral;file=fileFor();codexTools=x.config?.mcp_servers?.tandem?.env||null;
      if(!eph&&!fs.existsSync(file))append(file,{type:'session_meta',payload:{id,cwd:x.cwd,source:'app'}});return ok({thread:{id},model:x.model||'codex-default'})}
    if(m.method==='turn/steer'){added.push(x.input.filter(i=>i.type==='text').map(i=>i.text).join('\n'));return ok({})}if(m.method==='turn/interrupt'){subStops.get(x.threadId+x.turnId)?.();return ok({})}
    if(m.method?.startsWith('plugin/')||m.method==='config/value/write'){
      const home=path.join(os.homedir(),'.codex'),dir=path.join(home,'plugins','cache','store','motion','1.0.0','.codex-plugin'),conf=path.join(home,'config.toml');log({plugin:m.method,x});
      const one={id:'motion@store',name:'motion',installed:fs.existsSync(dir),enabled:true,installPolicy:'AVAILABLE',availability:'AVAILABLE',source:{type:'local',path:home},interface:{displayName:'Motion',shortDescription:'Make videos',developerName:'Motion Co',category:'Creativity'}};
      if(m.method==='plugin/list')return ok({marketplaces:[{name:'store',path:path.join(home,'market.json'),interface:{displayName:'Store'},plugins:[one]}]});
      if(m.method==='plugin/installed')return ok({marketplaces:[{name:'shop',plugins:[{...one,id:'app-6a8d784b60cc81919aeafbfaeda5fbcf@shop',installed:true,interface:{displayName:'ElevenLabs'}}]}]});
      if(m.method==='plugin/install'){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'plugin.json'),JSON.stringify({name:'motion',version:'1.0.0',interface:one.interface}));return ok({authPolicy:'ON_INSTALL',appsNeedingAuth:[]})}
      if(m.method==='plugin/uninstall'){fs.rmSync(path.join(home,'plugins','cache','store','motion'),{recursive:true,force:true});return ok({})}
      fs.appendFileSync(conf,'\n['+x.keyPath.replace(/\.enabled$/,'')+']\nenabled = '+x.value+'\n');return ok({status:'ok'})}
    if(m.method!=='turn/start')return m.id!=null&&ok({});
    const prompt=x.input.filter(i=>i.type==='text').map(i=>i.text).join('\n'),turnId='turn_'+Date.now();
    log({prompt,session:id,opts});ok({turn:{id:turnId}});note('turn/started',{turn:{id:turnId}});
    const rec=(role,text)=>{if(!eph)append(file,{type:'response_item',payload:{type:'message',role,content:[{type:role==='user'?'input_text':'output_text',text}]}})};rec('user',prompt);
    if(x.summary==='auto'&&/PONDER/.test(prompt)){note('item/reasoning/summaryPartAdded',{itemId:'r1'});for(const w of ['Codex ','weighs it.']){note('item/reasoning/summaryTextDelta',{itemId:'r1',delta:w});await sleep(500)}}
    if(/SPAWNSUBS/.test(prompt)){await Promise.all(['kid-a','kid-b'].map(async(c,q)=>{const n=(method,p)=>note(method,{threadId:c,...p});note('item/completed',{threadId:id,item:{type:'collabAgentToolCall',id:'s'+q,tool:'spawnAgent',status:'completed',receiverThreadIds:[c],prompt:'Codex job '+q,agentsStates:{}}});n('turn/started',{turn:{id:'kt'+q}});n('item/agentMessage/delta',{turnId:'kt'+q,itemId:'km',delta:'LEAK'});n('item/completed',{turnId:'kt'+q,item:{type:'agentMessage',id:'km',text:'Kid says hi '+q}});n('item/completed',{turnId:'kt'+q,item:{type:'commandExecution',id:'kc'+q,command:'dir',status:'completed',exitCode:0}});let gone=false;subStops.set(c+'kt'+q,()=>gone=true);for(let z=0;z<(q?9000:2000)&&!gone;z+=50)await sleep(50);n('turn/completed',{turn:{id:'kt'+q,status:gone?'interrupted':'completed'}})}))}
    if(long(prompt)){let q=0;const say=async text=>{const itemId='lm'+(++q);note('item/agentMessage/delta',{itemId,delta:text});await sleep(50);note('item/completed',{item:{id:itemId,type:'agentMessage',text}})};await say('Part one.');for(let i=0;i<4;i++){const item={id:'lc'+i,type:'commandExecution',command:'step '+i};note('item/started',{item:{...item,status:'inProgress'}});await sleep(1100);note('item/completed',{item:{...item,status:'completed',exitCode:0}});for(const x of added.splice(0)){log({added:x});await say('Heard: '+heard(x))}}await say('All finished.');return note('turn/completed',{turn:{id:turnId,status:'completed'}})}
    let k=0;try{const text=await turn(prompt,{canEdit:opts.sandbox!=='read-only',model:opts.model||'codex-default',t:async w=>note('item/agentMessage/delta',{itemId:'m1',delta:w}),
      tool:async(name,input,good)=>{const iid='c'+(++k),edit=/Edit|Write/.test(name),item=edit?{id:iid,type:'fileChange',changes:[{path:input.file_path,kind:{type:'update'},diff:'+line'}]}:{id:iid,type:'commandExecution',command:name+' '+(input.file_path||input.pattern)};
        note('item/started',{item:{...item,status:'inProgress'}});await sleep(120);note('item/completed',{item:{...item,status:good?'completed':'failed',exitCode:edit?undefined:good?0:1}})},
      askPermission:(cmd='npm run fake-build')=>new Promise(r=>{const q=++rid;waits.set(q,r);out({id:q,method:'item/commandExecution/requestApproval',params:{itemId:'x',cwd,command:cmd,reason:'Run the fake build'}})})});
      note('item/completed',{item:{id:'m1',type:'agentMessage',text}});rec('assistant',text);note('turn/completed',{turn:{id:turnId,status:'completed'}});
    }catch(e){note('turn/completed',{turn:{id:turnId,status:'failed',error:{message:e.message}}})}
  });
  rl.on('close',()=>setTimeout(()=>process.exit(),20));
}else{log({prompt:''});process.exit(0)}
