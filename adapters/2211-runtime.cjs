'use strict';
const EXPECTED='ea1b6622af923c932883b90a84c980d13d937332ecd04acf5d317b0576e609e7';
function apply(ctx){
  const name=ctx.find('out/main/streamManager-','function createRetryableWrap(e){');
  if(ctx.sha(ctx.text(name))!==EXPECTED)throw Error('Unexpected retry host');
  ctx.change(name,'连接独立无限恢复核心',(code,once)=>{
    const edit=(from,to)=>{code=once(code,from,to)};
    const loader=`/*cherryplus-core-v1*/let cherryPlusRuntimeInstance;
function cherryPlusRuntime(){return cherryPlusRuntimeInstance??=require(require('node:path').join(process.resourcesPath,'cherryplus','3.6.4','main.cjs')).createRuntime({
 ai,getPreferences:()=>require_Application.n.get('PreferenceService'),getProviderService:()=>require_ModelService.n,
 getTerminalModelError,getPendingReplayRoute,ToolContinuationRouteError,isCloudGenerationConflict,isCloudQuotaExhausted,resolveApiKeyFallbacks,
 canRepairAutoToolChoice,chatBodyRetry,chatStreamOptionsRetry,chatAutoToolChoiceRetry,responsesDeveloperRoleRetry,outputTokenRetry,insufficientCreditRetry,reactiveMediaRetry,isNumberedInsufficientCredit,
 withActivation,fallbackAttribution,rememberFallback,readRetryPolicy,delay:require_ai_sdk_openai.N});}
function createRetryableWrap(options){return cherryPlusRuntime().wrap(options,cherryPlusNativeRetryableWrap(options))}
function cherryPlusNativeRetryableWrap(e){`;
    edit('function createRetryableWrap(e){',loader);
    edit('let n=require_ModelService.n.resolveApiKey(e.actualProvider.id,e.apiKeyOverride);','let n=require_ModelService.n.resolveApiKey(e.actualProvider.id,e.apiKeyOverride);require_ModelService.n.cherryHealth?.bind(e.actualProvider.id,n.apiKeySelection);');
    edit('resolveApiKeyFallbacks(require_ModelService.n.getApiKeys(e.provider.id,{enabled:!0}),e.primaryCredentialReceipt).map(n=>async()=>{','cherryPlusRuntime().candidates(e,async n=>{');
    edit('return r.current=[o],{model:await resolveLanguageModel$1(a.sdkConfig.providerId,','return r.current=[o],{cpReceipt:a.credentialReceipt,cpRoute:a.replayRouteId,cpEndpoint:a.endpointType,model:await resolveLanguageModel$1(a.sdkConfig.providerId,');
    edit('return{model:n.request.contextOwner!==`caller`&&p===require_model.k.OPENAI_RESPONSES','return{cpReceipt:g,model:n.request.contextOwner!==`caller`&&p===require_model.k.OPENAI_RESPONSES');
    return code;
  });
  ctx.change('out/main/main.js','为调用方传递当前请求凭证',(code,once)=>{
    const edit=(from,to)=>{code=once(code,from,to)};
    edit('function createCallerRetryWrap(e,t,n){','function createCallerRetryWrap(e,t,n,plusContext){');
    edit('return a.gr({...o,fallbacks:[],onRetryEvent:t,repairResponsesDeveloperRole:i&&e.replayProviderState})','return a.gr({...o,...plusContext,cpInteractive:e.apiKeyOverride===void 0&&r>0,fallbacks:[],onRetryEvent:t,repairResponsesDeveloperRole:i&&e.replayProviderState})');
    // Use the same native lazy fallback builder for Agent calls and chat. Do not duplicate its body.
    const capture=(lead,tail)=>{const start=code.indexOf(lead);if(start<0||start!==code.lastIndexOf(lead))throw Error('Ambiguous native fallback builder');const end=code.indexOf(tail,start);if(end<=start||end-start>600)throw Error('Unexpected fallback interface');return code.slice(start,end)};
    const streamPool=capture('a.vr({request:e,provider:y,model:b,assistant:S,',',{retryPolicy:i,requestRepairRetries:o}');
    const generatePool=capture('a.vr({request:e,provider:S,model:D,assistant:A,',',{retryPolicy:r,requestRepairRetries:o}');
    edit('id:`retry`,data:e}),!!r):void 0,te=ee?0:v.maxRetries;','id:`retry`,data:e}),!!r,{cherryProvider:y.id,cherryReceipt:p,primaryReplayRouteId:c,cherrySelected:s,cherryPool:()=>'+streamPool+',onFallbackActivated:x=>{q=x.repairToolCall??v.repairToolCall},onPrimaryActivated:()=>{q=v.repairToolCall}}):void 0,te=ee?0:v.maxRetries;');
    edit('z=e.contextOwner===`caller`?createCallerRetryWrap(e):void 0,B=z?0:b.maxRetries;','z=e.contextOwner===`caller`?createCallerRetryWrap(e,void 0,false,{cherryProvider:S.id,cherryReceipt:g,primaryReplayRouteId:m,cherrySelected:p,cherryPool:()=>'+generatePool+',onFallbackActivated:x=>{L=x.repairToolCall??b.repairToolCall},onPrimaryActivated:()=>{L=b.repairToolCall}}):void 0,B=z?0:b.maxRetries;');
    edit('apiKeyFallbacks:r,retryPolicy:i,requestRepairRetries:o,','apiKeyFallbacks:r,cpInteractive:e.apiKeyOverride===void 0,cherryProvider:y.id,cherrySelected:s,retryPolicy:i,requestRepairRetries:o,');
    edit('apiKeyFallbacks:n,retryPolicy:r,requestRepairRetries:o,','apiKeyFallbacks:n,cpInteractive:e.apiKeyOverride===void 0,cherryProvider:S.id,cherrySelected:p,retryPolicy:r,requestRepairRetries:o,');
    edit('this.retryStatus=e.state===`retrying`?e:void 0','this.retryStatus=e.state===`settled`?void 0:e');
    edit('g=n.state===`retrying`,e.agentContext?.onRetryEvent?.(n)','g=n.state!==`settled`,e.agentContext?.onRetryEvent?.(n)');
    return code;
  });
}
module.exports={apply};
