// Stands in for "opencode acp": a second message sent during a run joins it before the next step, and both end together, as measured with the real 1.x program.
import readline from 'node:readline';
if(process.argv[2]!=='acp'){console.log('1.0.0');process.exit()}
const sl=ms=>new Promise(r=>setTimeout(r,ms)),put=o=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...o})+'\n'),S='ses_fake0123456789ab',up=u=>put({method:'session/update',params:{sessionId:S,update:u}}),conf=[{id:'model',currentValue:'fake/chat',options:[{value:'fake/chat',name:'Chat'}]}];
let busy=false,added=[],n=0;const say=t=>up({sessionUpdate:'agent_message_chunk',messageId:'m'+(++n),content:{type:'text',text:t}});
readline.createInterface({input:process.stdin}).on('line',async l=>{const m=JSON.parse(l);if(!m.method)return;const ok=result=>put({id:m.id,result});
  if(m.method==='session/new'||m.method==='session/resume')return ok({sessionId:S,configOptions:conf});
  if(m.method!=='session/prompt')return ok({configOptions:conf});
  const t=m.params.prompt[0].text;if(busy)return void added.push([t,()=>ok({stopReason:'end_turn'})]);busy=true;const wait=[];
  say('Part one.');if(/LONGJOB/.test(t.split('[Latest message from the user]').pop()))for(let i=0;i<5;i++){up({sessionUpdate:'tool_call',toolCallId:'t'+(++n),title:'read',status:'pending',rawInput:{filePath:'f'+i+'.txt'}});await sl(1000);up({sessionUpdate:'tool_call_update',toolCallId:'t'+n,status:'completed',rawInput:{filePath:'f'+i+'.txt'}});for(const [x,end] of added.splice(0)){wait.push(end);say('Heard: '+x.trim().split('\n').pop())}}
  say('All finished.');busy=false;ok({stopReason:'end_turn'});wait.forEach(f=>f());
}).on('close',()=>process.exit());
