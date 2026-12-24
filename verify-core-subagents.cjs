'use strict';
// Replay the generated hooks against the signed-off stock code, without starting the app.
const assert=require('node:assert/strict'),path=require('node:path');
const {open,sha}=require('./modules/v2211-base.cjs');
const compiled=path.resolve(process.argv[2]||'local/candidate'),rules=require(path.join(compiled,'Rules.json'));
const stock=open(),pi='node_modules/@cherrystudio/agent-runtime-pi-durable/dist/index.mjs';
const core=rules.sidecars.find(x=>x.name==='main.cjs');assert.equal(sha(core.content),core.sha256);
assert(!core.content.includes('\x08'),'unescaped word boundary in generated code');
const external={exports:{}};new Function('module','require',core.content)(external,require);
function asset(name){const part=rules.parts.find(x=>x.name===name);assert(part?.capabilities.includes('subagent-recovery'),'missing subagent-recovery owner '+name);let s=stock.text(name);for(const edit of part.rules){assert.equal(s.split(edit.from).length,edit.count+1);s=s.split(edit.from).join(edit.to)}assert.equal(sha(s),part.updated);return s}
const src=asset(pi),host=asset('out/main/main.js');
const slice=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i);return src.slice(i,j)};
const prefs=new Map([['chat.retry.enabled',true],['chat.retry.local_continuous_v1',true]]);
const h=host.indexOf('cherryTasks:require('),tail=host.indexOf(',forThread:',h);assert(h>0&&tail>h);
const taskFactory=new Function('t','require','process','return ({'+host.slice(h,tail)+'}).cherryTasks');
const actual=taskFactory({n:{get:k=>{assert.equal(k,'PreferenceService');return prefs}}},k=>{if(k==='node:path')return require(k);assert.equal(k,path.join('isolated','cherryplus','3.6.7','main.cjs'));return external.exports},{resourcesPath:'isolated'});
const waitTick=()=>new Promise(r=>setImmediate(r));
const until=async check=>{for(let i=0;i<40;i++){if(check())return;await waitTick()}throw Error('synthetic event never observed')};
const controller=()=>new AbortController();
const call=(id,ctrl=controller(),thread='parent',extra={})=>({key:id,thread,signal:ctrl.signal,args:{description:'demo',prompt:'demo',background:true,...extra}});
function fixture(max=1){
 const live=new Map(),order=[],jobs=[],counts={decisions:0};let budget=false;
 const host={cherryTasks:actual,settings:{maxBackground:max},forThread:()=>({permissionMode:()=> 'default',models:{current:async()=>({parentModelKey:'a',defaultChildModelKey:'a'})}})};
 const context={host,ports:{clock:{now:Date.now},helpers:{}}};
 const facts={thread:'parent',history:[],lineage:{kind:'root'},keysSeen:new Set()};
 const step=async(ctx,thread,decide)=>{counts.decisions++;const decision=decide({...facts,thread});const spawned=[];for(const op of decision.ops)if(op.type==='spawn-child'){assert(live.size<max);live.set(op.key,true);order.push(op.key);spawned.push({key:op.key,child:op.key})}else jobs.push(op);return {result:decision.result,spawned}};
 const env={step,currentGoal:()=>budget?{phase:'active',armed:true}:undefined,budgetExceeded:()=>budget,goalCounts:()=>({}),BUDGET_REFUSAL:'no budget',runningBackground:()=>Array.from(live.keys()),fieldsOf:x=>x,stringField:(x,k)=>x[k],booleanField:(x,k)=>x[k],keys:{subagentSpawn:x=>x},messageInput:x=>x,taskText:x=>x,goalForCall:()=>({}),ensureReport:()=>({type:'report'}),turnStopping:()=>false,refuse:result=>({ops:[],effects:[],result}),TURN_STOPPED:'cancelled',startedText:x=>x,decideMessage:(f,input)=>({ops:[],result:live.size>=max?{kind:'refused',text:`${live.size} background subagents are already running; wait for one to finish before starting another.`}:{kind:'continued',child:'old'}})};
 const code=[slice('const capText =','/** The parts of a run'),slice('function backgroundRefusal(','function decideSpawnAbandoned('),slice('function gatherInputs(','/** Publish presentation'),slice('async function modelFacts(','async function stop(context, call)')].join('\n');
 const api=new Function(...Object.keys(env),code+';return {spawn,messageSubagent}')(...Object.values(env));
 return {run:c=>api.spawn(context,c),message:c=>api.messageSubagent(context,c),live,order,counts,jobs,exhaust:()=>{budget=true},release:key=>{live.delete(key);actual.wake('parent')}};
}
const metered=new Function('createAssistantMessageEventStream',slice('function meteredModels(','// src/behavior/orchestration/step.ts')+';return meteredModels')(()=>{
 const events=[];let done;const finished=new Promise(r=>done=r);return {push:v=>events.push(v),end:m=>done({events,m}),finished};
});
async function runModel(make,opts={}){
 const delays=[];let attempts=0,charged=0;
 const ops=external.exports.createSubagents(()=>prefs,{sleep:async(ms,signal)=>{delays.push(ms);assert(ms>0);assert(delays.length<60);opts.onWait?.();signal?.throwIfAborted()}});
 const behavior={cherryTasks:ops,providerThread:async()=> 'child',consumeRequest:async()=>({ok:++charged<= (opts.limit??200),child:opts.child!==false,text:'hard cap'})};
 const api=metered({streamSimple(){const result=make(++attempts);return {async *[Symbol.asyncIterator](){yield* result.events},result:async()=>result.message}}},behavior);
 const result=await api.streamSimple({id:'mock',provider:'demo'},[],{sessionId:'synthetic',signal:opts.ctrl?.signal??controller().signal}).finished;
 return {...result,attempts,charged,delays};
}
const fail=msg=>({events:[{type:'start'},{type:'error',reason:'error',error:{errorMessage:msg,stopReason:'error'}}],message:{stopReason:'error',errorMessage:msg}});
const ok={events:[{type:'start'},{type:'text_delta',delta:'done'},{type:'done'}],message:{stopReason:'stop'}};
(async()=>{
 const q=fixture(),a=await q.run(call('A'));assert(!a.isError);
 const b=q.run(call('B')),dup=q.run(call('B')),c=q.run(call('C'));await waitTick();assert.deepEqual(q.order,['A']);assert.equal(q.jobs.length,1);assert(q.counts.decisions<=2);
 q.release('A');await until(()=>q.live.has('B'));assert.deepEqual(await b,await dup);q.release('B');assert.equal((await c).text,'C');assert.deepEqual(q.order,['A','B','C']);assert.equal(q.jobs.length,3);q.release('C');console.log('PASS real spawn hook, native cap, FIFO, same-call deduplication, one job per child');
 const r=fixture();await r.run(call('H'));const ac=controller(),bc=controller();const p=r.run(call('X',ac)),n=r.run(call('Y',bc)),last=r.run(call('Z'));await waitTick();bc.abort();ac.abort();assert((await n).isError&&(await p).isError);r.release('H');assert.equal((await last).text,'Z');assert.deepEqual(r.order,['H','Z']);console.log('PASS head and middle cancellation remove queued work without dispatch');
 const continuation=r.message(call('continue'));await waitTick();r.release('Z');assert.equal((await continuation).status,'continued');console.log('PASS message_subagent continuation waits for native capacity');
 const z=fixture();await z.run(call('start'));const blocked=z.run(call('blocked'));await waitTick();z.exhaust();z.release('start');assert.equal((await blocked).text,'no budget');assert.deepEqual(z.order,['start']);assert((await fixture(0).run(call('off'))).isError);console.log('PASS changing budget and zero-capacity guard remain terminal');
 const a1=await runModel(n=>n<=22?fail('temporary gateway error HTTP 503'):ok);assert.equal(a1.attempts,23);assert.equal(a1.charged,23);assert.deepEqual(a1.events,ok.events);assert(a1.delays.every(x=>x<=60000));console.log('PASS generated child stream hook: 22 early failures, native metering, single delivered response');
 const a2=await runModel(n=>{if(n<=2)throw Error('unknown transport fault');return ok});assert.equal(a2.attempts,3);assert.equal(a2.m.stopReason,'stop');console.log('PASS thrown pre-output faults use the same retry path');
 const a3=await runModel(()=>fail('gateway busy'),{limit:3});assert.equal(a3.attempts,3);assert.equal(a3.charged,4);assert.match(a3.m.errorMessage,/hard cap/);
 for(const msg of ['Upstream access forbidden, please contact administrator','quota exceeded: hard cap','[Cherry:stop] uncertain tool','permission_denied','aborted by user','HTTP 401: invalid_api_key','billing_hard_limit_reached','content_policy_violation','do not retry','REQUEST_OUTCOME_UNKNOWN','context_length_exceeded']){
  const value=await runModel(()=>fail(msg));assert.equal(value.attempts,1,msg);assert.equal(value.m.stopReason,'error');
 }
 console.log('PASS budget, explicit denial, safety, billing, user stop and unknown tool outcomes stop');
 const late=await runModel(()=>{const x=fail('transport reset');x.events.splice(1,0,{type:'toolcall_start'});return x});assert.equal(late.attempts,1);assert.equal(late.events[1].type,'toolcall_start');assert.equal(late.events.filter(e=>e.type==='error').length,1);assert.equal((await runModel(()=>fail('transient'),{child:false})).attempts,1);
 const ctrl=controller();const aborted=await runModel(()=>fail('busy'),{ctrl,onWait:()=>ctrl.abort()});assert.equal(aborted.attempts,1);assert.equal(aborted.m.stopReason,'aborted');
 prefs.set('chat.retry.local_continuous_v1',false);assert.equal((await runModel(()=>fail('temporary'))).attempts,1);prefs.set('chat.retry.local_continuous_v1',true);
 console.log('PASS no output/tool replay, no parent policy change, abortable wait and opt-out');
 const end=fixture();await end.run(call('held'));const pending=end.run(call('cancel-close'));await waitTick();actual.close();assert((await pending).isError);assert.equal(actual.pending(),0);console.log('PASS closing the backend releases outstanding waiters');
})().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>actual.close());
