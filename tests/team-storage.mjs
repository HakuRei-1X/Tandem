// Disk saves are the only history available once a chat leaves the 40-chat browser cache.
import {cleanChat,createChatLog} from '../board/chat-log.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tandem-board-'));
let passed=0,failed=0;
function check(name,test){
  try{test();passed++;console.log('PASS '+name)}
  catch(e){failed++;console.log('FAIL '+name+' '+e.message.slice(0,250))}
}
const member={id:'model1',label:'Maker'},chat={id:'sample1',type:'group',mode:'team',members:[member],msgs:[{who:'you',text:'change it'}]};
const task={n:2,title:'Fix button',details:'Make the button bigger',files:['ui.js'],state:'held',round:1,after:[1],by:'model1',who:'Maker'};
const base={goal:'original',asked:['change label'],tasks:[{title:'Make button',who:'Maker',files:'ui.js',open:true}],check:'Needs work',open:true};
const pipe={stage:'stopped',at:100,goal:'make it bigger',skip:{plan:false,audit:false},round:1,fixes:'auto',base,
  past:[{...task,round:0,state:'fix'}],tasks:[{...task,n:1,state:'ok',after:[]},task],
  next:[{title:'Verify',details:'Check size',files:['ui.js'],after:[1],who:'model1'}]};
try{
  const log=createChatLog(dir);
  check('stopped tasks, their owners, earlier rounds, pending fixes and revision context round-trip',()=>{
    assert.ok(log.handle({action:'save',chat:{...chat,pipe}}).ok);
    assert.deepEqual(createChatLog(dir).list()[0].pipe,pipe);
  });
  check('preserve an explicit New goal choice only when checked',()=>{
    assert.equal(cleanChat({...chat,newGoal:true}).newGoal,true);
    assert.equal(cleanChat({...chat,newGoal:'false'}).newGoal,undefined);
  });
  check('old chats and incomplete saves stay readable',()=>{
    assert.equal(cleanChat(chat).pipe,undefined);
    assert.equal(cleanChat({...chat,pipe:{tasks:'bad'}}).pipe,undefined);
    assert.equal(cleanChat({...chat,members:null}),null);
  });
  check('do not copy live state, arbitrary fields or malformed tasks into the board',()=>{
    const p=cleanChat({...chat,pipe:{goal:'x',stage:'oops',ctls:[1],tasks:[null,3,{title:'ok',files:[false,'a'],after:[0,1,-2,'b'],state:'bad',secret:'omit'}]}}).pipe;
    assert.equal(p.stage,'stopped');
    assert.equal(p.ctls,undefined);
    assert.equal(p.tasks.length,1);
    assert.deepEqual(p.tasks[0].files,['a']);
    assert.deepEqual(p.tasks[0].after,[1]);
    assert.equal(p.tasks[0].secret,undefined);
    assert.equal(p.tasks[0].state,'todo');
  });
  check('revision history is bounded and never nests the previous board',()=>{
    const b=cleanChat({...chat,pipe:{...pipe,base:{...base,asked:Array(50).fill('a'.repeat(1000)),tasks:Array(100).fill(base.tasks[0]),base}}}).pipe.base;
    assert.equal(b.asked.length,6);assert.equal(b.asked[0].length,800);assert.equal(b.tasks.length,24);assert.equal(b.base,undefined);
  });
}finally{fs.rmSync(dir,{recursive:true,force:true})}
console.log(passed+' passed, '+failed+' failed');
process.exitCode=failed?1:0;
