'use strict';
// The runtime depends on an explicit host contract. It contains no bundle names or minified bindings.
const {recoveryHelpers}=require('../modules/retry.cjs');
const {retryPublicText}=require('./public-error.cjs');

function cherryRetryText(error){
  const seen=new Set(),pieces=[];
  function read(value,depth=0){
    if(!value||depth>5||seen.size>32)return;
    if(typeof value==='string'){
      const s=value.slice(0,8192).trim();
      const body=s.replace(/^(?:.*?\bAPI error\s*\(\d{3}\)|HTTP \d{3})\s*:\s*/i,'');
      if(body.startsWith('{')||body.startsWith('[')){
        try{read(JSON.parse(body),depth+1)}catch{pieces.push('Unparsed provider response')}
        return;
      }
      if(s&&!pieces.includes(s))pieces.push(s);
      return;
    }
    if(typeof value!=='object'||seen.has(value))return;seen.add(value);
    for(const name of ['message','errorMessage','detail','reason','code','type'])if(typeof value[name]==='string')read(value[name],depth+1);
    if(value.type==='response.failed')read(value.response?.error,depth+1);
    for(const name of ['error','data','cause','lastError'])read(value[name],depth+1);
    if(typeof value.responseBody==='string'&&/^\s*\{/.test(value.responseBody))read(value.responseBody,depth+1);
  }
  read(error);
  return retryPublicText(pieces.join(' · '));
}

function cherryStopDecision(error,failure){
  const f=failure.facts;
  if(cherryLockedFailure(error))return 'stop';
  if(['AbortError','CanceledError','CancelledError'].includes(error?.name)||['ABORT_ERR','ERR_CANCELED'].includes(error?.code)||/\b(?:aborted|cancelled|canceled) by (?:user|client)\b|用户(?:取消|停止)/i.test(f.text))return 'abort';
  if(failure.policy)return 'policy';
  if(f.noRetry)return 'stop';
  if(f.fieldError)return 'terminal';
  if(f.localSource&&/balance|credit|billing|quota|余额|配额|额度/.test(f.text))return 'stop';
  if(f.accountState||f.denied)return 'terminal';
  if(cherryBillingStop(f)||/\b(?:billing_hard_limit(?:_reached)?|account_in_debt|session_turn_limit_exceeded|context_length_exceeded|invalid_api_key|unauthenticated|authentication_error|permission_denied|access_denied|quota_exceeded_for_account|invalid argument|context window exceeded)\b|上下文过长|账户欠费/.test(f.text))return 'terminal';
  if([401,407,451].includes(f.status)||f.nested401)return 'terminal';
  if(/\b(?:route not found|unknown endpoint|invalid (?:url|endpoint)|unsupported protocol|certificate verify failed|certificate has expired)\b/.test(f.localText))return 'path';
  if(/\b(?:billing_hard_limit(?:_reached)?|enforced_spend_limit_reached|payment_required|invalid_payment_method|account_in_debt|(?:account|project|organization|workspace)_(?:spend|budget|billing)_limit_(?:reached|exceeded))\b/.test(f.structured))return 'terminal';
  if(cherryBalanceFallback(f))return 'balance';
  if(cherryVerdictText(failure,f.status))return 'terminal';
  if(cherrySoftQuota(f))return 'transient';
  if(f.status===403||f.status===402||f.hardQuota&&/\b(?:account|monthly|organization|workspace|project)[_ -](?:spend|budget|quota|credit)/.test(f.text))return 'terminal';
  if(/\b(?:insufficient_user_quota|insufficient[_ -]credit|invalid_request_parameter|unsupported_parameter|request_too_large|token_limit_exceeded)\b/.test(f.text))return 'terminal';
  if(cherrySharedQuota(f))return 'shared-quota';
  // Unrecognized status codes, SDK flags and error types never opt out of recovery.
  return 'transient';
}

function cherryDecision(error,failure,codes=[],rows=[],provider){
  const f=failure.facts;
  const stop=cherryStopDecision(error,failure);
  const custom=cherryTextRule(rows,provider,f.status,f.text);
  if(custom==='stop')return 'stop';
  if(['stop','abort','path','policy','terminal'].includes(stop))return stop;
  if(f.untrustedCause||f.relay||/\b(?:missing api key|no enabled api key|invalid argument|invalid_argument|invalid prompt|invalid model configuration|authentication_error|unauthorized|context length exceeded|invalid_parameter|invalid_request_parameter|request_too_large|session_turn_limit_exceeded)\b|未设置密钥|请先配置|无权访问/.test(f.text))return 'terminal';
  if(stop==='balance')return 'balance';
  if(custom==='retry')return 'custom';
  return stop;
}

function cherryChildDelay(value,attempt,provider){
        if(!value||value.stopReason==='aborted'||value.errorSource==='local')return null;
        const failure=cherryBaseFailure(value),f=failure.facts;
        if(!f.text.trim()||/\[cherry:stop\]|\b(?:quota exceeded|budget exceeded|limit_reached|aborted|cancelled|canceled|forbidden|unauthorized|permission denied|access denied|no enabled model|toolcontinuationrouteerror|truncated|invalid_api_key|insufficient_user_quota)\b|用户停止|结果无法确认|操作已取消|权限不足|余额不足/.test(f.text))return null;
        const cfg=cp360Policy(cherryHost.getPreferences());
        if(!cfg.localLoop||!cherryShouldRetry(cherryDecision(value,failure,cfg.localCodes,cfg.localRules,provider)))return null;
        const now=Date.now(),timing=cooldownPolicy.observe(provider,null,value,f,cfg,now,cherryRetryTiming(value,f,now));
        const backoff=Math.min(60000,Math.ceil(1500*2**Math.min(6,attempt-1)*(0.9+Math.random()*0.2)));
        return Math.max(timing.floor,backoff,cherrySharedQuota(f)||cherrySoftQuota(f)?60000:0);
}

function cherryAttemptModel({model,retries,onError}){
  async function call(params,stream){
    let currentModel=model,options=params,history=[];
    for(;;){
      options.abortSignal?.throwIfAborted();
      try{return await (stream?currentModel.doStream(options):currentModel.doGenerate(options))}
      catch(error){
        if(options.abortSignal?.aborted)throw options.abortSignal.reason??error;
        const current={type:'error',error,model:currentModel,options};
        history.push(current);if(history.length>12)history.splice(1,history.length-12);
        const context={current,attempts:history.slice()};onError?.(context);
        let next;
        for(const retry of retries){next=await retry(context);if(next)break}
        if(!next)throw error;
        options={...options,...next.options};
        if(next.delay)await cherryAbortableDelay(next.delay,options.abortSignal);
        currentModel=next.model??currentModel;
      }
    }
  }
  return ai.wrapLanguageModel({model,middleware:{specificationVersion:'v3',
    wrapGenerate:({params})=>call(params,false),wrapStream:({params})=>call(params,true)}});
}
async function cherryAbortableDelay(ms,signal){
  let remaining=ms;
  while(remaining>0){signal?.throwIfAborted();const part=Math.min(remaining,2147483647);await cherryHost.delay(part,{abortSignal:signal});remaining-=part}
}

function cherryCooldownGate(provider,receipt,notify,cfg,slot){
  const health=require_ModelService.providerService.cherryHealth;
  if(!health?.defer||!health?.cooldown)return;
  return {
    validate(){if(receipt&&health.current(receipt)===false)throw cherryStale(slot)},
    observe(error){
      const current=getTerminalModelError(error),facts=cherryFacts(current);
      if(facts.explicit===401)cherryObserveAuth(health,receipt,error,false);
      if(facts.noRetry||facts.localSource||facts.fieldError||facts.denied||facts.untrustedCause||cherryLockedFailure(error))return;
      const shared=cherrySharedQuota(facts),now=Date.now();
      const timing=cooldownPolicy.observe(provider,receipt,current,facts,cfg,now,cherryRetryTiming(current,facts,now));
      const floor=shared&&cfg.localLoop?Math.max(30000,timing.floor):timing.floor;
      if(!Number.isSafeInteger(floor)||floor<=0)return;
      const scoped=!shared&&timing.keyOnly&&(cherryBalanceFallback(facts)||cfg.localIndependent&&cherryFastEligible(facts));
      health.defer(provider,receipt,now+floor,facts.status,scoped);
    },
    async wait(signal){
      for(;;){
        signal?.throwIfAborted();
        if(receipt&&health.current(receipt)===false)throw cherryStale(slot);
        const row=health.cooldown(provider,receipt);if(!row)return;
        const left=Math.ceil(row.until-Date.now());if(left<=0)return;
        const interval=Math.min(left,2147483647);notify(left,row.status);
        await cherryAbortableDelay(interval,signal);
      }
    }
  };
}
function cherryRuntimeEvents(publish,signal){
  // One active interval per visible status, shared by retry and atomic preview.
  // A cleared preview may be followed by a new retry; final shutdown is permanent.
  let active=false,finished=false;
  function send(value){try{publish?.(value)?.catch?.(()=>{})}catch{}}
  function clear(){
    if(!active)return;
    active=false;signal?.removeEventListener('abort',settle);send({state:'settled'});
  }
  function settle(){if(finished)return;finished=true;clear()}
  function cpStatus(value){
    if(finished||!publish)return;
    if(value.state==='settled'){clear();return}
    if(signal?.aborted)return;
    if(!active)signal?.addEventListener('abort',settle,{once:true});
    active=true;send(value);
  }
  return {cpStatus,reportError(){},settle,
    observeStream(result){const reader=result.stream.getReader();return {...result,stream:new ReadableStream({
      async pull(c){try{const part=await reader.read();if(part.done){reader.releaseLock();settle();c.close()}else c.enqueue(part.value)}catch(error){reader.releaseLock();settle();c.error(error)}},
      async cancel(reason){settle();try{await reader.cancel(reason)}finally{reader.releaseLock()}}
    },{highWaterMark:0})}}
  };
}

// The generated sidecar closes stable helpers over these explicit services.
function createRuntime(host){
  for(const name of ['ai','getPreferences','getProviderService','getTerminalModelError','getPendingReplayRoute','ToolContinuationRouteError','isCloudGenerationConflict','isCloudQuotaExhausted','resolveApiKeyFallbacks','canRepairAutoToolChoice','chatBodyRetry','chatStreamOptionsRetry','chatAutoToolChoiceRetry','responsesDeveloperRoleRetry','outputTokenRetry','insufficientCreditRetry','reactiveMediaRetry','isNumberedInsufficientCredit','withActivation','fallbackAttribution','rememberFallback','readRetryPolicy','delay']){
    if(host[name]==null)throw Error('CherryPlus runtime host contract missing '+name);
  }
  return instantiate(host);
}

// Defined by the build from version-independent helpers, with native operations passed in as host functions.
function source(){
  const functions=Object.values(require('./recovery.cjs')).map(fn=>fn.toString()).join('\n');
  const helpers=recoveryHelpers().filter(f=>!['cherryResume','cherrySignal','cherryRulePreview','cherryPool401','cherryPiCategory','cherryWireHint','cherryCooldownGate','cherryDecision'].includes(f.name));
  const extra=[require('./cooldown.cjs').createAdaptiveCooldown,retryPublicText,cherryRetryText,cherryStopDecision,cherryDecision,cherryChildDelay,cherryAttemptModel,cherryAbortableDelay,cherryCooldownGate,cherryRuntimeEvents];
  return `function instantiate(cherryHost){
    const {ai,getTerminalModelError,getPendingReplayRoute,ToolContinuationRouteError,isCloudGenerationConflict,isCloudQuotaExhausted,resolveApiKeyFallbacks,canRepairAutoToolChoice,chatBodyRetry,chatStreamOptionsRetry,chatAutoToolChoiceRetry,responsesDeveloperRoleRetry,outputTokenRetry,insufficientCreditRetry,reactiveMediaRetry,isNumberedInsufficientCredit,withActivation,fallbackAttribution,rememberFallback}=cherryHost;
    const require_ModelService={get providerService(){return cherryHost.getProviderService()}};
    const require_Application={n:{get:()=>cherryHost.getPreferences()}};
    const require_ai_sdk_openai={delay:(ms,{abortSignal}={})=>cherryAbortableDelay(ms,abortSignal)};
    const isErrorAttempt=current=>current?.type==='error';
    const allowPreview=typeof cherryHost.previewEnabled==='function'?()=>cherryHost.previewEnabled()===true:()=>cherryHost.previewEnabled!==false;
    const readRetryPolicy=()=>({...cherryHost.readRetryPolicy(),...cp360Policy(cherryHost.getPreferences())});
    ${helpers.concat(extra).map(f=>f.toString()).join('\n')}
    ${functions}
    const cooldownPolicy=createAdaptiveCooldown();
    return {candidates:cp360Candidates,passive:cp360Passive,policy:cp360Policy,read:readRetryPolicy,decide:cherryDecision,reason:cherryRetryText,
      facts:cherryFacts,plan:cherryRetryPlan,watch:cherryWatchStep,generate:cherryWatchGenerate,
      childDelay:cherryChildDelay,
      wrap(options,native){
        if(options.cpInteractive===false)return native;
        const cfg={...options.retryPolicy,...cp360Policy(cherryHost.getPreferences())};
        const enabled=options.retryPolicy?.enabled===true&&cfg.localLoop===true;
        const pool=options.apiKeyFallbacks??(enabled?options.cherryPool?.():undefined),context=pool?.cherryContext;
        const receipt=options.cherryReceipt??context?.receipt;
        if(!enabled){
          if(!native||!receipt?.id||!options.retryPolicy?.enabled||cherryHost.getPreferences().get('chat.retry.enabled')!==true)return native;
          return base=>native(cp360Passive(base,receipt,true));
        }
        const e={...options,cpPreview:options.cpPreview??allowPreview(),retryPolicy:cfg,apiKeyFallbacks:pool,cherryReceipt:receipt,cherryProvider:options.cherryProvider??context?.providerId};
        const models=(e.fallbacks??[]).map(rememberFallback),alternates=e.apiKeyFallbacks??[],primary=e.primaryToolChoice;
        const canRepair=!!(primary&&canRepairAutoToolChoice(primary.endpointType,primary.model)),allowed=new WeakSet();
        const repairs=e.requestRepairRetries?[
          chatBodyRetry(e.requestRepairRetries),chatStreamOptionsRetry(e.requestRepairRetries),
          ...(canRepair||models.length?[chatAutoToolChoiceRetry(e.requestRepairRetries,{canRepairModel:m=>allowed.has(m),hasPersistedOutputs:e.hasPersistedOutputs})]:[]),
          ...(e.repairResponsesDeveloperRole?[responsesDeveloperRoleRetry]:[]),outputTokenRetry(e.requestRepairRetries),insufficientCreditRetry(e.requestRepairRetries),reactiveMediaRetry(Math.min(e.requestRepairRetries,2))
        ]:[];
        return base=>{const session={};return ai.wrapLanguageModel({model:base,middleware:{specificationVersion:'v3',
          wrapGenerate:async({params})=>{const events=cherryRuntimeEvents(e.onRetryEvent,params.abortSignal);try{const call=await cp360Turn({options:e,model:base,params,events,repairs,alternates,models,allowed,canRepair,session});return await call.model.doGenerate(call.params)}finally{events.settle()}},
          wrapStream:async({params})=>{const events=cherryRuntimeEvents(e.onRetryEvent,params.abortSignal);try{const call=await cp360Turn({options:e,model:base,params,events,repairs,alternates,models,allowed,canRepair,session});return events.observeStream(await call.model.doStream(call.params))}catch(error){events.settle();throw error}}
        }})}
      }
    };
  }`;
}
function instantiate(host){return new Function('cherryHost',source()+';return instantiate(cherryHost)')(host)}
module.exports={createRuntime,source,cherryRetryText};
