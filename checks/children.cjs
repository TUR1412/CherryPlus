'use strict';
// Isolated child request/queue tests; no real children, model or persisted session.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {root,bundle,rules:candidate,sha,open}=require('./candidate.cjs');
const rules=candidate,main=rules.sidecars.find(f=>f.name==='main.cjs');assert.equal(sha(fs.readFileSync(path.join(bundle,'main.cjs'))),main.sha256);
const core=require(path.join(bundle,'main.cjs')),ctx=open();
const part=rules.parts.find(p=>p.name.includes('agent-runtime-pi-durable/'));let src=ctx.text(part.name);assert.equal(sha(src),part.stock);for(const r of part.rules)src=src.split(r.from).join(r.to);assert.equal(sha(src),part.updated);
function slice(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a);return src.slice(i,j)}
function chan(){const queue=[];let end;const done=new Promise(r=>end=r);return {push:e=>queue.push(e),end:m=>end({queue,m}),done}}
const meter=new Function('createAssistantMessageEventStream',slice('function meteredModels(','// src/behavior/orchestration/step.ts')+';return meteredModels')(chan);
const prefs=()=>new Map([['chat.retry.enabled',true],['chat.retry.local_continuous_v1',true]]);
const claims=[];
function record(name,pass,actual){claims.push({name,pass,actual});console.log((pass?'PASS ':'REPRO ')+name+' '+JSON.stringify(actual))}
const timeout=setTimeout(()=>{console.error('INCOMPLETE');process.exit(3)},12000);
const tick=()=>new Promise(r=>setImmediate(r));
async function child(mode,msg,expected){
 const p=prefs(),ac=new AbortController();let calls=0,charges=0,waits=0;
 const tasks=core.createSubagents(()=>p,{sleep:async()=>{waits++;if(mode==='cancel-wait')ac.abort();if(mode==='optout-wait')p.set('chat.retry.local_continuous_v1',false)}});
 const behavior={cherryTasks:tasks,providerThread:async()=> 'synthetic',consumeRequest:async()=>{charges++;if(charges===2){await tick();if(mode==='cancel-charge')ac.abort();if(mode==='optout-charge')p.set('chat.retry.local_continuous_v1',false);if(mode==='close-charge')tasks.close();if(mode==='cap')return {ok:false,text:'cap'}}return {ok:true,child:true}}};
 const api=meter({streamSimple(){calls++;const bad=calls===1;const result=bad?{stopReason:'error',errorMessage:msg,content:[]}:{stopReason:'stop',content:[]};return {async *[Symbol.asyncIterator](){yield {type:'start'};if(mode==='partial-output')yield {type:'text_delta',delta:'delivered'};if(mode==='tool-start')yield {type:'toolcall_start'};yield bad?{type:'error',reason:'error',error:result}:{type:'done',message:result}},result:async()=>result}}},behavior);
 const res=await api.streamSimple({id:'mock',provider:'fixture'},[],{sessionId:'f',signal:ac.signal}).done;
 tasks.close();const stop=res.m.stopReason;record(mode,calls===expected&&((expected===1&&stop!=='stop')||(expected===2&&stop==='stop')),{calls,charges,waits,stop});
}
function queueFixture(running=false){
 const p=prefs(),tasks=core.createSubagents(()=>p),admitted=[],live=new Set(['held']);const facts={thread:'parent',history:[],lineage:{kind:'root'},keysSeen:new Set(),children:new Map([['old',{running}]])};
 const env={step:async(_,thread,decide)=>{const r=decide(facts),spawned=[];if(r.result.kind==='spawn'){assert(!live.size);const k=r.result.key;admitted.push(k);live.add(k);spawned.push({key:k,child:k})}if(r.result.kind==='continued'){assert(!live.size);admitted.push('old');live.add('old')}return {result:r.result,spawned}},currentGoal:()=>undefined,runningBackground:()=>[...live],fieldsOf:x=>x,stringField:(x,k)=>x[k],booleanField:(x,k)=>x[k],keys:{subagentSpawn:x=>x,subagentContinue:id=>'cont'+id,subagentMessage:id=>'msg'+id},messageInput:x=>x,taskText:x=>x,goalForCall:()=>({}),ensureReport:()=>({type:'report'}),turnStopping:()=>false,refuse:result=>({ops:[],effects:[],result}),TURN_STOPPED:'cancelled',startedText:x=>x,pendingSteer:()=>undefined,readSubagents:()=>[],resolveChild:()=>({child:'old',latest:{outcome:'completed'}}),isLive:()=>running,steer:(_facts,_key,child)=>({ops:[],effects:[{type:'message-child',child}],result:{kind:'queued',child}}),nextRun:()=>2};
 const s=[slice('const capText =','/** The parts of a run'),slice('function backgroundRefusal(','function decideSpawnAbandoned('),slice('function decideMessage(','/** The message intent recorded'),slice('function gatherInputs(','/** Publish presentation'),slice('async function modelFacts(','async function stop(context, call)')].join('\n');
 const api=new Function(...Object.keys(env),s+';return {spawn,messageSubagent}')(...Object.values(env));
 const host={cherryTasks:tasks,settings:{maxBackground:1},forThread:()=>({permissionMode:()=> 'default',models:{current:async()=>({parentModelKey:'m',defaultChildModelKey:'m'})}})};const context={host,ports:{clock:{now:Date.now},helpers:{}}};
 const call=(key,ctrl=new AbortController())=>({key,thread:'parent',signal:ctrl.signal,args:{description:'demo',prompt:'demo',background:true,id:'old',message:'continue'}});
 return {tasks,spawn:(id,ctrl)=>api.spawn(context,call(id,ctrl)),resume:()=>api.messageSubagent(context,call('resume')),admitted,live,release:()=>{live.clear();tasks.wake('parent')}};
}
async function checkQueue(delayNotification){
 const q=queueFixture();try{
 const ctrl=new AbortController(),first=q.spawn('first'),cancelled=q.spawn('cancel',ctrl);await tick();assert.equal(q.tasks.pending(),2);ctrl.abort();assert((await cancelled).isError);assert.equal(q.tasks.pending(),1);
 if(delayNotification)q.live.clear();const old=q.resume();await tick();if(!delayNotification)assert.equal(q.tasks.pending(),2);q.release();await tick();q.release();await tick();assert.equal(q.tasks.pending(),0);
 const results=await Promise.all([first,old]);assert(!results[0].isError&&results[1].status==='continued');
 record(delayNotification?'continuation-between-release-and-notify':'queued-spawn-then-continuation',q.admitted.join() === 'first,old',{order:q.admitted,queued:q.tasks.pending()});
 }finally{q.tasks.close()}
}
(async()=>{
 await checkQueue(false);await checkQueue(true);
 // No extra slot is required for a steer. It must not wait behind a blocked spawn.
 const active=queueFixture(true);
 try{
  const queued=active.spawn('waiting');await tick();assert.equal(active.tasks.pending(),1);
  const message=await active.resume();assert.equal(message.status,'queued');assert.equal(message.child,'old');
  assert.equal(active.tasks.pending(),1);assert.deepEqual(active.admitted,[]);
  active.release();assert.equal((await queued).isError,false);assert.deepEqual(active.admitted,['waiting']);assert.equal(active.tasks.pending(),0);
  console.log('PASS extra: live steering is immediate without reserving another slot');
 }finally{active.tasks.close()}
 for(const mode of ['cancel-wait','cancel-charge','close-charge','optout-wait','optout-charge','cap','partial-output','tool-start'])await child(mode,'temporary outage',1);
 for(const [mode,msg,expected]of [['transient','HTTP 503: temporary failure',2],['unknown-outcome','REQUEST_OUTCOME_UNKNOWN',1],['already-completed','REQUEST_ALREADY_COMPLETED',1],['in-progress','REQUEST_IN_PROGRESS',1],['policy','permission_denied',1],['budget','quota exceeded: child request cap',1],['user-abort','aborted by user',1]])await child(mode,msg,expected);
 assert.equal(claims.length,17,'incomplete children suite');console.log('SUMMARY checks='+claims.length+' repro='+claims.filter(x=>!x.pass).length);if(claims.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e.stack?.slice(0,850));process.exitCode=2}).finally(()=>clearTimeout(timeout));
