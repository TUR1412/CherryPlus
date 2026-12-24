'use strict';
// Functional audit only: the real packaged middleware and provider adapter, no remote calls, synthetic records and a virtual clock.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {root,bundle,rules:candidate,sha,open}=require('./candidate.cjs');
const v=require(path.join(root,'verify-core-runtime.cjs'));
const {external,lib,cfg,API,ok,args,model,send,read,text,finish,reset,delays,env,events}=v;
const provider=require(path.join(root,'verify-core-provider.cjs'));
const code=provider.compile();const service=env.require_ModelService.n;
const checks=[];
function record(name,pass,actual){checks.push({name,pass,actual});console.log((pass?'PASS ':'REPRO ')+name+' '+JSON.stringify(actual))}
function wrapped(client,extra={}){return lib.wrap({cpInteractive:true,cherryProvider:'demo',primaryReplayRouteId:'main',cherrySelected:'compatible',fallbacks:[],retryPolicy:lib.read(),onRetryEvent:x=>events.push(x),...extra})(client)}
const reserve=()=>new API(400,'余额不足以预留本次请求，请充值',{}, {error:{code:'insufficient_user_quota'}});
async function checkPool(label,make,expect,{single=false,enableLater=false,notice=false,auto=true,stale=false,passive=false}={}){
 reset();const prev={...service},history=[];const rows=[provider.entry('A'),provider.entry('B',false),provider.entry('C',!single)];
 const f=provider.fixture(code,rows,external.exports);f.store['chat.retry.local_auto_pause_v2']=auto;f.store['chat.retry.local_balance_notice_only_v1']=notice?['demo']:[];
 let manualWrites=0,seq=0,failed=false,revisionChanged=false,injected;
 try{
  service.cherryHealth=f.h;service.getApiKeys=f.svc.getApiKeys.bind(f.svc);
  const primary=f.receipt(),params=args(),initial=f.h.revision('demo');
  const pool=lib.pool({provider:{id:'demo'},primaryCredentialReceipt:primary,signal:params.abortSignal},async row=>{
   const receipt=f.svc.resolveApiKey('demo',row.key).apiKeySelection;f.h.bind('demo',receipt);
   return {providerId:'demo',cpReceipt:receipt,cpRoute:'main',cpEndpoint:'compatible',model:model(async()=>{history.push('C');return ok})};
  });
  const primaryModel=model(async()=>{
   history.push('A');seq++;
   if(stale&&seq===1){await f.request('PATCH',{key:'fixture-replacement-A'},undefined,'A');manualWrites++}
   if(enableLater&&seq===2){await f.request('PATCH',{isEnabled:true},undefined,'C');manualWrites++;revisionChanged=initial!==f.h.revision('demo')}
   if(seq<=(enableLater?3:1)){injected=make();throw injected}
   return ok;
  });
  if(passive)cfg.set('chat.retry.local_continuous_v1',false);
  try{await wrapped(primaryModel,{apiKeyFallbacks:pool,cherryReceipt:primary}).doGenerate(params)}catch(e){if(e!==injected&&!String(e.message).includes('[Cherry:stop]'))throw e;failed=true}
  f.flush();const actual={autoWrites:f.state.writes-manualWrites,active:f.state.row.apiKeys.filter(e=>e.isEnabled).length,notices:f.store['chat.retry.local_balance_notices_v1'].length,flags:f.store['chat.retry.local_health_v2'].length,primary:seq,backup:history.filter(x=>x==='C').length,waits:[...delays],stopped:failed,...enableLater&&{revisionChanged}};
  assert.equal(history.includes('B'),false);assert.equal(actual.autoWrites>=0,true);assert(!JSON.stringify(events).includes('fixture-value-'));
  record(label,expect(actual),actual);
 }finally{Object.assign(service,prev);provider.resetClock();cfg.set('chat.retry.local_continuous_v1',true)}
}
async function retryTiming(label,err,expected){
 reset();let n=0;const w=wrapped(model(async()=>{if(!n++)throw err;return ok}),{cherryProvider:'demo-'+label});
 await w.doGenerate(args());assert.equal(n,2);const total=delays.reduce((a,b)=>a+b,0);
 record(label,total===expected,{expectedMs:expected,totalMs:total,delays:[...delays]});
}
async function boundaries(label,error,shouldRetry,stream=false,raw=false){
 reset();let n=0;let stopped=false;const fn=async()=>{if(++n===1){if(!stream)throw error;return send(raw?[{type:'raw',rawValue:{type:'response.failed',response:{status:'failed',error}}},{type:'finish',finishReason:{unified:'error'}}]:[{type:'error',error}])}return stream?send([text('done'),finish]):ok};
 const m=wrapped(model(fn),{cherryProvider:'bound-'+label});
 try{if(stream)await read(m.doStream(args()));else await m.doGenerate(args())}catch(e){if(e!==error&&!['CherryProviderStreamError','CherryNonRetryableStreamError'].includes(e.name))throw e;stopped=true}
 record(label,n===(shouldRetry?2:1)&&stopped===!shouldRetry,{attempts:n,waits:[...delays],stopped});
}
async function go(){
 cfg.set('chat.retry.local_independent_v2',false);cfg.set('chat.retry.local_429_mode_v2','safe');
 const valid=x=>x.autoWrites===1&&x.active===1&&x.primary===1&&x.backup===1;
 const keep=x=>x.autoWrites===0&&x.flags===0&&x.active===2&&x.backup===0;
 // Keep decimal evidence independent from all field-validation exclusions.
 for(const amount of ['0.50','0.01','0.0001','0.00001','0.010','01','0,50','零点五']){
  const f=lib.facts(new API(400,'密钥余额为'+amount+'元。'));
  assert(!f.fieldError);assert(!require('../modules/match.cjs').cherryBalanceFallback(f),amount);
  assert.notEqual(require('../modules/retry.cjs').cherryVerdictText({text:f.text,facts:f},400),'balance',amount);
 }
 for(const amount of ['0','0.00','零'])assert(require('../modules/match.cjs').cherryBalanceFallback(lib.facts(new API(400,'密钥余额为'+amount+'元，无法扣款。'))));
 console.log('PASS extra: positive fractions are not zero, independently of validation messages');
 await checkPool('positive-400-reservation',reserve,valid);
 await checkPool('positive-notice-only',reserve,x=>x.autoWrites===0&&x.notices===1&&x.active===2&&x.backup===1,{notice:true});
 await checkPool('positive-auto-off',reserve,x=>x.autoWrites===0&&x.flags===1&&x.active===2&&x.backup===1,{auto:false});
 await checkPool('last-key',reserve,x=>x.autoWrites===0&&x.active===1&&x.waits[0]>=60000,{single:true});
 await checkPool('stale-replacement',reserve,x=>x.autoWrites===0&&x.flags===0&&x.active===2,{stale:true});
 await checkPool('shared-project',()=>new API(400,'project credits depleted',{'x-billing-scope':'project'}),keep);
 await checkPool('later-enabled-key',reserve,x=>x.revisionChanged&&x.backup===1&&x.primary<=2,{single:true,enableLater:true});
 await checkPool('parameter-echo',()=>new API(400,'Invalid value for field message: "insufficient balance". Expected integer.',{}, {error:{code:'invalid_parameter'}}),keep);
 await checkPool('parameter-echo-cn',()=>new API(422,'字段 age 的值“余额不足”无效，请输入整数。',{}, {error:{code:'validation_error'}}),keep);
 await checkPool('local-error',()=>Object.assign(new Error('Local preview: insufficient balance'),{errorSource:'local'}),keep);
 await checkPool('passive-local-control',()=>Object.assign(new Error('Local preview: insufficient balance'),{errorSource:'local'}),keep,{passive:true});
 await checkPool('nonzero-balance-cn',()=>new API(400,'可用余额为0.50元，请检查请求格式，格式不正确。',{}, {error:{code:'invalid_format'}}),keep);
 await checkPool('real-refusal-short-cn',()=>new API(400,'密钥余额为0，无法扣款，请充值。'),valid);
 await retryTiming('429-header-wins',new API(429,'temporary rate limit',{'Retry-After':'17'},{retry_after:120}),17000);
 await retryTiming('429-body-only',new API(429,'temporary rate limit',{}, {retry_after:120}),2500);
 await retryTiming('429-body-embedded-header',new API(429,'temporary rate limit',{}, {error:{responseHeaders:{'Retry-After':'3600'},retry_after:120}}),2500);
 await retryTiming('429-header-plus-embedded',new API(429,'temporary rate limit',{'Retry-After':'17'},{error:{responseHeaders:{'Retry-After':'3600'}}}),17000);
 await retryTiming('429-responseBody-embedded-header',Object.assign(new API(429,'temporary rate limit'),{responseBody:JSON.stringify({error:{responseHeaders:{'Retry-After':'3600'}}})}),2500);
 await boundaries('409-native-header-stop',new API(409,'conflict',{'cherry-error-code':'REQUEST_OUTCOME_UNKNOWN'}),false);
 await boundaries('409-json-unknown',new API(409,'conflict',{}, {error:{code:'REQUEST_OUTCOME_UNKNOWN'}}),false,true);
 await boundaries('409-json-completed',new API(409,'conflict',{}, {error:{code:'REQUEST_ALREADY_COMPLETED'}}),false,true);
 await boundaries('409-ordinary-temporary',new API(409,'temporary conflict'),true);
 await boundaries('raw-explicit-stop',{message:'busy',should_retry:false},false,true,true);
 await boundaries('raw-unknown-outcome',{message:'unknown outcome',code:'REQUEST_OUTCOME_UNKNOWN'},false,true,true);
 await boundaries('user-cancel',Object.assign(Error('cancelled'),{name:'AbortError'}),false,true);
 await boundaries('explicit-no-retry',new API(503,'temporarily busy',{'X-Should-Retry':'false'}),false);
}
go().then(()=>{assert.equal(checks.length,26,'incomplete requests suite');console.log('SUMMARY checks='+checks.length+' repro='+checks.filter(x=>!x.pass).length);if(checks.some(x=>!x.pass))process.exitCode=1}).catch(e=>{console.error(e.stack?.slice(0,850));process.exitCode=2}).finally(()=>provider.resetClock());
