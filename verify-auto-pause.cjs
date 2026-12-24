'use strict';
// Offline A/B: exact installed 3.6.4 code or replayed candidate rules; no user data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {sha}=require('./modules/v2211-base.cjs'),{unpack}=require('./modules/archive.cjs');
const {env,API,cut,model,send,text,finish,args,read,reset,ctx,cfg,rules,external}=require('./verify-core-runtime.cjs');
const provider=require('./verify-core-provider.cjs');
const H='chat.retry.local_health_v2',AUTO='chat.retry.local_auto_pause_v2',ONLY='chat.retry.local_balance_notice_only_v1',NOTES='chat.retry.local_balance_notices_v1';
const services=provider.compile();
function load(old){
 const version=old?'3.6.4':'3.6.7';let get,core;
 if(old){
  const root=path.join(process.env.LOCALAPPDATA,'Programs','Cherry Studio','resources');
  const bytes=fs.readFileSync(path.join(root,'app.asar')),source=fs.readFileSync(path.join(root,'cherryplus',version,'main.cjs'));
  assert.equal(sha(bytes),'46c59c1312b4fdf9bfdf787de7385965070a5185172defe2a219e00aeba6cb75');
  assert.equal(sha(source),'ea3cab10780b1c6265b825137f87344ee089ea14cdf28d52c9795a90aa9c8d18');
  get=unpack(bytes).text;const mod={exports:{}};new Function('module','require','Date',source.toString())(mod,require,env.Date);core=mod.exports;
 }else{
  get=name=>{let s=ctx.text(name);const p=rules.parts.find(v=>v.name===name);assert(p);assert.equal(sha(s),p.stock);for(const r of p.rules){assert.equal(s.split(r.from).length,r.count+1);s=s.split(r.from).join(r.to)}assert.equal(sha(s),p.updated);return s};core=external.exports;
 }
 const main=get('out/main/main.js'),rt=get(ctx.find('out/main/streamManager-')),svc=get(ctx.find('out/main/ModelService-'));
 const serviceCode=services.serviceCode.replace(/function rowToRuntimeProvider\([\s\S]*?return Z;$/,()=>cut(svc,'function rowToRuntimeProvider(','var Q=t.t.withContext(`DataApi:ModelService`)')+'return Z;');
 assert(serviceCode.includes("'cherryplus','"+version+"','main.cjs'"));
 const r=(a,b)=>cut(rt,a,b);
 const pieces=[r('function recoverableModelTransportFailure(','function classifyAiSdkFailure('),r('var STREAM_OPTIONS_REJECTIONS=','function normalizeAgentLanguage('),r('var isObject=e=>typeof e==','var GEN_UI_ISSUES_HEADER='),r('function getTerminalModelError(e)','function readHttpStatus('),r('function isCloudGenerationConflict(e)','function normalizeProviderError('),r('function selectApiKey(','function withSelectedApiKey('),r('function resolveApiKeyFallbacks(','var AMBIENT_CHAT_BUILTIN_TOOL_NAMES='),r('function readReplayBinding(','function getReplayEndpoint('),r('var ToolContinuationRouteError=','var logger$83='),r('function chatBodyRetry(','function normalizeAgentLanguage('),r('function canRepairAutoToolChoice(','var MIN_RETRY_ATTEMPTS='),r('var MIN_RETRY_ATTEMPTS=','var WindowType=function(')].join(';\n');
 const gateway=cut(main,'function createCallerRetryWrap(','function createCaptureContext(');
 const expression=cut(main,'ee=e.contextOwner===',',te=ee?0:v.maxRetries').slice(3);
 const create=new Function('a','e','p','t','U',gateway+';const y={id:"demo"},b={id:"virtual"},S={},v={},s="compatible",c="main",n={},r=true,createAiUsagePlugin=()=>({}),createAiUsageCaptureContext=x=>x,P=()=>({});let q;return '+expression+';');
 return async function run(label,make,{auto=true,only=false,repeats=1,continuous=true}={}){
  reset();const f=provider.fixture({...services,serviceCode},undefined,core,version);const calls=[],events=[],outcomes=[];
  f.store[AUTO]=auto;f.store[ONLY]=only?['demo']:[];cfg.set('chat.retry.local_continuous_v1',continuous);
  try{
   let bridge;
   const host={...env,require_ModelService:{n:f.svc},require:name=>{if(name==='node:path')return require(name);assert.equal(name,path.join('isolated-resources','cherryplus',version,'main.cjs'));return core},
    buildAgentParams:async({request})=>{const credentialReceipt=bridge.select({actualProvider:{id:'demo'},apiKeyOverride:request.apiKeyOverride}).apiKeySelection;return {credentialReceipt,plugins:[],options:{},endpointType:'compatible',replayRouteId:'main',sdkConfig:{providerId:'demo',providerSettings:{id:credentialReceipt.id},modelId:'demo'}}},
    resolveLanguageModel$1:async(_,settings)=>model(async()=>{calls.push(settings.id);return send([text('ok'),finish])}),require_errorCategory:{s:()=>undefined}};
   bridge=new Function(...Object.keys(host),pieces+';return {select:selectApiKey,vr:buildApiKeyFallbackModels,gr:createRetryableWrap,hr:resolveModelRetryPolicy,mr:readRetryPolicy}')( ...Object.values(host));
   for(let i=0;i<repeats;i++){
    f.cache.clear();const selection=bridge.select({actualProvider:{id:'demo'}}).apiKeySelection;assert.equal(selection.id,'A');const params=args();
    const wrapper=create(bridge,{contextOwner:'caller',requestOptions:{maxRetries:3},repairRejectedRequest:true},selection,params.abortSignal,{current:{write:x=>events.push(x.data)}});
    let sent=0;const fault=Object.assign(make(),{url:'https://fixture.invalid/v1/chat/completions',requestBodyValues:{stream:true}});
    const client=wrapper(model(async()=>{calls.push(selection.id);if(sent++===0)return send([{type:'error',error:fault}]);return send([text('same'),finish])}));
    try{const output=await read(client.doStream(params));outcomes.push(output[0]?.delta??'other')}catch(err){if(err!==fault&&!String(err?.message).includes(fault.message))throw err;outcomes.push('stopped')}
   }
   f.flush();const rows=await f.get();const summary={version,label,calls,outcomes,enabled:rows.keys.filter(x=>x.isEnabled).map(x=>x.id),writes:f.state.writes,flags:f.store[H].map(x=>[x.k,x.reason,x.status,x.action]),notices:f.store[NOTES].map(x=>x.k)};
   assert.deepEqual(summary.enabled,f.state.row.apiKeys.filter(x=>x.isEnabled).map(x=>x.id));assert(!calls.includes('B'));assert(!JSON.stringify([summary,events]).includes('fixture-value-'));
   console.log(JSON.stringify(summary));return summary;
  }finally{provider.resetClock();cfg.set('chat.retry.local_continuous_v1',true)}
 };
}
const reserve=()=>new API(400,'余额不足以预留本次请求：需预留 ¥1.00。请调低 max_tokens 后重试，或先充值。',{}, {error:{code:'insufficient_user_quota',type:'new_api_error'}});
const keyBalance=()=>new API(403,'API key balance is insufficient',{}, {error:{type:'billing_error',code:'insufficient_quota',message:'API key balance is insufficient'}});
(async()=>{
 const modes=process.argv.includes('--installed-364')?[true,false]:[false];
 for(const old of modes){
  const run=load(old);
  const shot=await run('reservation-400',reserve);
  assert.deepEqual(shot.calls,old?['A']:['A','C']);assert.equal(shot.writes,old?0:1);assert.equal(shot.outcomes[0],old?'stopped':'ok');assert.deepEqual(shot.enabled,old?['A','C']:['C']);
  const known=await run('explicit-key-balance-403',keyBalance);assert.deepEqual(known.enabled,['C']);assert.equal(known.writes,1);assert.deepEqual(known.calls,['A','C']);
  const mark=await run('auto-off',keyBalance,{auto:false});assert.equal(mark.writes,0);assert.equal(mark.flags[0][0],'A');
  const only=await run('notice-only',keyBalance,{only:true});assert.equal(only.writes,0);assert.deepEqual(only.notices,['A']);
  const plain=await run('ordinary-401',()=>new API(401,'Unauthorized'));assert.equal(plain.writes,0);
  const invalid=await run('invalid-401-three-independent',()=>new API(401,'invalid_api_key'),{repeats:3});assert.equal(invalid.writes,1);assert.deepEqual(invalid.enabled,['C']);
  const banned=await run('account-inactive-401',()=>new API(401,'User account is not active',{}, {error:{code:'USER_INACTIVE'}}));assert.equal(banned.writes,1);assert.deepEqual(banned.enabled,['C']);
  const busy=await run('transient-503',()=>new API(503,'server busy'));assert.equal(busy.writes,0);assert.equal(busy.outcomes[0],'same');
  if(!old){
   const passive=await run('passive-notice-400',reserve,{continuous:false,only:true});
   assert.equal(passive.writes,0);assert.deepEqual(passive.notices,['A']);
   assert.equal(invalid.flags[0][3],'paused','native invalid key auto-pause must inform the UI');
   assert.equal(shot.flags[0][3],'paused');assert.equal(mark.flags[0][3],'mark');
  }
  console.log('PASS '+(old?'installed-3.6.4':'candidate-3.6.7')+' actual Agent wrapper, native saved-entry selection and fallback builder, synthetic auto-pause scenarios');
 }
})().catch(e=>{console.error(String(e.stack).slice(0,1100));process.exitCode=1});
