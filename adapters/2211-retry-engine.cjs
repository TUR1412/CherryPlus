'use strict';
const EXPECTED='ea1b6622af923c932883b90a84c980d13d937332ecd04acf5d317b0576e609e7';
function apply(ctx){
 const runtime=ctx.find('out/main/streamManager-','function createRetryableWrap(e){');
 if(ctx.sha(ctx.text(runtime))!==EXPECTED)throw Error('Unexpected retry engine host');
 ctx.change(runtime,'重试引擎稳定核心bootstrap',{capability:'retry-engine'},(code,once)=>{
  const edit=(from,to)=>{code=once(code,from,to)};
  edit('function createRetryableWrap(e){',`/*cherryplus-core-v1*/let cherryPlusRuntimeInstance;
function cherryPlusRuntime(){return cherryPlusRuntimeInstance??=require(require('node:path').join(process.resourcesPath,'cherryplus','3.6.7','main.cjs')).createRuntime({
 ai,getPreferences:()=>require_Application.n.get('PreferenceService'),getProviderService:()=>require_ModelService.n,
 previewEnabled:()=>require_AgentSessionMessageService.bt?.safeParse?.({state:'preview',text:''})?.success===true,
 getTerminalModelError,getPendingReplayRoute,ToolContinuationRouteError,isCloudGenerationConflict,isCloudQuotaExhausted,resolveApiKeyFallbacks,
 canRepairAutoToolChoice,chatBodyRetry,chatStreamOptionsRetry,chatAutoToolChoiceRetry,responsesDeveloperRoleRetry,outputTokenRetry,insufficientCreditRetry,reactiveMediaRetry,isNumberedInsufficientCredit,
 withActivation,fallbackAttribution,rememberFallback,readRetryPolicy,delay:require_ai_sdk_openai.N});}
function createRetryableWrap(options){return cherryPlusRuntime().wrap(options,cherryPlusNativeRetryableWrap(options))}
function cherryPlusNativeRetryableWrap(e){`);
  edit('let n=require_ModelService.n.resolveApiKey(e.actualProvider.id,e.apiKeyOverride);','let n=require_ModelService.n.resolveApiKey(e.actualProvider.id,e.apiKeyOverride);require_ModelService.n.cherryHealth?.bind(e.actualProvider.id,n.apiKeySelection);');
  edit('resolveApiKeyFallbacks(require_ModelService.n.getApiKeys(e.provider.id,{enabled:!0}),e.primaryCredentialReceipt).map(n=>async()=>{','cherryPlusRuntime().candidates(e,async n=>{');
  edit('return r.current=[o],{model:await resolveLanguageModel$1(a.sdkConfig.providerId,','return r.current=[o],{cpReceipt:a.credentialReceipt,cpRoute:a.replayRouteId,cpEndpoint:a.endpointType,model:await resolveLanguageModel$1(a.sdkConfig.providerId,');
  edit('return{model:n.request.contextOwner!==`caller`&&p===require_model.k.OPENAI_RESPONSES','return{cpReceipt:g,model:n.request.contextOwner!==`caller`&&p===require_model.k.OPENAI_RESPONSES');
  return code;
 });
 ctx.change('out/main/main.js','聊天和Agent独立重试核心入口',{capability:'retry-engine'},(code,once)=>{
  const edit=(from,to)=>{code=once(code,from,to)};
  edit('function createCallerRetryWrap(e,t,n){','function createCallerRetryWrap(e,t,n,plusContext){');
  edit('return a.gr({...o,fallbacks:[],onRetryEvent:t,repairResponsesDeveloperRole:i&&e.replayProviderState})','return a.gr({...o,cpInteractive:e.apiKeyOverride===void 0&&r>0,fallbacks:[],onRetryEvent:t,repairResponsesDeveloperRole:i&&e.replayProviderState,...plusContext})');
  const capture=(head,tail)=>{const i=code.indexOf(head);if(i<0||i!==code.lastIndexOf(head))throw Error('Ambiguous Agent fallback host');const j=code.indexOf(tail,i);if(j<=i||j-i>600)throw Error('Agent fallback host changed');return code.slice(i,j).replace(/,$/,'')};
  const chatPool=capture('a.vr({request:e,provider:y,model:b,assistant:S,','{retryPolicy:i,requestRepairRetries:o}');
  const agentPool=capture('a.vr({request:e,provider:S,model:D,assistant:A,','{retryPolicy:r,requestRepairRetries:o}');
  edit('id:`retry`,data:e}),!!r):void 0,te=ee?0:v.maxRetries;','id:`retry`,data:e}),!!r,{cherryProvider:y.id,cherryReceipt:p,primaryReplayRouteId:c,cherrySelected:s,cherryPool:()=>'+chatPool+',onFallbackActivated:x=>{q=x.repairToolCall??v.repairToolCall},onPrimaryActivated:()=>{q=v.repairToolCall}}):void 0,te=ee?0:v.maxRetries;');
  edit('z=e.contextOwner===`caller`?createCallerRetryWrap(e):void 0,B=z?0:b.maxRetries;','z=e.contextOwner===`caller`?createCallerRetryWrap(e,void 0,false,{cherryProvider:S.id,cherryReceipt:g,primaryReplayRouteId:m,cherrySelected:p,cherryPool:()=>'+agentPool+',onFallbackActivated:x=>{L=x.repairToolCall??b.repairToolCall},onPrimaryActivated:()=>{L=b.repairToolCall}}):void 0,B=z?0:b.maxRetries;');
  edit('apiKeyFallbacks:r,retryPolicy:i,requestRepairRetries:o,','apiKeyFallbacks:r,cpInteractive:e.apiKeyOverride===void 0,cherryProvider:y.id,cherrySelected:s,retryPolicy:i,requestRepairRetries:o,');
  edit('apiKeyFallbacks:n,retryPolicy:r,requestRepairRetries:o,','apiKeyFallbacks:n,cpInteractive:e.apiKeyOverride===void 0,cherryProvider:S.id,cherrySelected:p,retryPolicy:r,requestRepairRetries:o,');
  edit('if(t.type===`data-retry`){let n=N.bt.parse(t.data);g=n.state===`retrying`,e.agentContext?.onRetryEvent?.(n);return}','if(t.type===`data-retry`){let n=N.bt.parse(t.data);g=n.state!==`settled`,e.agentContext?.onRetryEvent?.(n);return}');
  return code;
 });
}
module.exports={apply};
