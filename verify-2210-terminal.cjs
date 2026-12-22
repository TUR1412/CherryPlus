'use strict';
// Isolated tests of the emitted code, with in-memory IPC, launch records and sockets.
// No shell, user preferences, application profile or database are opened here.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const { open, sha } = require('./modules/v2210-base.cjs');
const terminal = require('./modules/v2210-terminal.cjs');
const asset = 'out/utility-process/terminal-host.js';
const main = 'out/main/main.js';
const tick = () => new Promise(resolve => setImmediate(resolve));
const parse = { parse: value => value };
function between(code, left, right) {
  const start = code.indexOf(left), end = code.indexOf(right, start);
  assert(start >= 0 && end > start);
  return code.slice(start, end);
}
function testTransport(code) {
  const source = between(code, 'ne=class{options;server=', ',re=class{event;drain');
  let active;
  const timer = (fn,ms) => { const t={fn,ms,unref(){}};active.push(t);return t };
  const Managed = Function('c','te','process','setTimeout','clearTimeout',
    '"use strict";const '+source+';return ne')({createServer:()=>Object.assign(new EventEmitter(),{close(){}})},parse,{platform:'win32'},timer,()=>{});
  function scope() {
    const sent=[], closed=[], faults=[], exits=[], timers=[];
    active=timers;
    const socket=Object.assign(new EventEmitter(),{closed:false,write(ch){sent.push(ch)},destroy(){this.closed=true}});
    const id=crypto.randomUUID();
    const item=new Managed({id,onClosed:v=>closed.push(v),onFault:e=>faults.push(e.message),onExit:v=>{exits.push(v);void item.close()}});
    item.startPromise=Promise.resolve();
    item.connect(socket);
    const event=(name,value=0,scopeId=id)=>socket.emit('data',Buffer.from(JSON.stringify({event:name,value,scopeId,signal:0})+'\n'));
    const start=()=>{event('ready');event('running')};
    return {item,socket,event,start,sent,closed,exits,faults,timers};
  }
  return {scope};
}
function verifyFrames(code) {
  const {scope}=testTransport(code);
  for(const helperFirst of [false,true]) {
    const x=scope();x.start();x.event('exit',31);
    assert.deepEqual(x.sent,['S'],'a Win32 graceful stop after root exit races the final frame');
    assert.deepEqual(x.exits,[31]);
    if(helperFirst)x.item.helperExit(0);else x.event('empty');
    assert.deepEqual(x.closed,[]);
    if(helperFirst)x.event('empty');else x.item.helperExit(0);
    assert.deepEqual(x.closed,['confirmed']);assert.deepEqual(x.faults,[]);
  }
  for(const status of [0,75,null]) {
    const x=scope();x.start();x.event('exit',0);x.socket.closed=true;x.socket.emit('close');x.item.helperExit(status);
    assert.deepEqual(x.closed,['unconfirmed'],'neither exit is enough without empty');
    assert(x.faults.includes('Terminal scope control disconnected'));
  }
  const child=scope();child.start();child.event('exit',13);
  child.timers.find(t=>t.ms===3000).fn();assert.deepEqual(child.sent,['S','K']);assert.deepEqual(child.closed,[]);
  child.timers.find(t=>t.ms===5000).fn();assert.deepEqual(child.closed,[]);
  child.event('empty');child.item.helperExit(0);assert.deepEqual(child.closed,['confirmed']);
  const cancelled=scope();cancelled.start();void cancelled.item.close();void cancelled.item.close();
  assert.deepEqual(cancelled.sent,['S','T']);cancelled.event('exit',9);cancelled.event('empty');cancelled.item.helperExit();
  assert.deepEqual(cancelled.closed,['confirmed']);
  const missing=scope();missing.event('no_child',2);missing.item.helperExit(71);
  assert.deepEqual(missing.sent,[]);assert.deepEqual(missing.closed,['confirmed']);assert.deepEqual(missing.exits,[]);
  const wrong=scope();wrong.start();wrong.event('exit');wrong.event('empty',0,crypto.randomUUID());wrong.item.helperExit(0);
  assert.deepEqual(wrong.closed,['unconfirmed']);
  const early=scope();early.start();early.event('empty');assert(early.faults.length);assert.deepEqual(early.closed,[]);
  const live=scope();live.start();live.socket.closed=true;live.socket.emit('close');assert(live.faults.length);assert.deepEqual(live.closed,[]);
}
function service(code, create, storage) {
  const logger={warn(){},error(){},info(){},debug(){}};
  const services={UtilityProcessManager:{createInstance:(_,opts)=>create(opts.createInitData())},AgentWorkspaceStorageService:storage};
  const app={get:name=>services[name],getPath:()=>''};
  const t={c:class {},l:class {fire(){}},n:app};
  const source=between(code,'var f$={terminal:', ';g$=m.r');
  const inputs={t,r:{t:{withContext:()=>logger}},u1:v=>v,S:crypto,ms:parse,Hle:parse,fs:parse,ps:parse,Ble:parse,gs:structuredClone};
  const Service=Function(...Object.keys(inputs),'"use strict";'+source+';return g$')(...Object.values(inputs));
  return new Service();
}
function fixture(code) {
  const usage=new Map(), uncertain=new Set(), hosts=[];
  const stats={starts:0,stops:0,seals:0,released:0};
  const storage={async acquireUsage(row){const id=crypto.randomUUID();usage.set(id,row);return id},
    releaseUsage(id){assert(usage.delete(id));uncertain.delete(id);stats.released++},
    markUsageUnconfirmed(id){assert(usage.has(id));uncertain.add(id)}};
  function create(init){
    const host=init.host, states=[], failure=Promise.withResolvers();
    const h={host,states,fail:()=>failure.resolve(),async openStream(_,identity,{signal}){
      const done=Promise.withResolvers();signal.addEventListener('abort',()=>done.resolve(),{once:true});
      return {completed:done.promise,output:(async function*(){await Promise.race([failure.promise,done.promise]);if(!signal.aborted)throw Error('lost observation')})()};
    },async request(method,input,options){
      if(method==='identity')return host;
      if(method==='advanceAdmission'){if(h.barrier)throw Error('admission down');return}
      if(method==='mutate'){
        if(input.command.kind==='bind')return {kind:'context'};
        assert.equal(input.command.kind,'start');stats.starts++;
        const state={id:input.command.id,host,kind:'pipe',revision:2,outputCursor:0,cleanup:'none',process:{kind:'running'}};
        states.push(state);if(h.loseAck)throw Error('acknowledgement lost');return {kind:'resource',resource:state};
      }
      if(method==='operation')return {kind:'unknown'};
      if(method==='seal'){
        stats.seals++;assert.deepEqual(input.host,host);assert(options.signal instanceof AbortSignal);
        if(h.seal)return h.seal(states,options.signal);
        return states.map(s=>({...s,cleanup:'confirmed',process:{kind:'exited',exitCode:93}}));
      }
      throw Error(method);
    },async stop(){stats.stops++},async dispose(){}};
    hosts.push(h);return h;
  }
  const engine=service(code,create,storage);
  async function attach(name){const lease=await engine.attachRuntime({conversationId:name,contextId:'agent',bindingId:'test'});
    return key=>engine.start({lease,turnId:'turn',replayKey:key,launch:{kind:'pipe',shell:'other',cwd:__dirname,file:'fixture',args:[],stdin:'',env:{}}});}
  return {usage,uncertain,hosts,stats,storage,engine,attach};
}
module.exports={service,fixture};
async function verifyAdmission(code){
  const f=fixture(code),start=await f.attach('admission');
  assert.equal((await start('running')).kind,'resource');
  f.hosts[0].barrier=true;
  await assert.rejects(f.engine.changeWorkspace('admission',()=>{}),/admission down/);
  const failures=[];
  for(let i=0;i<4;i++)failures.push((await start('blocked-'+i)).reason);
  assert.deepEqual(failures,Array(4).fill('admission_unavailable'));
  assert.equal(f.stats.starts,1);assert.equal(f.usage.size,1);assert.equal(f.uncertain.size,0);
  f.hosts[0].barrier=false;assert.equal((await start('resume')).kind,'resource');
  f.hosts[0].loseAck=true;assert.equal((await start('unknown')).reason,'outcome_unknown');
  assert.equal((await start('unknown')).reason,'outcome_unknown');assert.equal(f.stats.starts,3);
  assert.equal(f.usage.size,3);assert.equal(f.engine.list('admission').length,3);
  const g=fixture(code),lost=await g.attach('before');
  const acquire=g.storage.acquireUsage;
  g.storage.acquireUsage=async row=>{const token=await acquire(row);g.hosts[0].fail();await tick();return token};
  assert.equal((await lost('pre')).reason,'admission_unavailable');assert.equal(g.stats.starts,0);
  assert.equal(g.usage.size,0);assert.equal(g.engine.list('before').length,0);
}
async function verifyRecovery(code){
  const f=fixture(code),start=await f.attach('same');
  const first=await start('a');for(const key of ['b','c','d'])assert.equal((await start(key)).kind,'resource');
  assert.equal((await start('overflow')).reason,'capacity_exceeded');assert.equal(f.usage.size,4);
  f.hosts[0].fail();await tick();assert.equal(f.stats.seals,1);assert.equal(f.stats.stops,1);
  assert.equal(f.usage.size,0);assert.equal(f.uncertain.size,0);
  for(const item of f.engine.list('same')){assert.equal(item.cleanup,'confirmed');assert.equal(item.process.kind,'lost')}
  assert.deepEqual(await start('a'),first);assert.equal(f.stats.starts,4);
  const next=await start('e');assert.equal(next.kind,'resource');assert.notEqual(next.resource.host.generation,first.resource.host.generation);
  for(const kind of ['stale','foreign','absent','unconfirmed','offline','partial','timeout']){
    const g=fixture(code),go=await g.attach('guard');
    for(const key of ['a','b','c','d'])await go(key);
    const old=g.hosts[0];old.seal=(states,signal)=>{
      if(kind==='offline')throw Error('unreachable');
      if(kind==='timeout')return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
      const rows=kind==='partial'?states.slice(0,1):states;
      return rows.map(s=>({...s,id:kind==='absent'?crypto.randomUUID():s.id,host:{...s.host,
        generation:kind==='stale'?'stale':s.host.generation,conversationId:kind==='foreign'?'foreign':s.host.conversationId},
        cleanup:kind==='unconfirmed'?'unconfirmed':'confirmed'}));
    };
    old.fail();await tick();
    if(kind==='timeout'){assert.equal(g.stats.stops,0);await new Promise(r=>setTimeout(r,5650))}
    assert.equal(g.stats.stops,1);assert.equal(g.stats.seals,1);
    const count=kind==='partial'?3:4;assert.equal(g.usage.size,count);assert.equal(g.uncertain.size,count);
    assert.equal(g.engine.list('guard').filter(s=>s.cleanup==='unconfirmed').length,count);
    if(count===4)assert.equal((await go('full')).reason,'capacity_exceeded');
    else assert.equal((await go('only-free-slot')).kind,'resource');
  }
  const g=fixture(code);
  for(let i=0;i<4;i++){const go=await g.attach('global-'+i);for(let j=0;j<4;j++)assert.equal((await go('item-'+j)).kind,'resource')}
  const more=await g.attach('global-more');assert.equal((await more('overflow')).reason,'capacity_exceeded');
  assert.equal(g.usage.size,16);g.hosts[0].fail();await tick();assert.equal(g.usage.size,12);assert.equal((await more('after')).kind,'resource');
}
async function run(){
  const ctx=open();assert.equal(sha(ctx.text(asset)),'2be91a26f6a0c1b9a1640b58a73e73183e5a28c505fa9c22cc8e346e9b175191');
  terminal.apply(ctx);
  const failures=[];
  for(const [name,test,code] of [['frames',verifyFrames,ctx.get(asset)],['admission',verifyAdmission,ctx.get(main)],['recovery',verifyRecovery,ctx.get(main)]]){
    try{await test(code);console.log('PASS terminal '+name)}catch(e){failures.push(name);console.error(name,e.message,e.stack.split('\n').find(l=>l.includes(' at ')))}
  }
  assert.deepEqual(failures,[]);
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1});
