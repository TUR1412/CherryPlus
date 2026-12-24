'use strict';
const {defaults}=require('../modules/settings.cjs');
const serverMeta='cherry:M.optional(M.object({firstAt:M.number(),history:M.array(M.object({n:M.number(),at:M.number(),wait:M.number(),kind:M.enum([`safe`,`cooldown`,`race`,`independent`]),http:M.number(),why:M.string(),keyNo:M.number().optional(),nextNo:M.number().optional(),total:M.number().optional(),error:M.string().optional(),startedAt:M.optional(M.number())})).max(6)}))';
const clientMeta='cherry:e({firstAt:c(),history:s(e({n:c(),at:c(),wait:c(),kind:r(),http:c(),why:r(),keyNo:c().optional(),nextNo:c().optional(),total:c().optional(),error:r().optional(),startedAt:c().optional()})).max(6)}).optional()';
function apply(ctx){
 const general=ctx.find('out/renderer/assets/general-','setting-general-retry-enabled');
 ctx.change(general,'重试设置轻量入口',{capability:'retry-ui'},(code,once)=>{
  const finite='(0,R.jsxs)(w,{children:[(0,R.jsx)(b,{children:e(`settings.models.retry.max_attempts`)}),(0,R.jsx)(`div`,{className:j.compact,children:(0,R.jsx)(c,{min:1,max:10,step:1,className:`h-8 rounded-lg px-2.5 text-right`,`aria-label`:e(`settings.models.retry.max_attempts`),value:Ge,onBlur:e=>void Ke(e??1)})})]})'.replace('`aria-label`:','"aria-label":');
  code=once(code,finite,'(0,R.jsx)(CherryPlusRetrySettings,{language:tt,finite:'+finite+'})');
  return once(code,'function AgentLanguageField({value:e,onChange:t,',`import {createRetrySettings as createCherryPlusRetrySettings} from '../../../../cherryplus/3.6.4/renderer.mjs';
const CherryPlusRetrySettings=createCherryPlusRetrySettings({React:L,usePreference:g,Row:w,Title:b,Switch:m,HelpTooltip:o});
function AgentLanguageField({value:e,onChange:t,`);
 });
 const server='M.discriminatedUnion(`state`,[M.object({state:M.literal(`retrying`),modelId:M.string(),attempt:M.number(),reason:M.string()';
 ctx.change(ctx.find('out/main/AgentSessionMessageService-',server),'校验安全重试进度字段',{capability:'retry-ui'},(code,once)=>once(code,server,server+','+serverMeta));
 const client='e({state:t(`retrying`),modelId:r(),attempt:c(),reason:r()';
 ctx.change(ctx.find('out/renderer/assets/uiParts-',client),'校验安全重试进度字段',{capability:'retry-ui'},(code,once)=>once(code,client,client+','+clientMeta));
 const message=ctx.find('out/renderer/assets/MessageContent-','chat.retry-status-block');
 ctx.change(message,'重试状态展示及近期失败记录',{capability:'retry-ui'},(code,once)=>once(code,'var RetryStatusBlock=({data:e})=>{',`import {createRetryStatus as createCherryPlusRetryStatus} from '../../../../cherryplus/3.6.4/renderer.mjs';
var RetryStatusBlock=createCherryPlusRetryStatus({React:Q,useTranslation:W,Spinner:ut}),NativeRetryStatusBlock=({data:e})=>{`));
}
module.exports={apply};
