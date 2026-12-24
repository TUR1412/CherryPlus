'use strict';
// Synthetic decoded frames through the stock chat adapters + stock/Plus model middleware.
// This stops at the model boundary, not an external service or a real chat.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root,sha}=require('./candidate.cjs');
const {ctx,lib,cfg,cut,model,send,ok,args,env,reset,segments,delays,finish,text}=require('../verify-core-runtime.cjs');
const streamFile=ctx.find('out/main/streamManager-'),stock=ctx.text(streamFile);
const native=new Function(...Object.keys(env),segments(stock)+';return createRetryableWrap')(...Object.values(env));
const compat=ctx.text('out/main/dist-fXLxsh4i.js'),chat=ctx.text('out/main/ai-sdk-openai-DiCGO4id.js');
assert.equal(sha(compat),'ea507cff51d26f5bd3759c3d71a915827cd315eab1edb39991598d5818a3c929');
assert.equal(sha(chat),'d7f70c6de3ee8384a311127f977afa431fbb12882fcb67436f77f9a35a0a3f15');
class Invalid extends Error{constructor({message}){super(message);this.name='AI_InvalidResponseDataError'}static isInstance(e){return e instanceof Invalid}}
env.ai.InvalidResponseDataError=Invalid;
const classify=new Function('ai','require_logFailure',cut(stock,'var MISSING_FINISH_REASON_MESSAGE=','function classifyAiSdkFailure(')+';return recoverableModelTransportFailure')(env.ai,{r:e=>e.name==='AbortError'});
const compatStream=new Function('l','t',cut(compat,'function getResponseMetadata(','var a=n.z.object(')+
 ';const r=[],i="fixture",e={},s=undefined;let '+cut(compat,'u=[],d=new Map,f,p,m=!0,h=i',')),request:{body:o},response:{headers:c}')+'))};');
const standardStream=new Function('s','StreamingToolCallTracker',cut(chat,'function getResponseMetadata$1(','var at=lazySchema(')+cut(chat,'function convertOpenAIChatUsage$1(','function serializeToolCallArguments$1(')+
 ';const e={},n=[],U=()=>"fixture";let '+cut(chat,'c,l={unified:`other`,raw:void 0}',')),request:{body:r},response:{headers:a}')+'))};');
