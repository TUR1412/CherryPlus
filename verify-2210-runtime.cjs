'use strict';
// Offline test. Only execute defined, hash-pinned code slices with virtual models.
const assert=require('node:assert/strict');
const ctx=require('./modules/v2210-base.cjs').open();
for(const name of ['runtime','settings','provider'])require('./modules/v2210-'+name+'.cjs').apply(ctx);
const rt=ctx.get(ctx.find('out/main/streamManager-')),main=ctx.get('out/main/main.js');
function cut(text,a,b){const x=text.indexOf(a),y=text.indexOf(b,x+1);assert(x>=0&&y>x,`${a} ... ${b}`);return text.slice(x,y)}
const r=(a,b)=>cut(rt,a,b);
const aiCode=cut(ctx.text('node_modules/ai/dist/index.js'),'var wrapLanguageModel =','// src/middleware/wrap-embedding-model');
const wrapLanguageModel=new Function('asArray',aiCode+'\nreturn wrapLanguageModel;')(a=>[a].flat());
class API extends Error{constructor(status,msg='short outage',headers={},data){super(msg);Object.assign(this,{statusCode:status,isRetryable:status>=500||status===429,responseHeaders:headers,data})}static isInstance(e){return e instanceof API}}
class Retry extends Error{constructor(opts){super(opts.message);Object.assign(this,opts,{lastError:opts.errors.at(-1)})}static isInstance(e){return e instanceof Retry}}
const ai={APICallError:API,RetryError:Retry,wrapLanguageModel};
const cfg=new Map(Object.entries({...require('./modules/settings.cjs').defaults,'chat.retry.enabled':true,'chat.retry.local_continuous_v1':true,'chat.retry.max_attempts':3,'chat.retry.local_atomic_v34':false,'chat.retry.local_empty_v350':false,'chat.retry.local_fast_transient_v1':false,'chat.retry.local_429_mode_v2':'race','chat.retry.local_independent_v2':true,'chat.retry.backoff_enabled':true,'chat.retry.fallback_model_ids':[]}));
const delays=[],events=[],bad=[],good=[];let onDelay,now=1700000000000,rev=0,rows=[];
const valid=new WeakMap(),deadlines=new Map();
const health={bind(p,x){valid.set(x,()=>rows.includes(x.row))},current(x){return valid.get(x)?.()??true},ticket(p,k){let old=rows.find(x=>x.id===k);return ()=>k===null||!!old&&rows.includes(old)},step:x=>x,revision:()=>rev,
  cooldown(p){return deadlines.get(p)},defer(p,x,until,status){if(until>(deadlines.get(p)?.until??0))deadlines.set(p,{until,status})},
  note401(){},fail(x,v){bad.push(v)},success(x){good.push(x?.id)}};
function issue(row,kind='explicit'){let receipt={attribution:kind,id:row.id,row};health.bind('demo',receipt);return receipt}
const service={cherryHealth:health,getApiKeys(){return rows}};
const logger={debug(){},warn(){},info(){},error(){}};
const noFix=()=>()=>undefined;
const env={ai,require_ModelService:{n:service},require_Application:{n:{get:()=>cfg}},require_LoggerService:{t:{withContext:()=>logger}},DefaultPreferences:{default:{}},Date:class extends Date{static now(){return now}},
  require_ai_sdk_openai:{St:e=>String(e),N:async(ms,{abortSignal})=>{assert(ms>=0&&ms<=2147483647);delays.push(ms);if(delays.length>48)throw Error('unexpected persistent loop');now+=ms;onDelay?.();abortSignal?.throwIfAborted()}},
  chatBodyRetry:noFix,require_isPlainObject:{t:o=>o!=null&&Object.getPrototypeOf(o)===Object.prototype},reactiveMediaRetry:noFix,outputTokenRetry:noFix,insufficientCreditRetry:noFix,canRepairAutoToolChoice:()=>false,isNumberedInsufficientCredit:()=>false,responsesDeveloperRoleRetry:()=>{},logger$52:logger};
