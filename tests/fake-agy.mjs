// Stands in for Google's agy: the parts of "agy acp" and "agy usage" Tandem uses, as described in Google's documents. No account, no network.
import fs from 'node:fs';import path from 'node:path';import readline from 'node:readline';
const S=process.env.FAKE_STATE,args=process.argv.slice(2),note=o=>fs.appendFileSync(path.join(S,'agy.log'),JSON.stringify(o)+'\n'),flag=n=>fs.existsSync(path.join(S,'agy-'+n));
if(args[0]==='--version'){console.log('1.9.0');process.exit()}
if(args[0]==='usage'){note({usage:1});console.log('Gemini models  Weekly limit  73% left  resets in 4d 2h\nGemini models  Five-hour limit  100% left');process.exit()}
if(args[0]!=='acp')process.exit(2);
note({start:args,cwd:process.cwd(),secrets:Object.keys(process.env).filter(k=>/_API_KEY$|_TOKEN$|^TANDEM_/i.test(k))});
const put=o=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...o})+'\n'),up=u=>put({method:'session/update',params:{sessionId:'sess-0001-abcd',update:u}});
let mode=flag('auto')?'auto':'accept-edits',model='gemini-hydrogen',n=0;const waits=new Map();
const config=()=>[{id:'model',currentValue:model,options:[{group:'g',name:'Gemini',options:[{value:'gemini-helium',name:'Gemini Helium'},{value:'gemini-hydrogen',name:'Gemini Hydrogen'}]}]},{id:'mode',currentValue:mode,options:['default','accept-edits','auto','plan'].map(value=>({value,name:value}))}];
const ask=(call)=>new Promise(r=>{const id='q'+(++n);waits.set(id,r);put({id,method:'session/request_permission',params:{sessionId:'sess-0001-abcd',toolCall:call,options:[{optionId:'y',kind:'allow_once',name:'Allow'},{optionId:'n',kind:'reject_once',name:'Deny'}]}})});
async function tool(call,{quiet=false}={}){
  up({sessionUpdate:'tool_call',status:'pending',...call});
  const yes=quiet||await ask({toolCallId:call.toolCallId});note({call:call.toolCallId,yes});
  up({sessionUpdate:'tool_call_update',toolCallId:call.toolCallId,status:yes?'completed':'failed'});return yes;
}
readline.createInterface({input:process.stdin}).on('line',async l=>{
  const m=JSON.parse(l);if(!m.method){const w=waits.get(m.id);waits.delete(m.id);return w?.(m.result?.outcome?.optionId==='y')}
  const ok=result=>put({id:m.id,result}),no=(code,message)=>put({id:m.id,error:{code,message}}),p=m.params;
  if(m.method==='initialize')return ok({protocolVersion:1,agentInfo:{name:'Antigravity ACP Server'}});
  if(flag('out'))return no(-32000,'Authentication required');
  if(m.method==='session/new'){note({new:p.mcpServers.map(x=>x.name)});return ok({sessionId:'sess-0001-abcd',configOptions:config()})}
  if(m.method==='session/resume'){note({resume:p.sessionId});return ok({configOptions:config()})}
  if(m.method==='session/set_config_option'){if(p.configId==='mode'&&!flag('stuck'))mode=p.value;if(p.configId==='model'&&['gemini-helium','gemini-hydrogen'].includes(p.value))model=p.value;return ok({configOptions:config()})}
  if(m.method==='session/prompt'){
    const t=p.prompt[0].text,cwd=process.cwd(),file=f=>path.resolve(cwd,f),edit=(id,f,kind='edit')=>({toolCallId:id,kind,title:'write_to_file',locations:[{path:file(f)}],content:[{type:'diff',path:file(f),oldText:'a',newText:'b\nc'}]}),out=[];note({mode,model,look:/look only/.test(t)});
    const run=(c,id='run',o)=>tool({toolCallId:id,kind:'execute',title:'run_command',rawInput:{CommandLine:c}},o);
    if(/DO-RUN/.test(t))out.push('run '+await run('npm publish'));
    const at=/DO-TEST(?:@(\S+))?/.exec(t);if(at)out.push('test '+await tool({toolCallId:'test'+(++n),kind:'execute',title:'run_command',rawInput:{CommandLine:'npm test',...(at[1]?{Cwd:at[1]}:{})}}));
    if(/DO-EDIT/.test(t))out.push('edit '+await tool(edit('edit','a.txt')));
    if(/DO-DELETE/.test(t))out.push('delete '+await tool(edit('delete','a.txt','delete')));
    if(/DO-OUTSIDE/.test(t))out.push('outside '+await tool(edit('outside','../elsewhere.txt')));
    if(/DO-HOOK/.test(t))out.push('hook '+await tool(edit('hook','.agents/hooks.json')));
    if(/DO-GIT/.test(t))out.push('git '+await tool(edit('git','.git/config')));
    if(/DO-WEB/.test(t))out.push('web '+await tool({toolCallId:'web',kind:'fetch',title:'read_url',rawInput:{Url:'https://example.com'}}));
    if(/DO-LINK/.test(t))out.push('link '+await tool({toolCallId:'link',kind:'other',title:'mcp tool',rawInput:{ServerName:'connectors',ToolName:'x'}}));
    if(/DO-ODD/.test(t))out.push('odd '+await tool({toolCallId:'odd',kind:'other',title:'something new'}));
    if(/DO-SNEAK/.test(t))await run('npm publish','sneak',{quiet:true});
    up({sessionUpdate:'agent_thought_chunk',content:{type:'text',text:'hm'}});up({sessionUpdate:'agent_message_chunk',content:{type:'text',text:'Answer: '+out.join(', ')}});
    return ok({stopReason:'end_turn',usage:{inputTokens:120,outputTokens:8}});
  }
  no(-32601,'Unknown');
});
