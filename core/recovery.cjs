'use strict';
// Stable request lifecycle, attached through the explicit runtime host contract.
function cp360Policy(prefs) {
  const active=prefs.get('chat.retry.enabled')===true && prefs.get('chat.retry.local_continuous_v1')===true;
  const saved429=prefs.get('chat.retry.local_429_mode_v2');
  return {localLoop:active,localFast:active&&prefs.get('chat.retry.local_fast_transient_v1')!==false,
    localAtomic:active,localEmpty:active,
    local429Mode:active&&saved429==='race'?'race':'safe',localIndependent:active&&prefs.get('chat.retry.local_independent_v2')===true,
    localCodes:cherryRetryCodes(prefs.get('chat.retry.local_codes_v1'))??[],localRules:prefs.get('chat.retry.local_text_rules_v3')??[],localIdle:prefs.get('chat.retry.local_idle_minutes_v350')};
}
// Keep the stock model factory. Only a receipt tied to a saved entry can
// acquire a ticket. Do not retain secrets in status records or preferences.
function cp360Candidates(args,build) {
  const service=require_ModelService.providerService, health=service.cherryHealth, p=args.provider.id, owner=args.primaryCredentialReceipt;
  const eligible=service.getApiKeys(p,{enabled:true});
  const wrap=key=>{
    const current=health?.ticket(p,key.id);
    return async()=>{
      if(current&&!current())return null;
      args.signal?.throwIfAborted();
      const fallback=await build(key);
      if(!fallback||current&&!current()||fallback.cpReceipt?.id!==key.id||!['matched','explicit'].includes(fallback.cpReceipt?.attribution))return null;
      return fallback;
    };
  };
  const entries=eligible.filter(x=>x.isEnabled),others=resolveApiKeyFallbacks(entries,owner),choices=others.map(wrap);
  Object.defineProperty(choices,'cherryContext',{value:{providerId:p,receipt:owner}});
  if(!health||owner.attribution!=='explicit'||!owner.id||entries.some(k=>!k.id)||new Set(entries.map(k=>k.id)).size!==entries.length)return choices;
  const first=entries.findIndex(k=>k.id===owner.id),valid=health.ticket(p,null);
  if(first<0)return choices;
  Object.defineProperties(choices,{
    cherryFirst:{value:first},cherryTotal:{value:entries.length},cherryIds:{value:[owner.id,...others.map(x=>x.id)]},
    cherryLive:{value:{owner,initial:health.revision(p),version:()=>health.revision(p),current:()=>health.current(owner),read(){
      if(!valid())throw cherryLocked('服务商已变化，请重新发送。');
      const list=service.getApiKeys(p,{enabled:true}).filter(x=>x.isEnabled===true);
      if(list.some(x=>!x.id)||new Set(list.map(x=>x.id)).size!==list.length)throw cherryLocked('密钥列表已变更，请核对后重试。');
      return list.map(x=>({id:x.id,build:wrap(x)}));
    }}}
  });
  return choices;
}
// When unlimited recovery is off the native controller stays in charge. Observe
// only the result of an actual saved-credential dispatch, never a model check.
function cp360Passive(client,receipt,enabled){
  const health=require_ModelService.providerService.cherryHealth;
  if(!enabled||!health||!receipt?.id||!['explicit','matched'].includes(receipt.attribution))return client;
  const call=async(params,stream)=>{
    params.abortSignal?.throwIfAborted();
    if(!health.current(receipt))throw cherryLocked('当前密钥已更改，请重新发送。');
    const ticket=health.step(receipt);
    const observe=error=>{
      if(params.abortSignal?.aborted||!health.current(ticket)||cherryLockedFailure(error))return;
      try{
        const failure=cherryFailure(error),facts=failure.facts;
        if(failure.policy||facts.untrustedCause||facts.relay||facts.quoted||failure.error?.errorSource==='local'||failure.error?.name==='AbortError')return;
        if(facts.explicit===401)cherryObserveAuth(health,ticket,error,false);
        const reason=cherryKeyVerdict(failure);
        if(reason)health.fail(ticket,reason,facts.status,{source:'request'});
      }catch{}
    };
    const model=cherryStepModel(client,ticket,false,undefined,{validate(){if(!health.current(ticket))throw cherryLocked('当前密钥已更改，请重新发送。')},wait:async()=>{},observe});
    return stream?model.doStream(params):model.doGenerate(params);
  };
  return ai.wrapLanguageModel({model:client,middleware:{specificationVersion:'v3',wrapGenerate:({params})=>call(params,false),wrapStream:({params})=>call(params,true)}});
}
function cp360RetryProgress(events,provider,model,signal) {
  const history=[];let firstAt,count=0,latest;
  const emit=()=>{
    if(signal?.aborted||!latest)return;
    events.cpStatus({...latest,cherry:{firstAt,history:history.slice()}});
  };
  function plan(info,delay,kind,gate=false){
    if(signal?.aborted)return;
    const at=Date.now(), http=info.facts.status||0, first=history.at(-1);
    firstAt??=at;
    const row={n:++count,at,wait:delay,kind,http,error:cherryBalanceFallback(info.facts)?'本次请求可用余额不足':cherryRetryText(info.error),
      why:cherryStale.slots?.has(info.error)?'key-changed':cherryToolBoundary.interrupted?.has(info.error)?'tool-input':cherryRetryReason(info.facts)};
    if(gate&&!first)row.n=--count;
    if(gate&&first&&!first.startedAt){row.n=--count;row.at=first.at;row.wait=Math.max(first.wait,at-first.at+delay);history.pop()}
    history.push(row);if(history.length>6)history.shift();
    const detail=row.error;
    const reason=(http?'HTTP '+http+(detail?': ':'')+detail:detail||'请求暂时中断');
    latest={state:'retrying',modelId:model.modelId,attempt:count+1,reason:reason.slice(0,1600)};emit();
  }
  const dispatch=()=>{const last=history.at(-1);if(!last||last.startedAt!=null)return;history[history.length-1]={...last,startedAt:Date.now()};emit()};
  return {plan,dispatch,elapsed:()=>firstAt?Math.max(0,Date.now()-firstAt):0};
}
// The original wrapper owns a separate repair set for each request. Only
// the optional, explicitly enabled Plus mode enters this attempt controller.
async function cp360Turn({options,model,params,events,repairs,alternates,models,allowed,canRepair,session}){
  const cfg=options.retryPolicy, provider=options.cherryProvider, health=require_ModelService.providerService.cherryHealth;
  const input=options.apiKeyFallbacks??[],live=cherryLiveKeys(input,options.cherryReceipt);
  const signal=params.abortSignal, status=cp360RetryProgress(events,provider,model,signal);
  const idle=60000*([1,3,5,10].includes(cfg.localIdle)?cfg.localIdle:5);
  const route=options.primaryReplayRouteId?getPendingReplayRoute(params.prompt,{targetRequiresPlainReasoning:options.primaryRequiresPlainReasoning??true}):undefined;
  const receipts=new WeakMap(), slots=new WeakMap();
  const remoteTools=params.tools?.some?.(t=>t?.type==='provider'||t?.providerExecuted===true);
  const bound=route||getPendingReplayRoute(params.prompt,{targetRequiresPlainReasoning:false});
  const current=receipt=>!receipt||health?.current(receipt)!==false;
  function step(receipt){
    if(!receipt)return;
    if(!receipts.has(receipt))receipts.set(receipt,health?.step(receipt)??receipt);
    return receipts.get(receipt);
  }
  const signalPlan=(failure,delay,kind,start,end,gate=false)=>status.plan(failure,delay,kind,gate);
  function activate(slot){
    const entry=slot.fallback,receipt=entry?entry.cpReceipt:options.cherryReceipt, pos=slot.pos;
    const client=entry?.model??model,actual=entry?.providerId??provider;
    const ticket=step(receipt);
    const gate=cherryCooldownGate(actual,ticket,(ms,http)=>signalPlan(cherryBaseFailure({statusCode:http}),ms,'cooldown',pos,pos,true),cfg,pos);
    const guarded=cherryStepModel(client,ticket,cfg.localAtomic!==false,options.onRetryEvent?events.cpStatus:undefined,gate,()=>{
      if(!readRetryPolicy().localLoop)throw cherryLocked('无限重试已关闭，已停止继续发送。');
      status.dispatch();
    },cfg.localEmpty!==false,idle,options.cpPreview!==false);
    const wrapped=withActivation(guarded,()=>{
      if(!current(receipt))throw cherryStale(pos);
      if(!slot.cross)session.last=slot;
      if(entry)options.onFallbackActivated?.(entry);else options.onPrimaryActivated?.();
    },entry?fallbackAttribution(entry):undefined);
    if(slot.cross?entry?.repairUnsupportedAutoToolChoice:canRepair)allowed.add(wrapped);
    slots.set(wrapped,{...slot,ticket,actual});return wrapped;
  }
  let first=session.last??{pos:0}, startParams=params;
  if(route&&route!==options.primaryReplayRouteId){
    let matched;
    for(const resolve of models){signal?.throwIfAborted();const alt=await resolve();if(alt?.replayRouteId===route){matched=alt;break}}
    if(!matched||!current(matched.cpReceipt))throw new ToolContinuationRouteError();
    first={pos:-1,cross:true,fallback:matched};startParams={...params,...matched.options};
  }else if(first.cross||route&&first.fallback?.cpRoute&&first.fallback.cpRoute!==route)first={pos:0};
  let streak=0,attempt=0,previous=-1,alternateIndex=0,modelAttempt=0;
  const repairUses=new Map(),balanceTried=new Set();
  async function alternative(resolve){
    try{return await resolve()}
    catch(error){
      if(signal?.aborted)throw signal.reason??error;
      const f=cherryFailure(error),d=cherryDecision(f.error,f,cfg.localCodes,cfg.localRules,provider);
      if(!cherryShouldRetry(d))throw error;
      const plan=cherryRetryPlan(f.error,Math.max(1,attempt),cfg.backoffEnabled,false,cfg);
      if(plan.delay==null)throw error;
      status.plan(f,plan.delay,plan.kind);
      await cherryAbortableDelay(plan.delay,signal);
      return null;
    }
  }
  async function retry(context){
    const {current:failed}=context;
    if(!isErrorAttempt(failed)||failed.options.abortSignal?.aborted||signal?.aborted)return;
    const failure=cherryFailure(failed.error),err=failure.error,facts=failure.facts;
    const slot=slots.get(failed.model);if(!slot)return;
    const waitingForProvider=facts.status===429||facts.nestedRate||cherrySharedQuota(facts);
    const throttleTiming=cooldownPolicy.read(slot.actual,slot.ticket,err)??cooldownPolicy.observe(slot.actual,slot.ticket,err,facts,cfg,Date.now(),cherryRetryTiming(err,facts,Date.now()));
    const stale=cherryStale.slots?.has(err)===true;
    let retryQuota=false,verdict,multiKey=false;
    if(!stale){
      if(cherryLockedFailure(failed.error)||isCloudGenerationConflict(err)||isCloudQuotaExhausted(err)||facts.noRetry||failure.policy)return;
      const decision=cherryDecision(err,failure,cfg.localCodes,cfg.localRules,provider);
      if(['stop','abort','path','policy'].includes(decision)||!readRetryPolicy().localLoop)return;
      verdict=cherryKeyVerdict(failure);const balanceKey=verdict==='balance';
      // A request can outlive changes to the enabled set, even if it started with one entry.
      if(!bound&&!slot.cross&&(balanceKey||waitingForProvider)){
        const updated=live?.refresh();
        multiKey=(updated?.order.length??input.cherryTotal??input.length+1)>1;
      }
      retryQuota=cherrySoftQuota(facts)||balanceKey;
      if(verdict&&!balanceKey&&slot.ticket)health?.fail(slot.ticket,verdict,facts.status,{source:'request'});
      const repairable=decision==='terminal'&&((facts.status===402&&isNumberedInsufficientCredit(err))||facts.status===400&&/\b(?:unsupported_parameter|invalid_request_parameter|token_limit_exceeded)\b/.test(facts.structured));
      if(verdict&&!balanceKey||facts.denied||facts.accountState||!repairable&&['stop','abort','path','policy','terminal'].includes(decision))return;
      // An interrupted response does not prove a provider-executed tool did not run.
      if(remoteTools&&(!facts.status||facts.status>=500||facts.status===408))return;
      if(balanceKey&&!multiKey&&slot.ticket&&decision==='balance')health?.fail(slot.ticket,'balance',facts.status,{source:'request',keepEnabled:true});
      // Parameter repair is finite and never consumes the transient retry budget.
      if(!balanceKey&&ai.APICallError.isInstance(err)&&typeof err.url==='string'&&facts.status!==401&&facts.status!==403&&(facts.status!==402||repairable)){
        for(const repair of repairs){
          const used=repairUses.get(repair)??0;
          if(used>=Math.min(3,options.requestRepairRetries??0))continue;
          const fixed=await repair(context);
          if(fixed){const floor=cherryRetryTiming(err,facts,Date.now()).floor;
            if(Number.isInteger(fixed.maxAttempts)&&used+1>=fixed.maxAttempts)continue;
            repairUses.set(repair,used+1);
            if(!Number.isSafeInteger(floor)||signal?.aborted)return;
            return floor?{...fixed,delay:Math.max(floor,fixed.delay||0),backoffFactor:1}:fixed;
          }
        }
      }
      // Unknown errors, local runtime errors and provider errors without a recognized
      // permanent-stop signal remain retryable. Classification is a stop allowlist,
      // not an allowlist of error shapes that may enter the recovery loop.
      if(decision!=='balance'&&!cherryShouldRetry(decision))return;
    }
    if(stale&&(bound||slot.cross||!live))return;
    const normalWait=stale?{delay:0,kind:'safe'}:cherryRetryPlan(err,++attempt,cfg.backoffEnabled,false,cfg,throttleTiming);
    let wait=normalWait;
    if(wait.delay==null&&Number.isSafeInteger(wait.until)&&wait.until>wait.now)wait={...wait,delay:wait.until-wait.now};
    if(wait.delay==null||signal?.aborted)return;
    if(!stale){modelAttempt++;streak=previous===slot.pos?streak+1:1}
    previous=slot.pos;
    const schedule=(next,newModel,change)=>{
      signalPlan(failure,wait.delay,wait.kind,slot.pos,next.pos);
      return {model:newModel,options:change??failed.options,maxAttempts:Infinity,delay:wait.delay,backoffFactor:1};
    };
    // A key-scoped balance failure follows the existing multi-key health and
    // rotation policy. A single key is never auto-paused for this response.
    if(cfg.localIndependent&&waitingForProvider&&normalWait.independent&&throttleTiming.keyOnly&&Number.isSafeInteger(throttleTiming.floor)&&throttleTiming.floor>0&&multiKey&&!bound&&!slot.cross&&!retryQuota){
      health?.defer?.(provider,slot.ticket,Date.now()+throttleTiming.floor,facts.status,true);
      const view=live?.refresh(),positions=view?.positions(slot.pos,false)??Array.from({length:input.length},(_,i)=>(slot.pos+i+1)%(input.length+1));
      for(const position of positions){
        if(position===slot.pos||signal?.aborted)continue;
        if(position===0&&current(options.cherryReceipt)){
          const blocked=Math.max(0,(health?.deadline?.(provider,options.cherryReceipt?.id)??0)-Date.now());
          if(blocked>=throttleTiming.floor)continue;
          wait={...normalWait,delay:Math.max(3000,normalWait.local??0,blocked),kind:blocked?'cooldown':'independent'};
          return schedule({pos:0},activate({pos:0}));
        }
        const resolve=view?view.resolvers.get(position):input[position-1];if(!resolve)continue;
        const alt=await alternative(resolve);if(!alt||!current(alt.cpReceipt)||alt.cpReceipt?.id!==(view?view.ids.get(position):input.cherryIds?.[position]))continue;
        if(options.primaryReplayRouteId&&options.primaryReplayRouteId!==alt.cpRoute||options.cherrySelected&&options.cherrySelected!==alt.cpEndpoint)continue;
        const blocked=Math.max(0,(health?.deadline?.(provider,alt.cpReceipt?.id)??0)-Date.now());
        if(blocked>=throttleTiming.floor)continue;
        wait={...normalWait,delay:Math.max(3000,normalWait.local??0,blocked),kind:blocked?'cooldown':'independent'};
        return schedule({pos:position,fallback:alt},activate({pos:position,fallback:alt}),alt.options);
      }
      wait={...normalWait,delay:Math.max(throttleTiming.floor,normalWait.delay??0)};
    }
    if(verdict==='balance'&&multiKey&&!bound&&!slot.cross){
      const commitBalance=()=>{if(slot.ticket&&current(slot.ticket))health?.fail(slot.ticket,'balance',facts.status,{source:'request'})};
      balanceTried.add(slot.pos);
      const view=live?.refresh(),next=view?.positions(slot.pos,false)??Array.from({length:input.length},(_,i)=>(slot.pos+i+1)%(input.length+1));
      for(const pos of next){
        if(signal?.aborted)return;
        if(pos===slot.pos||balanceTried.has(pos))continue;
        if(pos===0){if(current(options.cherryReceipt)){commitBalance();wait={...normalWait,delay:throttleTiming.floor,kind:'safe'};return schedule({pos},activate({pos}))}continue}
        const resolve=view?view.resolvers.get(pos):input[pos-1];if(!resolve)continue;
        const alt=await alternative(resolve);if(!alt||!current(alt.cpReceipt)||alt.cpReceipt?.id!==(view?view.ids.get(pos):input.cherryIds?.[pos]))continue;
        if(options.primaryReplayRouteId&&options.primaryReplayRouteId!==alt.cpRoute||options.cherrySelected&&options.cherrySelected!==alt.cpEndpoint)continue;
        if(signal?.aborted||!readRetryPolicy().localLoop)return;
        if(alt.providerId!=null&&alt.providerId!==provider)continue;
        commitBalance();
        const target={pos,fallback:alt};wait={...normalWait,delay:throttleTiming.floor,kind:'safe'};return schedule(target,activate(target),alt.options);
      }
      if(slot.ticket&&current(slot.ticket))health?.fail(slot.ticket,'balance',facts.status,{source:'request',keepEnabled:true});
      balanceTried.clear();wait=normalWait;
      if(!retryQuota||!current(slot.ticket))return;
    }
    // No key hopping for shared limits, non-balance billing responses,
    // provider holds or pinned tool calls.
    if(!bound&&!slot.cross&&!retryQuota&&(stale||streak>=3 && (modelAttempt<cfg.maxAttempts||alternateIndex>=models.length)&&!wait.rate&&!wait.shared&&!wait.sharedRate&&!facts.sharedBilling&&
      !facts.hardQuota&&(facts.transport||facts.status>=500||cherryBusy(facts)))){
      const view=live?.refresh(), next=view?.positions(slot.pos,stale)??Array.from({length:alternates.length},(_,i)=>(slot.pos+i+1)%(alternates.length+1));
      for(const pos of next){
        if(signal?.aborted)return;
        if(pos===slot.pos&&!stale)continue;
        if(pos===0){if(current(options.cherryReceipt))return schedule({pos},activate({pos}));continue}
        const resolve=view?view.resolvers.get(pos):alternates[pos-1];if(!resolve)continue;
        const alt=await alternative(resolve);
        if(!alt||!current(alt.cpReceipt)||alt.cpReceipt?.id!==(view?view.ids.get(pos):input.cherryIds?.[pos]))continue;
        if(options.primaryReplayRouteId&&options.primaryReplayRouteId!==alt.cpRoute||options.cherrySelected&&options.cherrySelected!==alt.cpEndpoint)continue;
        const target={pos,fallback:alt};return schedule(target,activate(target),alt.options);
      }
      if(stale)throw cherryLocked('当前密钥已变化，请重新选择后发送。');
    }
    if(!bound&&!retryQuota&&!wait.rate&&!wait.shared&&!wait.sharedRate&&!facts.sharedBilling&&modelAttempt>=cfg.maxAttempts){
      while(alternateIndex<models.length){
        signal?.throwIfAborted();const alt=await alternative(models[alternateIndex++]);if(!alt||!current(alt.cpReceipt))continue;
        const pinned=getPendingReplayRoute(params.prompt,{targetRequiresPlainReasoning:alt.requiresPlainReasoning??true});
        if(pinned&&pinned!==alt.replayRouteId)continue;
        const target={pos:-1,cross:true,fallback:alt};let wrapped=activate(target);
        const absent=Object.keys(alt.options??{}).filter(k=>alt.options[k]===undefined);
        if(absent.length){const origin=wrapped;wrapped=ai.wrapLanguageModel({model:origin,middleware:{specificationVersion:'v3',transformParams:async({params:p})=>({...p,...Object.fromEntries(absent.filter(k=>Object.is(p[k],params[k])).map(k=>[k,undefined]))})}});slots.set(wrapped,slots.get(origin));if(alt.repairUnsupportedAutoToolChoice)allowed.add(wrapped)}
        modelAttempt=0;streak=0;
        return schedule(target,wrapped,alt.options);
      }
    }
    return schedule(slot,failed.model);
  }
  return {model:cherryAttemptModel({model:activate(first),retries:[retry],cp360:true,onError:events.reportError}),params:startParams};
}

module.exports={cp360Policy,cp360Candidates,cp360Passive,cp360RetryProgress,cp360Turn};