function provider(kind,reason,content){
 const frame={choices:[{index:0,delta:{content},finish_reason:reason}]};
 const input=send([{success:true,value:frame,rawValue:frame}]).stream;
 return kind==='compatible'?compatStream.call({convertUsage:()=>({})},input,{_t:Invalid}):standardStream(input,class{flush(){}});
}
function baseline(){
 const file=path.join(root,'local/final366/Rules.json'),bytes=fs.readFileSync(file);assert.equal(sha(bytes),'0b8edd030d3dd669e0e2e82e9d52e1fcbb0ec0f6241064c2d2dd9cc85e4968b3');
 const r=JSON.parse(bytes),p=r.parts.find(x=>x.name===streamFile),external={exports:{}};let src=stock;
 for(const edit of p.rules)src=src.split(edit.from).join(edit.to);assert.equal(sha(src),p.updated);
 const mod=r.sidecars.find(m=>m.name==='main.cjs');assert.equal(sha(mod.content),mod.sha256);
 new Function('module','require','Date',mod.content)(external,require,env.Date);
 const e={...env,require:k=>{if(k==='node:path')return require(k);assert.equal(k,path.join('isolated-resources','cherryplus','3.6.6','main.cjs'));return external.exports}};
 return new Function(...Object.keys(e),segments(src)+';return createRetryableWrap')(...Object.values(e));
}
const variants=[['native',native,false],['off',lib.wrap,false]];
if(process.argv.includes('--compare-366'))variants.push(['v366',baseline(),true]);
variants.push(['candidate',lib.wrap,true]);
const missing='Response stream ended without a finish reason.';
const closed='net::ERR_CONNECTION_CLOSED';
const interrupted=()=>Object.assign(Error(closed),{type:'stream'});
const other={type:'finish',finishReason:{unified:'other',raw:undefined}};
const start={type:'text-start',id:'draft'},end={type:'text-end',id:'draft'};
function source(scenario){
 switch(scenario){
  case 'regular-stop':return provider('standard','stop','primary');
  case 'compatible-stop':return provider('compatible','stop','primary');
  case 'other-empty-raw':return provider('compatible','','primary');
  case 'other-no-raw':return provider('standard',null,'primary');
  case 'compatible-missing':return provider('compatible',null,'primary');
  case 'empty-other':return provider('standard',null,'');
  case 'no-finish-event':return send([start,text('incomplete'),end]);
  case 'open-text-other':return send([start,text('incomplete'),other]);
  case 'explicit-stream-error':return send([start,text('incomplete'),end,{type:'error',error:interrupted()},other]);
  case 'closed-connection':return {stream:new ReadableStream({pull(c){c.error(interrupted())}})};
  case 'mismatched-text-end':return send([start,text('incomplete'),{...end,id:'other'},other]);
  case 'missing-reason-object':return send([start,text('incomplete'),end,{type:'finish',finishReason:{}}]);
  case 'trailing-error':return send([start,text('incomplete'),end,other,{type:'error',error:interrupted()}]);
  case 'unfinished-reasoning':return send([{type:'reasoning-start',id:'r'},start,text('incomplete'),end,other]);
  case 'finish-error':return send([start,text('incomplete'),end,{type:'finish',finishReason:{unified:'error'}}]);
  case 'tool-uncertain':return send([{type:'tool-result',toolCallId:'synthetic',providerExecuted:true},other]);
  default:throw Error('unknown fixture');
 }
}
async function trial(scenario,variant){
 const [mode,create,enabled]=variant;reset();cfg.set('chat.retry.local_continuous_v1',enabled);
 let calls=0,thrown,parts=[];const statuses=[];
 const base=model(async()=>ok,'demo',async()=>{if(++calls===1)return source(scenario);if(calls===2)return send([start,text('recovery'),end,finish]);throw Object.assign(Error('limit'),{name:'AbortError'})});
 const wrap=create({cpInteractive:true,cherryProvider:'fixture',fallbacks:[],retryPolicy:lib.read(),onRetryEvent:x=>statuses.push(x)});
 try{const result=await wrap(base).doStream(args());for await(const part of result.stream)parts.push(part)}catch(e){thrown=e}
 const err=thrown??parts.find(x=>x.type==='error')?.error;
 const retry=statuses.find(e=>e.state==='retrying');const msg=retry?.reason??err?.message??'';
 const cause=msg.includes(missing)?'missing-finish':msg.includes(closed)?'connection-closed':msg.includes('[Cherry:stop]')?'locked':msg?'other-error':'none';
 const row={mode,calls,terminal:parts.find(x=>x.type==='finish')?.finishReason?.unified??null,text:parts.filter(x=>x.type==='text-delta').map(x=>x.delta).join(''),cause,transport:err&&classify(err)||null};
 if(thrown&&!(msg.includes(closed)||msg.includes(missing)||msg.includes('[Cherry:stop]')))throw thrown;
 if(enabled&&calls===2)assert(delays.length&&statuses.at(-1)?.state==='settled');return row;
}
(async()=>{
 let failures=0,count=0;
 for(const name of ['regular-stop','compatible-stop','other-empty-raw','other-no-raw','compatible-missing','empty-other','no-finish-event','open-text-other','explicit-stream-error','closed-connection','finish-error','tool-uncertain','mismatched-text-end','missing-reason-object','trailing-error','unfinished-reasoning']){
  const results=[];for(const variant of variants)results.push(await trial(name,variant));
  const a=results[0],b=results[1],z=results.at(-1);
  assert.deepEqual({...a,mode:'off'},b,'opt-out must follow native');
  if(name==='compatible-missing')assert.equal(a.cause,'missing-finish');
  if(name==='closed-connection')assert.equal(a.cause,'connection-closed');
  if(name==='compatible-missing'||name==='closed-connection')assert.equal(a.transport,'interrupted');
  if(variants.length===4&&['other-empty-raw','other-no-raw'].includes(name)){
   assert.equal(results[2].calls,2);assert.equal(results[2].cause,'missing-finish');
  }
  const preserve=['regular-stop','compatible-stop','other-empty-raw','other-no-raw'].includes(name);
  const pass=preserve?(a.text==='primary'&&a.terminal!==null&&z.calls===1&&z.text===a.text&&z.terminal===a.terminal&&z.cause==='none'):
    name==='tool-uncertain'?z.calls===1&&z.cause==='locked':z.calls===2&&z.text==='recovery'&&z.terminal==='stop';
  count++;if(!pass)failures++;console.log((pass?'PASS ':'REPRO ')+'chat-stream '+name+' '+JSON.stringify(results));
 }
 assert.equal(count,16);console.log('CHAT-CHECKS '+count+' differences='+failures);if(failures)process.exitCode=1;
})().catch(e=>{console.error(e.stack?.slice(0,880));process.exitCode=2});
