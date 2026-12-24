'use strict';
// Offline regression of the exact packaged gateway. No network or user profile.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {root,bundle,rules:candidate,sha,open}=require('./candidate.cjs');
const rt=require(path.join(root,'verify-core-runtime.cjs'));
const {ctx,rules,cut,model,lib,read,send,ok,args,env,reset,API,finish,text}=rt;
function patched(prefix){const name=ctx.find(prefix),p=rules.parts.find(x=>x.name===name);let s=ctx.text(name);assert.equal(sha(s),p.stock);for(const r of p.rules){assert.equal(s.split(r.from).length,r.count+1);s=s.split(r.from).join(r.to)}assert.equal(sha(s),p.updated);return s}
const scratch=fs.mkdtempSync(path.join(__dirname,'schema-'));
const timeLimit=setTimeout(()=>{console.error('CHECK INCOMPLETE: time limit');process.exit(3)},18000);
const traces=[];
function record(name,pass,details){traces.push({name,pass,details});console.log((pass?'PASS ':'REPRO ')+name+' '+JSON.stringify(details))}
async function audit(){
 const service=patched('out/main/AgentSessionMessageService-'),host=patched('out/main/main.js');
 const schemaSrc=ctx.text(ctx.find('out/main/AgentSessionMessageService-'));
 for(const name of ctx.source.files.keys())if(name.startsWith('node_modules/zod/')&&name.endsWith('.cjs')){const out=path.join(scratch,name.slice('node_modules/'.length));assert(out.startsWith(scratch+path.sep));fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,ctx.source.read(name))}
 const M=require(path.join(scratch,'zod/index.cjs'));
 const parse=src=>new Function('M','return '+cut(src,'M.discriminatedUnion(`state`,[M.object({state:M.literal(`retrying`)',',st=M.object('))(M);
 const full=parse(service),stock=parse(schemaSrc);
 assert(full.safeParse({state:'preview',text:'test'}).success);assert(!stock.safeParse({state:'preview',text:'test'}).success);
 const gateway='const '+cut(host,'hue=new Set([`text-start`','var gue=')+';'+cut(host,'async function openObjectMessage(e,n){','var yue=')+';return openObjectMessage';
 async function run(mode,schema=full){
  reset();env.require_AgentSessionMessageService.bt=schema;
  const ab=new AbortController(),seen=[],aborts=[],delivered=[],published=[];
  let listener,started,resolveStarted,attempts=0;
  started=new Promise(resolve=>{resolveStarted=resolve});
  const stubs={t:{n:{get:name=>{assert.equal(name,'AiStreamManager');return {streamPrompt:opts=>{listener=opts.listener;resolveStarted()},abort:(_,reason)=>aborts.push(reason)}}}},P:{randomUUID:()=> 'fake'},N:{bt:schema},prepareGatewayMessage:async()=>({}),gatewayPromptOptions:()=>({}),objectGatewayError:(_,e)=>e,$6:{warn(){}},a:{Va:()=>undefined}};
  const open=new Function(...Object.keys(stubs),gateway)(...Object.values(stubs));
  const adapter=()=>({getMessageId:()=> 'synthetic',transformChunk:x=>[x],finalizeEvents:()=>[]});
  const response=open({signal:ab.signal,agentContext:{resolveUsage(){},onRetryEvent:x=>{seen.push(x.state)}}},adapter).then(async r=>{for await(const v of r.events)delivered.push(v);return 'ok'}).catch(e=>e.name+':'+e.message.slice(0,100));
  await started;
  if(mode==='gateway-abort'||mode==='gateway-paused'||mode==='gateway-error'){
   listener.onChunk({type:'data-retry',id:'retry',data:{state:'preview',text:'draft'}});
   if(mode==='gateway-abort')ab.abort();else if(mode==='gateway-error')listener.onError({error:Error('synthetic')});else listener.onPaused();
   listener.onChunk({type:'data-retry',data:{state:'preview',text:'late'}});listener.onDone();
  }else{
   const publish=e=>{published.push(e.state);listener.onChunk({type:'data-retry',id:'retry',data:e});if(mode==='cancel-preview'&&e.state==='preview')ab.abort()};
   const client=lib.wrap({cpInteractive:true,cherryProvider:'gateway-'+mode,onRetryEvent:publish,fallbacks:[],retryPolicy:lib.read()})(model(async()=>ok,'test',async()=>{
    attempts++;if(attempts>3)throw Object.assign(Error('bounded'),{name:'AbortError'});
    if(mode==='recovered'&&attempts===1)throw new API(503,'server busy');
    if(mode==='fast')return send([text('final'),finish]);
    const drop=mode==='interrupted'&&attempts===1;
    return {stream:new ReadableStream({start(c){c.enqueue(text(drop?'discard':'final'));this.timer=setTimeout(()=>{if(drop)c.enqueue({type:'error',error:new API(503,'server busy')});else c.enqueue(finish);c.close()},120)},cancel(){clearTimeout(this.timer)}})};
   }));
   try{const parts=await read(client.doStream({...args(),abortSignal:ab.signal}));for(const v of parts)listener.onChunk(v);listener.onDone()}catch(e){if(!ab.signal.aborted)throw e}
  }
  const outcome=await response;
  return {attempts,published,seen,aborts,outcome,content:delivered.filter(x=>x.type==='text-delta').map(x=>x.delta)};
 }
 for(const test of ['fast','slow','interrupted','recovered','cancel-preview','gateway-abort','gateway-paused','gateway-error','degraded']){
  const r=await run(test,test==='degraded'?stock:full);
  const aborted=test.startsWith('gateway-')||test==='cancel-preview';
  const previewExpected=!['fast','degraded'].includes(test);
  const double=r.seen.some((s,i)=>s==='settled'&&r.seen[i-1]===s);
  const expectedCalls=aborted?Number(test==='cancel-preview'):['interrupted','recovered'].includes(test)?2:1;
  const ok=r.attempts===expectedCalls&&!r.aborts.includes('object model adapter failed')&&r.seen.includes('preview')===previewExpected&&(!previewExpected||r.seen.at(-1)==='settled')&&(aborted?r.outcome!=='ok'&&!r.content.length:r.outcome==='ok'&&r.content.length===1&&r.content[0]==='final');
  record('gateway-'+test,ok,r);
  if(['interrupted','recovered'].includes(test))record('redundant-settled-'+test,!double&&r.seen.includes('retrying')&&r.seen.at(-1)==='settled',{seen:r.seen,finalCopies:r.content.length});
 }
}
audit().then(()=>{assert.equal(traces.length,11,'incomplete gateway suite');console.log('SUMMARY checks='+traces.length+' repro='+traces.filter(t=>!t.pass).length);if(traces.some(t=>!t.pass))process.exitCode=1}).catch(e=>{console.error(e.stack?.slice(0,700));process.exitCode=2}).finally(()=>{clearTimeout(timeLimit);fs.rmSync(scratch,{recursive:true,force:true})});
