'use strict';
// Mix the real generated request wrapper with the real provider adapter, backed by synthetic rows.
module.exports=function register({test,API,assert,service,wrap,lib,model,ok,args,send,text,finish,read,events,delays,cfg}){
 const provider=require('./verify-core-provider.cjs');let code;
 const health='chat.retry.local_health_v2',notices='chat.retry.local_balance_notices_v1';
 const reserve='余额不足以预留本次请求：需预留 ¥1.00。预留按输入长度和输出上限估算，请调低 max_tokens（或 max_output_tokens）后重试，或先充值。';
 const body={error:{message:reserve,type:'new_api_error',code:'insufficient_user_quota'}};
 const asApi=()=>new API(400,'API error (400): '+JSON.stringify(body),{},body);
 async function trial(make,{auto=true,notice=false,stream=false,only=false,all=false,late=false,pinned=false,failDb=false}={}){
  const previous={...service},calls=[];code??=provider.compile();const f=provider.fixture(code,only?[provider.entry('A')]:undefined);
  try{
   f.store['chat.retry.local_auto_pause_v2']=auto;f.store['chat.retry.local_balance_notice_only_v1']=notice?['demo']:[];f.state.failDb=failDb;
   service.cherryHealth=f.h;service.getApiKeys=f.svc.getApiKeys.bind(f.svc);
   const receipt=f.receipt(),req=args();if(pinned)req.prompt=[{role:'assistant',content:[{type:'tool-call',toolCallId:'job',providerOptions:{cherry:{replayRouteId:'main',replayBinding:'opaque-state'}}}]},{role:'tool',content:[{type:'tool-result',toolCallId:'job'}]}];
   const done=()=>stream?send([text('ok'),finish]):ok;
   const pool=()=>lib.pool({provider:{id:'demo'},primaryCredentialReceipt:receipt,signal:req.abortSignal},async row=>{
    const cpReceipt=f.svc.resolveApiKey('demo',row.key).apiKeySelection;f.h.bind('demo',cpReceipt);
    return {cpReceipt,cpRoute:'main',cpEndpoint:'compatible',providerId:'demo',model:model(async p=>{calls.push(row.id);assert.equal(p.prompt,req.prompt);if(all&&calls.length===2)throw make();return done()},'saved')};
   });
   const runner=wrap(model(async p=>{calls.push('A');assert.equal(p.prompt,req.prompt);if(calls.length>1)return done();if(late)await f.request('PATCH',{key:'fixture-new-A'},undefined,'A');const err=make();if(stream)return send([{type:'error',error:err}]);throw err}),{cherryReceipt:receipt,cherryPool:pool,cherrySelected:'compatible'});
   let result,error;try{result=stream?await read(runner.doStream(req)):await runner.doGenerate(req)}catch(e){error=e}
   f.flush();return {f,calls,result,error,flags:f.store[health],notes:f.store[notices],enabled:f.state.row.apiKeys.filter(r=>r.isEnabled).map(r=>r.id)};
  }finally{Object.assign(service,previous);provider.resetClock()}
 }
 for(const [label,make,stream] of [
  ['HTTP 400 New API reservation',asApi,false],
  ['localized gateway wrapper',()=>Error('账户额度已用完，请充值或更换服务商 (cherry-gateway/example API error (400): '+JSON.stringify(body)+')'),false],
  ['unfamiliar 422 code + Chinese balance',()=>new API(422,'request rejected',{}, {error:{code:'vendor_9081',message:'可用余额不足，无法预扣本次请求费用，请充值'}}),true],
  ['nonstandard HTTP 460 + English reservation',()=>new API(460,'Not enough credits to reserve funds for this request. Please top up.'),false],
  ['statusless stream + nested provider message',()=>({type:'response.failed',response:{error:{code:'custom_b17',message:'Insufficient funds for this request. Please recharge.'}}}),true],
  ['structured code without prose',()=>new API(400,'request failed',{}, {error:{code:'insufficient_user_quota'}}),false],
  ['JSON responseBody only',()=>Object.assign(new API(400,'failed'),{responseBody:JSON.stringify(body)}),false],
  ['key-specific depleted credits',()=>new API(402,'API key credits depleted'),false]
 ])test('balance continuity: '+label,async()=>{
   const r=await trial(make,{stream});assert.ifError(r.error);assert.deepEqual(r.calls,['A','C']);assert.deepEqual(r.enabled,['C']);assert.equal(r.f.state.writes,1);
   assert.equal(r.flags.length,1);assert.equal(r.flags[0].k,'A');assert.equal(r.flags[0].reason,'balance');assert.equal(r.flags[0].action,'paused');assert.equal(r.notes.length,0);
   assert.deepEqual(r.result,stream?[text('ok'),finish]:ok);assert(!delays.length);assert.doesNotMatch(JSON.stringify([events,r.flags]),/fixture-value|cherry-gateway\/|keyNo|nextNo|\"total\":/);
 });
 test('notice-only provider records the real HTTP status and rotates without pausing',async()=>{const r=await trial(asApi,{notice:true});assert.ifError(r.error);assert.deepEqual(r.calls,['A','C']);assert.deepEqual(r.enabled,['A','C']);assert.equal(r.flags.length,0);assert.equal(r.notes[0].status,400);assert.equal(r.notes[0].k,'A')});
 test('auto-pause off marks only the failed saved entry and still switches',async()=>{const r=await trial(asApi,{auto:false});assert.ifError(r.error);assert.deepEqual(r.calls,['A','C']);assert.deepEqual(r.enabled,['A','C']);assert.equal(r.flags[0].action,'mark')});
 test('a transaction failure is visible and does not interrupt the request',async()=>{const r=await trial(asApi,{failDb:true});assert.ifError(r.error);assert.deepEqual(r.calls,['A','C']);assert.deepEqual(r.enabled,['A','C']);assert.equal(r.flags[0].action,'failed')});
 test('last active entry is retained, waits before a new attempt and can recover',async()=>{const r=await trial(asApi,{only:true});assert.ifError(r.error);assert.deepEqual(r.calls,['A','A']);assert.deepEqual(r.enabled,['A']);assert(delays[0]>=60000);assert.equal(r.f.state.writes,0)});
 test('full pool reservation failure cannot disable the final key or spin',async()=>{const r=await trial(asApi,{all:true});assert.ifError(r.error);assert.deepEqual(r.calls,['A','C','C']);assert.deepEqual(r.enabled,['C']);assert.equal(r.f.state.writes,1);assert(delays[0]>=60000)});
 test('late reply cannot mark or disable a replacement credential',async()=>{const r=await trial(asApi,{late:true});assert.deepEqual(r.enabled,['A','C']);assert.equal(r.flags.length,0);assert.equal(r.f.state.row.apiKeys[0].key,'fixture-new-A')});
 test('pinned tool continuation never hops credentials or invalidates its own route',async()=>{const r=await trial(asApi,{pinned:true});assert.ifError(r.error);assert.deepEqual(r.calls,['A','A']);assert.deepEqual(r.enabled,['A','C']);assert(delays[0]>=60000)});
 test('no destructive inference from ambiguous quota, request fields, denials, shared limits or quoted failures',async()=>{
  for(const err of [new API(429,'quota exceeded; try again in 1s'),new API(400,'max_tokens is too large'),new API(400,'insufficient token quota per minute'),new API(400,'not an insufficient balance error'),new API(400,'项目共享余额不足，请充值'),new API(429,'monthly budget exhausted; insufficient balance'),new API(403,'permission_denied: insufficient balance'),new API(400,'previous error: insufficient balance'),new API(400,'insufficient balance',{'x-billing-scope':'project'}),new API(400,reserve,{'x-should-retry':'false'},body),new API(400,'billing_hard_limit_reached',{},body),Object.assign(new API(400,'failed'),{requestBodyValues:body}),Object.assign(new API(503,'temporarily busy'),{cause:asApi()}),new API(500,'Upstream access forbidden, please contact administrator'),new API(400,'content_policy_violation',{},body)]){
   const r=await trial(()=>err);assert.deepEqual(r.enabled,['A','C'],err.message);assert.equal(r.flags.length,0,err.message);assert(!r.calls.includes('C'),err.message);
  }
 });
};
