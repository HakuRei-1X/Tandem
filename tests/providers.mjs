// The services in Connect an AI: how each one is asked for its models, how a wrong key is found, and what a chat sends. No real keys or requests.
import {createConnect,PROVIDERS} from '../board/connect.mjs';
import {Writable} from 'node:stream';
import fs from 'node:fs';import path from 'node:path';
let n=0,bad=0;const ok=(v,name,more)=>{v?n++:bad++;console.log((v?'PASS ':'FAIL ')+name+(v||more===undefined?'':' '+JSON.stringify(more)))};
fs.mkdirSync(path.join(import.meta.dirname,'runs'),{recursive:true});
const dir=fs.mkdtempSync(path.join(import.meta.dirname,'runs','providers-')),real=globalThis.fetch,seen=[];
let answer=()=>Response.json({data:[{id:'fake'}]});
globalThis.fetch=async(url,opt={})=>{seen.push({url:String(url),opt});return answer(String(url),opt)};
const c=createConnect(path.join(dir,'c.json'),(m,x)=>x),save=(id,key='test-key-123')=>c.manage({action:'save',id,key}),of=(d,id)=>d.providers?.find(p=>p.id===id);
try{
  ok(new Set(PROVIDERS.map(p=>p.id)).size===PROVIDERS.length&&PROVIDERS.every(p=>[p.base,p.keys,...(p.regions||[]).map(r=>r[2])].filter(Boolean).every(u=>/^https:\/\//.test(u))),'every service has its own id and safe addresses');
  for(const p of PROVIDERS){answer=()=>Response.json({data:[{id:'fake'}]});const r=await save(p.id);ok(!r.error&&of(r,p.id).connected,p.name+' connects',r.error)}
  for(const id of ['nvidia','sambanova','huggingface']){
    await c.manage({action:'remove',id});
    answer=(u,o)=>o.method==='POST'||/whoami/.test(u)?new Response('{"error":"Unauthorized"}',{status:401}):Response.json({data:[{id:'fake'}]});
    const r=await save(id);ok(/did not accept this key/.test(r.error||''),id+' lists models to anyone, and a wrong key is still found',r);
  }
  for(const id of ['nvidia','sambanova']){
    seen.length=0;answer=(u,o)=>o.method==='POST'?new Response('{"error":{"message":"messages must not be empty"}}',{status:400}):Response.json({data:[{id:'fake'}]});
    const r=await save(id),post=seen.find(x=>x.opt.method==='POST');ok(!r.error&&JSON.parse(post.opt.body).messages.length===0,id+' tests a key without running a model',r.error);
  }
  answer=(u,o)=>o.method==='POST'?new Response('{"message":"Invalid API key"}',{status:400}):Response.json({data:[{id:'fake'}]});
  ok(!!(await save('sambanova')).error,'a wrong key said with status 400 is found too');
  seen.length=0;answer=()=>Response.json({data:[{id:'claude-a',created_at:'2026-01-01T00:00:00Z',max_input_tokens:200000},{id:'claude-b',created_at:'2026-06-01T00:00:00Z'}]});
  let r=await save('anthropic');const h=seen[0].opt.headers;
  ok(h['x-api-key']==='test-key-123'&&h['anthropic-version']&&!h.authorization&&of(r,'anthropic').models[0]==='claude-b'&&of(r,'anthropic').info['claude-a'].ctx===200000,'Claude API: key in its own header, newest model first, size kept',of(r,'anthropic'));
  answer=()=>Response.json({data:['gpt-6','dall-e-3','sora-2','babbage-002','gpt-3.5-turbo-instruct','gpt-image-1','text-embedding-3-small','gpt-4o-search-preview'].map(id=>({id}))});
  r=await save('openai');ok(of(r,'openai').models.join()==='gpt-6','OpenAI: only chat models',of(r,'openai').models);
  answer=()=>Response.json([{id:'a/chat',type:'chat',context_length:4096},{id:'a/draw',type:'image'},{id:'a/Llama-Guard',type:'moderation'},{id:'a/Llama-Instruct',type:'chat'}]);
  r=await save('together');ok(of(r,'together').models.join()==='a/chat,a/Llama-Instruct','Together AI: a plain list, chat models only',of(r,'together').models);
  answer=()=>Response.json({data:[{id:'yes',supports_chat:true},{id:'no',supports_chat:false}]});
  r=await save('fireworks');ok(of(r,'fireworks').models.join()==='yes','Fireworks: chat models only');
  answer=()=>Response.json({models:[{name:'command-x',endpoints:['chat'],context_length:128000},{name:'sorter',endpoints:['classify']}]});
  r=await save('cohere');ok(of(r,'cohere').models.join()==='command-x'&&of(r,'cohere').info['command-x'].ctx===128000,'Cohere: its own kind of list works too',of(r,'cohere').models);
  answer=u=>/whoami/.test(u)?Response.json({name:'x'}):Response.json({data:[{id:'m',providers:[{context_length:32768},{context_length:131072}]}]});
  r=await save('huggingface');ok(of(r,'huggingface').info.m?.ctx===32768,'Hugging Face: the size comes from the services behind it');
  const chat=async(id,model,response)=>{seen.length=0;answer=(u)=>response||new Response(/responses/.test(u)?'data: {"type":"response.output_text.delta","delta":"Hi"}\n\n':'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
    let out='';const res=new Writable({write(b,e,f){out+=b;f()}});res.writeHead=()=>{res.headersSent=true};let err;await c.chat({id,model,messages:[{role:'user',content:'Hi'}]},res,(j)=>{err=j});return {out,err,url:seen[0]?.url,head:seen[0]?.opt.headers,body:JSON.parse(seen[0]?.opt.body||'{}')}};
  const denied=async(status,error)=>(await chat('openai','gpt-6',Response.json({error},{status}))).err?.error||'';
  ok(/^OpenAI is out of quota/.test(await denied(429,{code:'insufficient_quota',message:'Check billing details.'})),'a structured quota rejection can trigger the selected backup');
  ok(/^OpenAI is out of quota/.test(await denied(429,{type:'insufficient_quota'})),'quota can also be reported in the error type');
  ok(/limiting requests/.test(await denied(429,{code:'rate_limit_exceeded',message:'Try again in 2s'})),'ordinary throttling is not a billing failure');
  ok(/no credit left/.test(await denied(402,{})),'a credit rejection is identified without a vendor-specific message');
  const o=await chat('openai','gpt-6');ok(/"content":"Hi"/.test(o.out)&&o.url==='https://api.openai.com/v1/responses'&&o.body.store===false,'an OpenAI chat works and asks OpenAI not to keep it',o);
  const a=await chat('anthropic','claude-b');ok(/"content":"Hi"/.test(a.out)&&a.url==='https://api.anthropic.com/v1/chat/completions'&&a.head.authorization==='Bearer test-key-123'&&a.body.stream_options?.include_usage&&!('reasoning_effort' in a.body),'a Claude API chat works and reports its tokens',a);
  for(const id of ['groq','minimax','cohere','nvidia']){const x=await chat(id,'m');ok(/"content":"Hi"/.test(x.out)&&!x.err,id+' chat works',x.err)}
}finally{globalThis.fetch=real;fs.rmSync(dir,{recursive:true,force:true})}
console.log(n+' passed, '+bad+' failed');process.exit(bad?1:0);
