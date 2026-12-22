'use strict';
// 2.2.10: attach to the native AI SDK wrapper, not the tool loop. Keep the
// current release's request repairs, attachment filters, accounting and model bindings.
function cp360DiagnosticOptions(prefs){
  const enabled=prefs.get('chat.retry.enabled')===true&&prefs.get('chat.retry.local_continuous_v1')===true;
  const idle=[1,3,5,10].includes(prefs.get('chat.retry.local_idle_minutes_v350'))?prefs.get('chat.retry.local_idle_minutes_v350'):5;
  return enabled?{maxRetries:3,timeout:idle*120000}:{maxRetries:0,timeout:15000};
}
function cp360Policy(prefs) {
  const active=prefs.get('chat.retry.enabled')===true && prefs.get('chat.retry.local_continuous_v1')===true;
  return {localLoop:active,localFast:active,localAtomic:active,localEmpty:active,local429Mode:'safe',localIndependent:false,
    localIdle:prefs.get('chat.retry.local_idle_minutes_v350'),localCodes:cherryRetryCodes(prefs.get('chat.retry.local_codes_v1'))??[],
    localRules:prefs.get('chat.retry.local_text_rules_v3')??[]};
}
// Keep the stock model factory. Only a receipt tied to a saved entry can
// acquire a ticket. Do not retain secrets in status records or preferences.
function cp360Candidates(args,build) {
  const service=require_ModelService.n, health=service.cherryHealth, p=args.provider.id, owner=args.primaryCredentialReceipt;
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
  const health=require_ModelService.n.cherryHealth;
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
        if(reason)health.fail(ticket,reason,facts.status);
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
  function plan(info,delay,kind,from,to,total,gate=false){
    if(signal?.aborted)return;
    const at=Date.now(), http=info.facts.status||0, first=history.at(-1);
    firstAt??=at;
    const row={n:++count,at,wait:delay,kind,http,keyNo:from,nextNo:to,total,
      why:cherryStale.slots?.has(info.error)?'key-changed':cherryToolBoundary.interrupted?.has(info.error)?'tool-input':cherryRetryReason(info.facts)};
    if(gate&&!first)row.n=--count;
    if(gate&&first&&!first.startedAt){row.n=--count;row.at=first.at;row.wait=Math.max(first.wait,at-first.at+delay);history.pop()}
    history.push(row);if(history.length>6)history.shift();
    latest={state:'retrying',modelId:model.modelId,attempt:count+1,reason:http?'HTTP '+http:'请求暂时中断'};emit();
  }
  const dispatch=()=>{const last=history.at(-1);if(!last||last.startedAt!=null)return;history[history.length-1]={...last,startedAt:Date.now()};emit()};
  return {plan,dispatch};
}
// The original wrapper owns a separate repair set for each request. Only
// the optional, explicitly enabled Plus mode enters this attempt controller.
async function cp360Turn({options,model,params,events,repairs,alternates,models,allowed,canRepair,session}){
  const cfg=options.retryPolicy, provider=options.cherryProvider, health=require_ModelService.n.cherryHealth;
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
  const ordinal=pos=>{
    const view=live?.view();if(view)return view.ordinals.get(pos)||0;
    return input.cherryTotal&&pos>=0&&pos<input.cherryTotal?(input.cherryFirst+pos)%input.cherryTotal+1:0;
  };
  const signalPlan=(failure,delay,kind,start,end,gate=false)=>{
    const x=ordinal(start),y=ordinal(end),known=x&&y;
    status.plan(failure,delay,kind,known?x:0,known?y:0,known?(live?.view()?.order.length??input.cherryTotal):0,gate);
  };
  function activate(slot){
    const entry=slot.fallback,receipt=entry?entry.cpReceipt:options.cherryReceipt, pos=slot.pos;
    const client=entry?.model??model,actual=entry?.providerId??provider;
    const ticket=step(receipt);
    const gate=cherryCooldownGate(actual,ticket,(ms,http)=>signalPlan(cherryBaseFailure({statusCode:http}),ms,'cooldown',pos,pos,true),cfg,pos);
    const guarded=cherryStepModel(client,ticket,true,options.onRetryEvent,gate,()=>{
      if(!readRetryPolicy().localLoop)throw cherryLocked('无限重试已关闭，已停止继续发送。');
      status.dispatch();
    },true,idle);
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
  async function retry(context){
    const {current:failed}=context;
    if(!isErrorAttempt(failed)||failed.options.abortSignal?.aborted||signal?.aborted)return;
    const failure=cherryFailure(failed.error),err=failure.error,facts=failure.facts;
    const slot=slots.get(failed.model);if(!slot)return;
    const stale=cherryStale.slots?.has(err)===true;
    let retryQuota=false,verdict;const multiKey=(input.cherryTotal??input.length+1)>1;
    if(!stale){
      if(cherryLockedFailure(failed.error)||isCloudGenerationConflict(err)||isCloudQuotaExhausted(err)||facts.noRetry||failure.policy||err?.errorSource==='local')return;
      const decision=cherryDecision(err,failure,cfg.localCodes,cfg.localRules,slot.actual);
      if(['stop','abort','path','policy'].includes(decision))return;
      verdict=cherryKeyVerdict(failure);const balanceKey=verdict==='balance';
      retryQuota=cherrySoftQuota(facts)||balanceKey;
      if(verdict&&slot.ticket&&(!balanceKey||multiKey))health?.fail(slot.ticket,verdict,facts.status);
      if(verdict&&!balanceKey||facts.denied||facts.accountState||facts.nested401||facts.untrustedCause||facts.relay||facts.hardQuota&&!retryQuota)return;
      // An interrupted response does not prove a provider-executed tool did not run.
      if(remoteTools&&(!facts.status||facts.status>=500||facts.status===408))return;
      if(!readRetryPolicy().localLoop)return;
      // Native 2.2.10 repairs remain ahead of transient recovery. Keep native
      // request budgets even when the transient counter is unbounded.
      if(facts.status!==401&&facts.status!==403&&(!facts.status||facts.status!==402||isNumberedInsufficientCredit(err))){
        for(const repair of repairs){
          const fixed=await repair(context);
          if(fixed){const floor=cherryRetryTiming(err,facts,Date.now()).floor;
            if(floor>2147483647||signal?.aborted)return;
            return floor?{...fixed,delay:Math.max(floor,fixed.delay||0),backoffFactor:1}:fixed;
          }
        }
      }
      if(!cherryShouldRetry(decision)||facts.status===401||facts.status===402&&!retryQuota||facts.status===403&&!retryQuota||facts.status===451)return;
      if(facts.status===409||[400,422].includes(facts.status)&&decision==='transient'){
        if(!cherryBusy(facts)&&!facts.nestedRate)return;
      }else if(facts.status>=400&&facts.status<500&&![404,408,425,429].includes(facts.status)&&!['capacity','model','custom'].includes(decision)&&!retryQuota)return;
      if(!facts.status&&err?.isRetryable===false&&!facts.transport&&!cherryBusy(facts))return;
      if(err instanceof TypeError&&!facts.transport&&!cherryBusy(facts)||err instanceof ReferenceError||err instanceof SyntaxError||err instanceof RangeError)return;
    }
    if(stale&&(bound||slot.cross||!live))return;
    const normalWait=stale?{delay:0,kind:'safe'}:cherryRetryPlan(err,++attempt,cfg.backoffEnabled,false,cfg);
    let wait=normalWait;
    if(wait.delay==null||signal?.aborted)return;
    if(!stale){modelAttempt++;streak=previous===slot.pos?streak+1:1}
    previous=slot.pos;
    const schedule=(next,newModel,change)=>{
      signalPlan(failure,wait.delay,wait.kind,slot.pos,next.pos);
      return {model:newModel,options:change??failed.options,maxAttempts:Infinity,delay:wait.delay,backoffFactor:1};
    };
    // A key-scoped balance failure follows the existing multi-key health and
    // rotation policy. A single key is never auto-paused for this response.
    if(verdict==='balance'&&multiKey&&!bound&&!slot.cross){
      const view=live?.refresh(),next=view?.positions(slot.pos,false)??Array.from({length:input.length},(_,i)=>(slot.pos+i+1)%(input.length+1));
      for(const pos of next){
        if(signal?.aborted)return;
        if(pos===slot.pos)continue;
        if(pos===0){if(current(options.cherryReceipt)){wait={...normalWait,delay:0,kind:'safe'};return schedule({pos},activate({pos}))}continue}
        const resolve=view?view.resolvers.get(pos):input[pos-1];if(!resolve)continue;
        const alt=await resolve();if(!alt||!current(alt.cpReceipt)||alt.cpReceipt?.id!==(view?view.ids.get(pos):input.cherryIds?.[pos]))continue;
        if(options.primaryReplayRouteId&&options.primaryReplayRouteId!==alt.cpRoute||options.cherrySelected&&options.cherrySelected!==alt.cpEndpoint)continue;
        const target={pos,fallback:alt};wait={...normalWait,delay:0,kind:'safe'};return schedule(target,activate(target),alt.options);
      }
      wait=normalWait;
      if(!retryQuota||!current(options.cherryReceipt))return;
    }
    // No key hopping for shared limits, non-balance billing responses,
    // provider holds or pinned tool calls.
    // pinned tool call. Only transient server faults rotate after 3 failures.
    if(!bound&&!slot.cross&&!retryQuota&&(stale||streak>=3 && (modelAttempt<cfg.maxAttempts||alternateIndex>=models.length)&&!wait.rate&&!wait.shared&&!wait.sharedRate&&!facts.sharedBilling&&
      !facts.hardQuota&&(facts.transport||facts.status>=500||cherryBusy(facts)))){
      const view=live?.refresh(), next=view?.positions(slot.pos,stale)??Array.from({length:alternates.length},(_,i)=>(slot.pos+i+1)%(alternates.length+1));
      for(const pos of next){
        if(signal?.aborted)return;
        if(pos===slot.pos&&!stale)continue;
        if(pos===0){if(current(options.cherryReceipt))return schedule({pos},activate({pos}));continue}
        const resolve=view?view.resolvers.get(pos):alternates[pos-1];if(!resolve)continue;
        const alt=await resolve();
        if(!alt||!current(alt.cpReceipt)||alt.cpReceipt?.id!==(view?view.ids.get(pos):input.cherryIds?.[pos]))continue;
        if(options.primaryReplayRouteId&&options.primaryReplayRouteId!==alt.cpRoute||options.cherrySelected&&options.cherrySelected!==alt.cpEndpoint)continue;
        const target={pos,fallback:alt};return schedule(target,activate(target),alt.options);
      }
      if(stale)throw cherryLocked('当前密钥已变化，请重新选择后发送。');
    }
    if(!bound&&!retryQuota&&!wait.rate&&!wait.shared&&!wait.sharedRate&&!facts.sharedBilling&&modelAttempt>=cfg.maxAttempts){
      while(alternateIndex<models.length){
        signal?.throwIfAborted();const alt=await models[alternateIndex++]();if(!alt||!current(alt.cpReceipt))continue;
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
  return {model:createRetryableModel({model:activate(first),retries:[retry],cp360:true,onError:events.reportError}),params:startParams};
}

function runtimeHelpers(){
  const list=[...require('./retry.cjs').recoveryHelpers(),cp360DiagnosticOptions,cp360Policy,cp360Candidates,cp360Passive,cp360RetryProgress,cp360Turn];
  if(list.some(x=>typeof x!=='function'))throw Error('Invalid runtime dependency');
  return list.filter(f=>!['cherryResume','cherrySignal','cherryRulePreview','cherryPool401','cherryPiCategory','cherryWireHint'].includes(f.name)).map(f=>f.toString()).join('\n').replaceAll('require_ModelService.providerService','require_ModelService.n').replaceAll('require_ai_sdk_openai.delay','require_ai_sdk_openai.N');
}
function apply(ctx){
  const rt=ctx.find('out/main/streamManager-','function createRetryableWrap(e){');
  ctx.change(rt,'对话与智能体 · 安全恢复',(code,once)=>{
    const edit=(a,b)=>{code=once(code,a,b)};
    const anchor='function createModelRetryEvents(e,t,n){let r=!1,a=!1;';
    edit(anchor,'\n'+runtimeHelpers()+'\n'+anchor);
    edit('r&&e?.({state:`settled`}))}return{reportError({current:e,attempts:n})',
      'r&&e?.({state:`settled`}))}return{cpStatus(value){if(!a&&!n?.aborted&&e){if(!r)n?.addEventListener(`abort`,o,{once:true});r=true;try{e(value)?.catch?.(()=>{})}catch{}}},reportError({current:e,attempts:n})');
    edit('return{enabled:e.get(`chat.retry.enabled`),maxAttempts:Math.min(10,',
      'return{...cp360Policy(e),enabled:e.get(`chat.retry.enabled`),maxAttempts:Math.min(10,');
    edit('let t=require_ModelService.n.resolveApiKey(e.actualProvider.id,e.apiKeyOverride);return{...e,baseConfig:',
      'let t=require_ModelService.n.resolveApiKey(e.actualProvider.id,e.apiKeyOverride);require_ModelService.n.cherryHealth?.bind(e.actualProvider.id,t.apiKeySelection);return{...e,baseConfig:');
    const pool='resolveApiKeyFallbacks(require_ModelService.n.getApiKeys(e.provider.id,{enabled:!0}),e.primaryCredentialReceipt).map(t=>async()=>{';
    edit(pool,'cp360Candidates(e,async t=>{');
    edit('return n.current=[a],{model:await resolveLanguageModel$1(r.sdkConfig.providerId,',
      'return n.current=[a],{cpReceipt:r.credentialReceipt,cpRoute:r.replayRouteId,cpEndpoint:r.endpointType,model:await resolveLanguageModel$1(r.sdkConfig.providerId,');
    edit('return{model:t.request.contextOwner!==`caller`&&u===require_model.k.OPENAI_RESPONSES',
      'return{cpReceipt:d,model:t.request.contextOwner!==`caller`&&u===require_model.k.OPENAI_RESPONSES');
    edit('return t=>{let r=withActivation(t,e.onPrimaryActivated),l,u,d=async(d,f)=>{let m=f.report,',
      'return t=>{const session={},watchNative=e.cpInteractive&&!(e.retryPolicy.enabled&&e.retryPolicy.localLoop);let r=withActivation(cp360Passive(t,e.cherryReceipt,watchNative),e.onPrimaryActivated),l,u,d=async(d,f)=>{if(e.cpInteractive&&e.retryPolicy.enabled&&e.retryPolicy.localLoop)return cp360Turn({options:e,model:t,params:d,events:f,repairs:s,alternates:c,models:n,allowed:o,canRepair:a,session});let m=f.report,');
    edit('let n=withActivation(t.fallback.model,()=>{v=t,l=t,e.onFallbackActivated?.(t.fallback)})',
      'let n=withActivation(cp360Passive(t.fallback.model,t.fallback.cpReceipt,watchNative),()=>{v=t,l=t,e.onFallbackActivated?.(t.fallback)})');
    edit('let s=withActivation(r.model,()=>e.onFallbackActivated?.(r),fallbackAttribution(r))',
      'let s=withActivation(cp360Passive(r.model,r.cpReceipt,e.cpInteractive),()=>e.onFallbackActivated?.(r),fallbackAttribution(r))');
    edit('async handleError(e,t,n){let r={type:`error`,error:e,model:this.currentModel,',
      'async handleError(e,t,n){if(this.options.cp360&&t.length>=12)t.splice(1,t.length-11);let r={type:`error`,error:e,model:this.currentModel,');
    // No retry after visible output in an unbuffered stream. In the protected
    // branch the buffered reader has already completed before releasing content.
    edit('break}catch(t){let d=o,{retryModel:p,attempt:m,finalError:h}=await this.handleError(t,a,d);',
      'break}catch(t){if(this.options.cp360&&d){f=t;l.enqueue({type:`error`,error:t});l.close();return}let dCall=o,{retryModel:p,attempt:m,finalError:h}=await this.handleError(t,a,dCall);');
    edit('await require_ai_sdk_openai.N(g,{abortSignal:d.abortSignal}),this.currentModel=p.model',
      'await require_ai_sdk_openai.N(g,{abortSignal:dCall.abortSignal}),this.currentModel=p.model');
    return code;
  });
  ctx.change('out/main/main.js','官方调用、模型诊断与重试进度',(code,once)=>{
    const edit=(a,b)=>{code=once(code,a,b);};
    const streaming='a.ur({request:e,provider:h,model:g,assistant:_,signal:t,extraFeatures:n,primaryCredentialReceipt:u,createUsagePlugin:t=>L_(()=>qs({...S(),credentialReceipt:t}),e.usageContext?.recordInvocation)})';
    const generated='a.ur({request:e,provider:_,model:v,assistant:y,signal:i,extraFeatures:t,primaryCredentialReceipt:f,createUsagePlugin:e=>L_(()=>qs({...S(),credentialReceipt:e}))})';
    for(const marker of [streaming,generated,'a=require("./streamManager-','{onModelTransportFailure:e=>{r=e}}'])if(!code.includes(marker))throw Error('2.2.10 dispatch entry changed');
    edit('apiKeyFallbacks:r,retryPolicy:i,requestRepairRetries:o,','apiKeyFallbacks:r,cpInteractive:e.apiKeyOverride===void 0,cherryProvider:h.id,cherrySelected:s,cherryReceipt:u,retryPolicy:i,requestRepairRetries:o,');
    edit('apiKeyFallbacks:n,retryPolicy:r,requestRepairRetries:o,','apiKeyFallbacks:n,cpInteractive:e.apiKeyOverride===void 0,cherryProvider:_.id,cherrySelected:u,cherryReceipt:f,retryPolicy:r,requestRepairRetries:o,');
    edit('function bCe(e,t,n){let r=e.requestOptions?.maxRetries,','function bCe(e,t,n,extra){let r=e.requestOptions?.maxRetries,');
    edit('return a.cr({...o,fallbacks:[],onRetryEvent:t,repairResponsesDeveloperRole:i&&e.replayProviderState})',
      'return a.cr({...o,...(extra&&r>0&&(i||n)&&e.apiKeyOverride===void 0&&o.retryPolicy.localLoop?extra():{}),fallbacks:[],onRetryEvent:t,repairResponsesDeveloperRole:i&&e.replayProviderState})');
    edit('id:`retry`,data:e}),!!r):void 0,F=P?0:m.maxRetries;',
      'id:`retry`,data:e}),!!r,()=>({cpInteractive:true,primaryReplayRouteId:c,primaryRequiresPlainReasoning:a.Gi(s,g),cherryProvider:h.id,cherrySelected:s,cherryReceipt:u,apiKeyFallbacks:'+streaming+',onFallbackActivated:q=>{M=q.repairToolCall??m.repairToolCall},onPrimaryActivated:()=>{M=m.repairToolCall}})):void 0,F=P?0:m.maxRetries;');
    edit('E=e.contextOwner===`caller`?bCe(e):void 0,D=E?0:g.maxRetries;',
      'E=e.contextOwner===`caller`?bCe(e,void 0,false,()=>({cpInteractive:true,primaryReplayRouteId:d,primaryRequiresPlainReasoning:a.Gi(u,v),cherryProvider:_.id,cherrySelected:u,cherryReceipt:f,apiKeyFallbacks:'+generated+',onFallbackActivated:q=>{w=q.repairToolCall??g.repairToolCall},onPrimaryActivated:()=>{w=g.repairToolCall}})):void 0,D=E?0:g.maxRetries;');
    edit('this.retryStatus=e.state===`retrying`?e:void 0,this.publish(this.view)','this.retryStatus=e.state===`settled`?void 0:e,this.publish(this.view)');
    edit('f=n.state===`retrying`,e.agentContext?.onRetryEvent?.(n)','f=n.state!==`settled`,e.agentContext?.onRetryEvent?.(n)');
    const diagnostic='async checkModel(e){return t.n.get(`AiService`).checkModel({uniqueModelId:e,timeout:15e3,requestOptions:{maxRetries:0}},{chatOnly:!0})}';
    edit(diagnostic,'async checkModel(e){const p=t.n.get(`PreferenceService`),i=p.get(`chat.retry.enabled`)===!0&&p.get(`chat.retry.local_continuous_v1`)===!0,n=p.get(`chat.retry.local_idle_minutes_v350`),m=[1,3,5,10].includes(n)?n:5;return t.n.get(`AiService`).checkModel({uniqueModelId:e,timeout:i?Math.min(1200e3,Math.max(120e3,m*120e3)):15e3,requestOptions:{maxRetries:i?3:0}},{chatOnly:!0})}');
    // Keep official transport handling when Plus is off. A protected SDK
    // turn already made its own retry decision: never replay a second time.
    edit('let i=e.requestOptions?.onModelTransportFailure,o=i&&(e=>{if(r.aborted)return;',
      'let i=e.requestOptions?.onModelTransportFailure,cpHandled=e.contextOwner===`caller`&&e.requestOptions?.maxRetries>0&&e.apiKeyOverride===void 0&&a.or().localLoop,o=i&&(e=>{if(r.aborted||cpHandled)return;');
    return code;
  });
}
module.exports={apply};
