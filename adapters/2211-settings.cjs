'use strict';
const {defaults}=require('../modules/settings.cjs');
const runtimeMeta='cherry:M.optional(M.object({firstAt:M.number(),history:M.array(M.object({n:M.number(),at:M.number(),wait:M.number(),kind:M.enum([`safe`,`cooldown`,`race`,`independent`]),http:M.number(),why:M.string(),error:M.string().optional(),startedAt:M.optional(M.number())})).max(6)}))';
const rendererMeta='cherry:e({firstAt:c(),history:s(e({n:c(),at:c(),wait:c(),kind:r(),http:c(),why:r(),error:r().optional(),startedAt:c().optional()})).max(6)}).optional()';
const keys=['chat.retry.local_continuous_v1','chat.retry.local_idle_minutes_v350','chat.retry.local_fast_transient_v1','chat.retry.local_429_mode_v2','chat.retry.local_independent_v2','chat.retry.local_text_rules_v3','chat.retry.local_codes_v1','chat.retry.local_health_v2','chat.retry.local_auth_notes_v1','chat.retry.local_start_marks_v1','chat.retry.local_auto_pause_v2','chat.retry.local_balance_notice_only_v1','chat.retry.local_balance_notices_v1'];
function applyPreferences(ctx){
 const marker='"chat.retry.backoff_enabled":!0,"chat.retry.enabled":!1,"chat.retry.fallback_model_ids":[],"chat.retry.max_attempts":3,';
 const defaultsJson=JSON.stringify(Object.fromEntries(keys.map(key=>[key,defaults[key]]))).slice(1,-1)+',';
 for(const file of [ctx.find('out/main/streamManager-',marker),ctx.find('out/renderer/assets/preferenceSchemas-',marker),ctx.find('out/renderer/assets/useLanguageSync-',marker)])
  ctx.change(file,'默认稳定偏好',{capability:'preferences'},(code,once)=>once(code,marker,marker+defaultsJson));
}
function applyRetrySettings(ctx){
 const general=ctx.find('out/renderer/assets/general-','setting-general-retry-enabled');
 ctx.change(general,'外置无限重试设置',{capability:'retry-engine'},(code,once)=>{
  const finite='(0,R.jsxs)(w,{children:[(0,R.jsx)(b,{children:e(`settings.models.retry.max_attempts`)}),(0,R.jsx)(`div`,{className:j.compact,children:(0,R.jsx)(c,{min:1,max:10,step:1,className:`h-8 rounded-lg px-2.5 text-right`,"aria-label":e(`settings.models.retry.max_attempts`),value:Ge,onBlur:e=>void Ke(e??1)})})]})';
  code=once(code,finite,'(0,R.jsx)(CherryPlusRetrySettings,{language:tt,finite:'+finite+'})');
  return once(code,'function AgentLanguageField({value:e,onChange:t,',`import {createRetrySettings as createCherryPlusRetrySettings} from '../../../../cherryplus/3.6.7/renderer.mjs';
const CherryPlusRetrySettings=createCherryPlusRetrySettings({React:L,usePreference:g,Row:w,Title:b,Switch:m,HelpTooltip:o});
function AgentLanguageField({value:e,onChange:t,`);
 });
}
function applyRetryStatus(ctx){
 for(const [prefix,from,to] of [
  ['out/main/AgentSessionMessageService-','M.discriminatedUnion(`state`,[M.object({state:M.literal(`retrying`),modelId:M.string(),attempt:M.number(),reason:M.string()}),M.object({state:M.literal(`settled`)})])',`M.discriminatedUnion(\`state\`,[M.object({state:M.literal(\`retrying\`),modelId:M.string(),attempt:M.number(),reason:M.string(),${runtimeMeta}}),M.object({state:M.literal(\`settled\`)}),M.object({state:M.literal(\`preview\`),text:M.string()})])`],
  ['out/renderer/assets/uiParts-','l(`state`,[e({state:t(`retrying`),modelId:r(),attempt:c(),reason:r()}),e({state:t(`settled`)})])',`l(\`state\`,[e({state:t(\`retrying\`),modelId:r(),attempt:c(),reason:r(),${rendererMeta}}),e({state:t(\`settled\`)}),e({state:t(\`preview\`),text:r()})])`]
 ])ctx.change(ctx.find(prefix,from),'重试记录schema',{capability:'retry-status-ui'},(code,once)=>once(code,from,to));
 const message=ctx.find('out/renderer/assets/MessageContent-','chat.retry-status-block');
 ctx.change(message,'最近重试动态详情组件',{capability:'retry-status-ui'},(code,once)=>once(code,'var RetryStatusBlock=({data:e})=>{',`import {createRetryStatus as createCherryPlusRetryStatus} from '../../../../cherryplus/3.6.7/renderer.mjs';
var RetryStatusBlock=createCherryPlusRetryStatus({React:Q,useTranslation:W,Spinner:ut}),NativeRetryStatusBlock=({data:e})=>{`));
}
function apply(ctx){applyPreferences(ctx);applyRetrySettings(ctx);applyRetryStatus(ctx)}
module.exports={apply,applyPreferences,applyRetrySettings,applyRetryStatus,keys};