const diag=cut(rt,'function cp360DiagnosticOptions(', 'function cp360Policy(')+';\n';
const slice=diag+[r('var STREAM_OPTIONS_REJECTIONS=','function normalizeAgentLanguage('),r('var isObject=e=>typeof e==','\u002clogger$67=require_LoggerService'),r('function getTerminalModelError(e)','function readHttpStatus('),r('function isCloudGenerationConflict(e)','function normalizeProviderError('),r('function resolveApiKeyFallbacks(','function buildApiKeyFallbackModels('),r('function readReplayBinding(','function getReplayEndpoint('),r('var ToolContinuationRouteError=','var logger$77='),r('function cherryRetryCodes(','var WindowType=function(')].join(';\n');
const code=new Function(...Object.keys(env),slice+';return {wrap:createRetryableWrap,read:readRetryPolicy,resolve:resolveModelRetryPolicy,decide:cherryDecision,diagnostic:cp360DiagnosticOptions,pool:cp360Candidates,plan:cherryRetryPlan,watch:cherryWatchStep,generate:cherryWatchGenerate,reason:cherryRetryReason,facts:cherryFacts,route:getPendingReplayRoute};');
const lib=code(...Object.values(env));
const caller=new Function('a',cut(main,'function bCe(','function i1(')+';return bCe;')({or:lib.read,sr:lib.resolve,cr:a=>a});
const reset=()=>{delays.length=events.length=bad.length=good.length=0;onDelay=undefined;deadlines.clear();rows=[];rev++};
const text=t=>({type:'text-delta',delta:t,id:'draft'}),finish={type:'finish',finishReason:{unified:'stop'}},ok={finishReason:{unified:'stop'},content:[{type:'text',text:'done'}]};
const model=(fn,id='demo',stream=fn)=>({specificationVersion:'v3',provider:'example',modelId:id,doGenerate:fn,doStream:stream});
const send=(parts)=>({stream:new ReadableStream({start(c){for(const p of parts)c.enqueue(p);c.close()}})});
const args=()=>({prompt:[],abortSignal:new AbortController().signal});
const read=async promise=>{const stream=(await promise).stream,items=[];for await(const item of stream)items.push(item);return items};
const wrap=(client,extra={})=>lib.wrap({cpInteractive:true,cherryProvider:'demo',onRetryEvent:e=>events.push(e),fallbacks:[],primaryReplayRouteId:'main',retryPolicy:lib.read(),...extra})(client);
const failThen=(e,x=ok)=>{let n=0;const fn=async()=>{if(!n++)throw e;return x};fn.n=()=>n;return fn};
const tests=[];const test=(title,run)=>tests.push([title,run]);

