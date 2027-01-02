// Answers that outlive the page. When the page reloads, the model keeps working and the new page picks its answer up where it was.
// open(id,res): a stand-in for res that the endpoint writes to. attach(id,res): send everything so far, then the rest.
// The work ends when the user stops it, or when no page has come back for it within `grace`.
import {Writable} from 'node:stream';import {EventEmitter} from 'node:events';import {StringDecoder} from 'node:string_decoder';
const ID=/^[a-z0-9-]{4,60}$/i,MOST=40e6;
export function createJobs({grace=120000,keep=600000}={}){
  const all=new Map(),lines=new Map(),ended=new Set();
  // A broken upstream connection still consumed its request. Keep only the ID so a
  // delayed POST cannot start the same work again after the reply has been freed.
  function remember(id){
    ended.add(id);setTimeout(()=>ended.delete(id),keep).unref();
  }
  // A browser keeps at most six connections to one server. With an answer on each, a click on Allow or Stop found none free and
  // waited for the agent that waited for the click. So all answers of a page come over one line, each with its job's name.
  class Lane extends EventEmitter{
    constructor(l,id){super();this.l=l;this.id=id;this.dec=new StringDecoder('utf8');l.lanes.add(this)}
    say(o){if(this.l.lanes.has(this))this.l.res.write('data: '+JSON.stringify({j:this.id,...o})+'\n\n')}
    writeHead(code,headers){this.say({h:[code,headers||{}]})}
    write(c){const s=typeof c==='string'?c:this.dec.write(c);if(s)this.say({d:s})}
    end(){this.say({e:1});this.off()}
    destroy(){this.say({x:1});this.off()}
    off(){if(this.l.lanes.delete(this))this.emit('close')}
  }
  // The answer to the question itself only says that the rest comes over the line.
  const over=(id,res,name)=>{const l=lines.get(String(name||''));if(!l)return null;res.writeHead(200,{'content-type':'application/json','x-tandem-line':'1'});res.end('{}');return new Lane(l,id)};
  class Reply extends Writable{
    constructor(j){super();this.j=j;this.headersSent=false}
    writeHead(code,headers={}){if(this.headersSent)return this;this.headersSent=true;this.statusCode=code;this.j.head=[code,headers];for(const c of this.j.pages)c.writeHead(code,headers);return this}
    setHeader(){}
    _write(chunk,enc,done){
      const j=this.j;if(!this.headersSent)this.writeHead(200);
      if((j.size+=chunk.length)<=MOST)j.parts.push(chunk);
      for(const c of j.pages)c.write(chunk);done();
    }
    _final(done){if(!this.headersSent)this.writeHead(200);finish(this.j);done()}
    _destroy(e,done){finish(this.j,true);done()} // A broken answer breaks off for the page too.
  }
  function finish(j,cut){
    if(j.done)return;j.done=true;clearTimeout(j.timer);
    for(const c of j.pages)cut?c.destroy():c.end();j.pages.clear();
    if(cut){all.delete(j.id);remember(j.id)}else setTimeout(()=>all.delete(j.id),keep).unref();
  }
  function join(j,res){
    if(j.head)res.writeHead(...j.head);for(const c of j.parts)res.write(c);
    if(j.done)return res.end();
    clearTimeout(j.timer);j.pages.add(res);
    res.once('close',()=>{j.pages.delete(res);if(!j.done&&!j.pages.size)j.timer=setTimeout(()=>j.reply.destroy(),grace)});
  }
  return {
    line(name,res){
      if(!ID.test(String(name))||lines.has(name))return false;const l={res,lanes:new Set()};lines.set(name,l);
      res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store','x-content-type-options':'nosniff'});res.write('data: {}\n\n');
      res.once('close',()=>{lines.delete(name);for(const x of [...l.lanes])x.off()});return true;
    },
    seen:id=>all.has(id)||ended.has(id),
    open(id,res,name){if(!ID.test(String(id))||all.has(id))return res;const j={id,parts:[],pages:new Set(),size:0,head:null,done:false};j.reply=new Reply(j);j.reply.on('error',()=>{});all.set(id,j);const lane=over(id,res,name);if(lane)res.reply=j.reply;join(j,lane||res);return j.reply},
    attach(id,res,name){const j=all.get(String(id));if(!j||j.size>MOST)return false;join(j,over(j.id,res,name)||res);return true},
    // The page that stops hangs up by itself. Cutting its line first would look like a broken connection there.
    stop(id){const j=all.get(String(id));if(!j)return;const pages=[...j.pages];j.pages.clear();j.reply.destroy();setTimeout(()=>{for(const c of pages)c.destroy()},500).unref()},
    busy:()=>[...all.values()].some(j=>!j.done)
  };
}