test('one switch, legacy flags, caller/Agent budgets, no detection or external overrides',()=>{
  const p=lib.read();assert(p.localLoop&&p.localEmpty&&p.localAtomic&&p.localFast&&!p.localIndependent&&p.local429Mode==='safe');
  for(const enabled of [true,false])for(const count of [0,3])for(const agent of [true,false]){
    cfg.set('chat.retry.enabled',enabled);const res=caller({requestOptions:{maxRetries:count},repairRejectedRequest:agent},null,agent,()=>({cpInteractive:true}));
    assert.equal(!!res?.cpInteractive,enabled&&count>0&&agent);
  }
  cfg.set('chat.retry.enabled',true);assert.equal(caller({requestOptions:{maxRetries:3},apiKeyOverride:'demo'},null,true,()=>({cpInteractive:true})).cpInteractive,undefined);
  assert.equal(lib.resolve(p,{owner:'chat',maxRetries:0}).retryPolicy.enabled,false);
  assert(main.includes('maxRetries:3,onModelTransportFailure:e.agentContext?.onModelTransportFailure'));
  assert(main.includes('if(r.aborted||cpHandled)return;'));assert(![...ctx.parts.keys()].some(n=>n.includes('ModelList-')));
});
test('unbounded transient recovery, bounded history, no raw error disclosure, dispatch timing',async()=>{
  let i=0;const result=await wrap(model(async()=>{if(++i<=25)throw new API(503,'SYNTHETIC-MARKER');return ok})).doGenerate(args());
  assert.deepEqual(result,ok);assert.equal(i,26);assert.equal(delays.length,25);assert(delays[0]>=800&&delays[0]<=1200);
  assert.equal(events.at(-1).state,'settled');const h=events.at(-2).cherry.history;assert.equal(h.length,6);assert.equal(h.at(-1).n,25);assert(h.every(x=>x.startedAt>=x.at+x.wait));assert(!JSON.stringify(events).includes('SYNTHETIC-MARKER'));
});
test('rate, Retry-After, provider cooldown with a second turn and no model switch',async()=>{
  let switched=0;const fn=failThen(new API(429,'rate limit',{'retry-after':'125'}));
  await wrap(model(fn),{fallbacks:[async()=>{switched++}]}).doGenerate(args());assert(delays[0]>=125000);assert.equal(switched,0);
  deadlines.set('demo',{until:now+7133,status:429});await wrap(model(async()=>ok)).doGenerate(args());assert.equal(delays.at(-1),7133);
  const err=new API(503,'server busy',{'Retry-After':new Date(now+130000).toUTCString()});assert(lib.plan(err,1,true,false,lib.read()).delay>=129000);
});
test('refusal, explicit hard quota, invalid key, ambiguous tools and cloud conflicts stop before replay',async()=>{
  for(const e of [new API(403,'permission denied'),new API(401,'invalid_api_key'),new API(402,'insufficient credit'),new API(500,'账户已封禁'),new API(429,'billing_hard_limit'),new API(429,'exhausted',{'cherry-error-code':'QUOTA_EXHAUSTED'}),new API(403,'billing_hard_limit_reached',{}, {error:{type:'billing_error',code:'billing_hard_limit_reached'}}),new API(503,'网络安全策略屏蔽'),new API(503,'do not retry'),new API(503,'busy',{'X-Should-Retry':'false'}),new API(503,'busy',{}, {error:{should_retry:false}}),new API(409,'conflict',{'cherry-error-code':'REQUEST_OUTCOME_UNKNOWN'}),Object.assign(Error('aborted'),{name:'AbortError'}),new API(404,'route not found'),new API(400,'invalid argument'),new API(503,'content_filter'),new TypeError('invalid local state')]){
    const fn=failThen(e);await assert.rejects(wrap(model(fn),{fallbacks:[async()=>{throw Error('fallback should not run')}]}).doGenerate(args()),err=>err===e,e.message);assert.equal(fn.n(),1);
  }
  assert.equal(delays.length,0);
  const fn=failThen(Error('socket hang up'));await assert.rejects(wrap(model(fn)).doGenerate({...args(),tools:[{type:'provider',name:'remote'}]}));assert.equal(fn.n(),1);
});
test('cancel waiting or turn off while waiting does not schedule a second dispatch',async()=>{
  const c=new AbortController();onDelay=()=>c.abort();let fn=failThen(new API(502));await assert.rejects(wrap(model(fn)).doGenerate({...args(),abortSignal:c.signal}));assert.equal(fn.n(),1);
  fn=failThen(new API(502));onDelay=()=>cfg.set('chat.retry.local_continuous_v1',false);try{await assert.rejects(wrap(model(fn)).doGenerate(args()));assert.equal(fn.n(),1)}finally{cfg.set('chat.retry.local_continuous_v1',true)}
});
test('buffered stream interruption, empty result, discarded previews and no duplicate prefix',async()=>{
  let n=0;const fn=async()=>{n++;if(n===1)return {stream:new ReadableStream({start(c){c.enqueue(text('discard'));setTimeout(()=>c.close(),80)}})};if(n===2)return send([text('  '),finish]);return send([text('final'),finish])};
  assert.deepEqual(await read(wrap(model(fn)).doStream(args())),[text('final'),finish]);assert.equal(n,3);assert(events.some(e=>e.state==='preview'&&e.text==='discard'));assert(events.some(e=>e.cherry?.history.at(-1).why==='empty'));assert.equal(events.at(-1).state,'settled');
  let m=0;assert.deepEqual(await wrap(model(async()=>++m===1?{...ok,content:[]}:ok)).doGenerate(args()),ok);assert.equal(m,2);
});
test('remote execution, safety filtering, explicit stops, aborted partial tool output',async()=>{
  for(const part of [{type:'tool-result',toolCallId:'r',providerExecuted:true},{type:'tool-approval-request',approvalId:'x'},{type:'tool-call',toolName:'external',providerExecuted:true},{type:'raw',rawValue:{type:'response.mcp_call.in_progress'}},{type:'abort'}]){
    let n=0;await assert.rejects(read(wrap(model(async()=>++n===1?send([part]):send([text('bad'),finish]))).doStream(args())));assert.equal(n,1);
  }
  const refusal={type:'finish',finishReason:{unified:'content-filter'}};assert.deepEqual(await read(wrap(model(async()=>send([refusal]))).doStream(args())),[refusal]);
  let j=0;const local={type:'tool-input-start',id:'x',toolName:'demo'};
  const items=await read(wrap(model(async()=>++j===1?send([local]):send([text('answer'),finish]))).doStream({...args(),tools:[{name:'demo',type:'function'}]}));assert.equal(j,2);assert.equal(items[0].delta,'answer');
});
test('watchdog only aborts this attempt; parent cancellation stays terminal',async()=>{
  const p=args(),old=p.abortSignal;await assert.rejects(lib.watch(()=>new Promise(()=>{}),p,12),{name:'TimeoutError'});assert(!old.aborted&&p.abortSignal===old);
  await assert.rejects(lib.generate(()=>new Promise(()=>{}),p,10),{name:'TimeoutError'});assert(!old.aborted&&p.abortSignal===old);
  const c=new AbortController(),wait=lib.watch(()=>new Promise(()=>{}),{...p,abortSignal:c.signal},10000);c.abort();await assert.rejects(wait,{name:'AbortError'});
});
test('synthetic saved-entry changes during cooldown and asynchronous build, no stale dispatch',async()=>{
  rows=[{id:'red',isEnabled:true},{id:'blue',isEnabled:true}];const receipt=issue(rows[0]),p={provider:{id:'demo'},primaryCredentialReceipt:receipt};let red=0,blue=0;
  const pool=lib.pool(p,async row=>({cpReceipt:issue(row,'matched'),cpRoute:'main',providerId:'demo',model:model(async()=>{blue++;return ok})}));
  onDelay=()=>{rows=rows.slice(1);rev++;onDelay=null};
  await wrap(model(async()=>{red++;throw new API(502)}),{apiKeyFallbacks:pool,cherryReceipt:receipt}).doGenerate(args());assert.equal(red,1);assert.equal(blue,1);assert(events.some(x=>x.cherry?.history.at(-1).why==='key-changed'));
  rows=[{id:'a',isEnabled:true},{id:'b',isEnabled:true}];let entry=issue(rows[0]);const pool2=lib.pool({...p,primaryCredentialReceipt:entry},async row=>{rows.pop();rev++;return {cpReceipt:issue(row,'matched')}});assert.equal(await pool2[0](),null);
});
test('selected fallback models, credential rejection, or native finite retry when off',async()=>{
  let seen=0,active=0;const primary=model(async()=>{seen++;throw new API(500)});const alternate=async()=>({model:model(async()=>ok,'fallback'),providerId:'other',replayRouteId:'other'});
  await wrap(primary,{fallbacks:[alternate],onFallbackActivated:()=>active++}).doGenerate(args());assert.equal(seen,3);assert.equal(active,1);
  rows=[{id:'red',isEnabled:true}];const receipt=issue(rows[0]);const fail=failThen(new API(401,'invalid_api_key'));await assert.rejects(wrap(model(fail),{cherryReceipt:receipt,fallbacks:[alternate]}).doGenerate(args()));assert.equal(fail.n(),1);assert.deepEqual(bad,['invalid']);
  cfg.set('chat.retry.local_continuous_v1',false);let i=0;try{await assert.rejects(wrap(model(async()=>{i++;throw new API(503)})).doGenerate(args()));assert.equal(i,4)}finally{cfg.set('chat.retry.local_continuous_v1',true)}
});
test('native parameter repair still applies once; denial bypasses even native repairs',async()=>{
  const err=Object.assign(new API(400,'unsupported parameter: stream_options'),{url:'https://demo.invalid/chat/completions',requestBodyValues:{stream:true,stream_options:{include_usage:true}}});
  let n=0;const m=model(async p=>{if(!n++)throw err;assert.equal(p.providerOptions.openai.includeUsage,false);return ok});
  assert.deepEqual(await wrap(m,{requestRepairRetries:2}).doGenerate(args()),ok);assert.equal(n,2);
  err.responseHeaders={'X-Should-Retry':'false'};const fn=failThen(err);await assert.rejects(wrap(model(fn),{requestRepairRetries:2}).doGenerate(args()));assert.equal(fn.n(),1);
});
test('pinned continuation refuses wrong route, stays on the matched route with no repeated tool execution',async()=>{
  const task=route=>({...args(),prompt:[{role:'assistant',content:[{type:'tool-call',toolCallId:'job',providerOptions:{cherry:{replayRouteId:route,replayBinding:'opaque-state'}}}]},{role:'tool',content:[{type:'tool-result',toolCallId:'job'}]}]});
  let primary=0,other=0;const m=model(async()=>{if(++primary<=4)throw new API(502);return ok});
  const alt=async()=>({replayRouteId:'other',model:model(async()=>{other++;return ok},'alternate')});
  const runner=wrap(m,{fallbacks:[alt]});await assert.rejects(runner.doGenerate(task('lost')),{name:'ToolContinuationRouteError'});assert.equal(primary+other,0);
  await runner.doGenerate(task('main'));assert.equal(primary,5);assert.equal(other,0);await runner.doGenerate(task('other'));assert.equal(primary,5);assert.equal(other,1);
});
test('shared hold never dispatches another enabled entry; rate cooldown survives cancellation',async()=>{
  rows=[{id:'a',isEnabled:true},{id:'b',isEnabled:true}];const receipt=issue(rows[0]);let blue=0;
  const pool=lib.pool({provider:{id:'demo'},primaryCredentialReceipt:receipt},async row=>{blue++;return {cpReceipt:issue(row,'matched'),cpRoute:'main',model:model(async()=>ok)}});
  let n=0;const fn=async()=>{if(++n<=4)throw new API(429,'rate limit',{'retry-after':'65'});return ok};
  await wrap(model(fn),{apiKeyFallbacks:pool,cherryReceipt:receipt,fallbacks:[async()=>{blue++}]}).doGenerate(args());assert.equal(blue,0);assert.equal(n,5);assert(delays.every(x=>x>=65000));
  const c=new AbortController();const aborting=wrap(model(async()=>{throw new API(429,'rate limit',{'retry-after':'91'})}),{cherryReceipt:receipt});
  onDelay=()=>{c.abort();now-=delays.at(-1);onDelay=null};await assert.rejects(aborting.doGenerate({...args(),abortSignal:c.signal}));
  await wrap(model(async()=>ok),{cherryReceipt:receipt}).doGenerate(args());assert(delays.at(-1)>=91000);assert.equal(events.filter(x=>x.cherry).at(-1).cherry.history.at(-1).n,0);
});
test('passive saved-key observation does not enable a disabled retry policy or observe a check',async()=>{
  cfg.set('chat.retry.enabled',false);rows=[{id:'saved',isEnabled:true}];const receipt=issue(rows[0]);
  try{
    const fn=failThen(new API(401,'invalid_api_key'));
    await assert.rejects(wrap(model(fn),{cherryReceipt:receipt}).doGenerate(args()));assert.equal(fn.n(),1);assert.deepEqual(bad,['invalid']);
    await assert.rejects(wrap(model(failThen(new API(401,'invalid_api_key'))),{cherryReceipt:receipt,cpInteractive:false}).doGenerate(args()));assert.deepEqual(bad,['invalid']);
    await read(wrap(model(async()=>send([text('done'),finish])),{cherryReceipt:receipt}).doStream(args()));assert.deepEqual(good,['saved']);assert.equal(delays.length,0);
  }finally{cfg.set('chat.retry.enabled',true)}
});
test('HTTP-date across zones and all three formats, retry intervals never clipped',()=>{
  now=Date.UTC(2026,11,22,10,10,0);
  for(const str of ['Tue, 22 Dec 2026 10:12:00 GMT','Tuesday, 22-Dec-26 10:12:00 GMT','Tue Dec 22 10:12:00 2026']){
    const plan=lib.plan(new API(503,'unavailable',{'retry-after':str}),1,true,false,lib.read());assert.equal(plan.delay,120000,str);
  }
  assert.equal(lib.plan(new API(429,'limited',{'retry-after':'3000000'}),1,true,false,lib.read()).delay,null);
});
test('a temporarily unavailable first fallback does not hide the next configured model',async()=>{
  const calls=[];const make=(name,works)=>model(async()=>{calls.push(name);if(!works)throw new API(503);return ok},name);
  const m=wrap(make('p',false),{fallbacks:['a','b'].map(name=>async()=>({model:make(name,name==='b'),providerId:name,replayRouteId:name}))});
  await m.doGenerate(args());assert.deepEqual(calls,['p','p','p','a','a','a','b']);
});
const checkStart=main.indexOf('async checkModel(e){const p=t.n.get(`PreferenceService`)'),checkEnd=main.indexOf('async start(e){',checkStart);
assert(checkStart>=0&&checkEnd>checkStart,'diagnostic retry call site');
const checkDoctor=new Function('t','return ({'+main.slice(checkStart,checkEnd)+'})');
function checkMode(enabled,continuous,minutes){const p=new Map([['chat.retry.enabled',enabled],['chat.retry.local_continuous_v1',continuous],['chat.retry.local_idle_minutes_v350',minutes]]),calls=[];const instance=checkDoctor({n:{get(name){if(name==='PreferenceService')return {get:key=>p.get(key)};if(name==='AiService')return {checkModel:(...a)=>{calls.push(a);return Promise.resolve({latency:0})}};throw Error(name)}}});return instance.checkModel('synthetic-model').then(()=>calls[0])}
test('billing_error insufficient_quota is low-frequency recoverable without auto-pausing a single key',async()=>{
  const e=new API(403,'账户额度已用完，请稍后重试',{}, {error:{message:'insufficient balance',type:'billing_error',code:'insufficient_quota'}});
  const facts=lib.facts(e);assert.equal(facts.status,403);assert(facts.hardQuota);assert(require('./modules/match.cjs').cherrySoftQuota(facts));
  assert.equal(lib.decide(e,{facts,policy:false,permanent:true},[],[],'demo'),'transient');
  assert(lib.plan(e,1,true,false,lib.read()).delay>=60000,'billing/quota response uses a low-frequency wait');
  let n=0;const result=await wrap(model(async()=>{if(++n<=5)throw e;return ok})).doGenerate(args());
  assert.deepEqual(result,ok);assert.equal(n,6);assert.equal(bad.length,0);assert.equal(delays.length,5);assert(delays.every(ms=>ms>=60000));
});
test('key-scoped balance keeps multi-key issue and rotation behavior',async()=>{
  rows=[{id:'primary',isEnabled:true},{id:'backup',isEnabled:true}];const receipt=issue(rows[0]);let p=0,b=0;
  const pool=lib.pool({provider:{id:'demo'},primaryCredentialReceipt:receipt},async row=>({cpReceipt:issue(row,'matched'),cpRoute:'main',cpEndpoint:'compatible',providerId:'demo',model:model(async()=>{b++;return ok},'backup')}));
  const e=new API(403,'API key balance is insufficient',{}, {error:{message:'API key balance is insufficient',type:'billing_error',code:'insufficient_quota'}});
  const result=await wrap(model(async()=>{p++;throw e}),{apiKeyFallbacks:pool,cherryReceipt:receipt,cherrySelected:'compatible'}).doGenerate(args());
  assert.deepEqual(result,ok);assert.equal(p,1);assert.equal(b,1);assert.deepEqual(bad,['balance']);assert.equal(delays.length,0);
});
test('diagnostic retries only with both switches and respects a bounded timeout',async()=>{
  assert.deepEqual((await checkMode(true,true,5))[0],{uniqueModelId:'synthetic-model',timeout:600000,requestOptions:{maxRetries:3}});
  assert.deepEqual((await checkMode(true,true,1))[0],{uniqueModelId:'synthetic-model',timeout:120000,requestOptions:{maxRetries:3}});
  assert.deepEqual((await checkMode(true,true,10))[0],{uniqueModelId:'synthetic-model',timeout:1200000,requestOptions:{maxRetries:3}});
  for(const option of [[false,true,5],[true,false,5]])assert.deepEqual((await checkMode(...option))[0],{uniqueModelId:'synthetic-model',timeout:15000,requestOptions:{maxRetries:0}});
  assert.deepEqual((await checkMode(true,true,5))[1],{chatOnly:true});
});
test('doctor-diagnostic 503 is continuous while explicit refusal and true hard stops stop',async()=>{
  const req=await checkMode(true,true,5),policy=lib.resolve(lib.read(),{owner:'chat',maxRetries:req[0].requestOptions.maxRetries,hasApiKeyFallbacks:false}).retryPolicy;
  assert(policy.enabled&&policy.localLoop);let n=0;
  const result=await wrap(model(async()=>{if(++n<=8)throw new API(503,'Server Error: Please try again later');return ok}),{retryPolicy:policy}).doGenerate(args());
  assert.deepEqual(result,ok);assert.equal(n,9);assert.equal(delays.length,8);
  for(const error of [new API(503,'Server Error: Try again',{ 'x-should-retry':'false' }),new API(403,'permission denied'),new API(403,'temporary quota response',{ 'x-should-retry':'false' },{error:{type:'billing_error',code:'insufficient_quota'}}),new API(451,'safety refusal')]){let count=0;const failing=async()=>{count++;throw error};await assert.rejects(wrap(model(failing),{retryPolicy:policy}).doGenerate(args()));assert.equal(count,1)}
});
test('provider cooldown is observed for same-target recovery but does not delay a different-provider fallback',async()=>{
  const p=lib.resolve(lib.read(),{owner:'chat',maxRetries:3,hasApiKeyFallbacks:false}).retryPolicy;let n=0,backup=0;
  const other=async()=>({providerId:'other-provider',replayRouteId:'other-route',model:model(async()=>{backup++;return ok},'other-model')});
  const result=await wrap(model(async()=>{if(++n<=3)throw new API(503,'temporary',{ 'retry-after':'90' });return ok}),{retryPolicy:p,fallbacks:[other]}).doGenerate(args());
  assert.deepEqual(result,ok);assert.equal(n,3);assert.equal(backup,1);assert.equal(delays.length,3);assert(delays.every(ms=>ms>=90000));
});
(async()=>{let failures=0;for(const [name,run]of tests){reset();try{await run();console.log('PASS',name)}catch(e){failures++;console.error('FAIL',name,String(e.stack).slice(0,640))}}assert.equal(failures,0)})().catch(e=>{console.error(e.message);process.exitCode=1});
