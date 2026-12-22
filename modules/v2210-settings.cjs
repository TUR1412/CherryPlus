'use strict';
// Pinned 2.2.10 renderer bindings. The stock preference seeder, service and
// retry policy are intentionally left in place. No IPC or provider mutations.
const fs=require('node:fs');
const {defaults,cherryRetryCodes,CherryRetryCodesField}=require('./settings.cjs');
const {CherryRules}=require('../rules-ui.cjs');
const {cherryBaseFailure,cherryVerdictText}=require('./retry.cjs');
const match=require('./match.cjs');
const assets='out/renderer/assets/';

// The old patcher combines the status UI/schema with unrelated history and
// error-card changes. Reuse just the two private definitions, not those edits.
const legacy=fs.readFileSync(require.resolve('./settings.cjs'),'utf8').replace(/\r\n/g,'\n');
const line=legacy.match(/^function CherryRetryLine\([\s\S]*?^\}(?=\nfunction changeStatusBlock\()/m)?.[0];
const metadata=legacy.match(/^  const meta='(cherry:zod\.object\([^'\n]+)';/m)?.[1];
function adapt(src,from,to){
  if(src.split(from).length!==2)throw Error('Unexpected Plus UI definition: '+from);
  return src.replace(from,()=>to);
}

// The complete defaults object is the schema/allowlist. main.js imports it
// as a.Xa and hashes it to version the insert-only-missing preference seeder.
function preferences(ctx){
  const anchor='"chat.retry.backoff_enabled":!0,"chat.retry.enabled":!1,"chat.retry.fallback_model_ids":[],"chat.retry.max_attempts":3,';
  const owner=ctx.find('out/main/streamManager-',anchor);
  const main=ctx.text('out/main/main.js');
  if(!main.includes('const a=require("./'+owner.split('/').pop()+'")')||
     !ctx.text(owner).includes('exports,"Xa",{enumerable:!0,get:function(){return DefaultPreferences}}')||
     !main.includes('this.version=Aa(a.Xa)')||!main.includes('n.has(t)||r.push({scope:e,key:i,value:a})')||
     !main.includes('cache={...a.Xa.default}')||!main.includes('e in this.cache&&(this.cache[e]=t.value)'))throw Error('Unexpected 2.2.10 preference seeder');
  const fields=JSON.stringify(defaults).slice(1,-1)+',';
  for(const name of [owner,ctx.find(assets+'preferenceSchemas-',anchor),ctx.find(assets+'useLanguageSync-',anchor)]){
    ctx.change(name,'重试偏好',(s,once)=>once(s,anchor,anchor+fields));
  }
}

// Keep the existing offline rule editor. Its local test is an explanation,
// not a retry request. Do not suggest switching credentials or overriding a stop.
function cherryRulePreview(rows,p,status,text,codes){
  const sample={statusCode:status,message:text,isRetryable:[408,409,429].includes(status)||status>=500};
  const body=cherryBaseFailure(sample);
  const verdict=cherryDecision(sample,body,cherryRetryCodes(codes)||[],rows,p);
  if(verdict==='policy'||verdict==='abort')return '停止 · 安全拦截或取消';
  if(body.facts.noRetry)return '停止 · 服务商明确要求不重试';
  if(verdict==='stop')return '停止 · 命中停止规则';
  if(cherrySoftQuota(body.facts))return '等待后重试 · billing_error / insufficient_quota 按临时故障处理，至少间隔 60 秒；单 Key 不自动停用';
  if(body.facts.denied||[401,403,407,451].includes(status))return '停止 · 认证或权限受限';
  if(!cherryShouldRetry(verdict))return '不持续重试 · 请求受限或未匹配';
  if(status===429||body.facts.nestedRate||verdict==='shared-quota')return '等待后重试 · 遵守服务商冷却';
  return '等待后重试 · '+({capacity:'请求缓冲区已满',transport:'传输中断',model:'模型或渠道不可用',custom:'命中自定义规则',transient:'默认重试规则'})[verdict];
}

// Single Plus switch. The policy, not a batch of preference writes, owns the
// combined behavior. Leave legacy settings intact for existing installations.
function CherryRetryLimit({language,finite}){
  const h=import_react.createElement;
  const [enabled,toggle]=usePreference('chat.retry.local_continuous_v1');
  const [minutes,setMinutes]=usePreference('chat.retry.local_idle_minutes_v350');
  const [failed,setFailed]=import_react.useState(false);
  const zh=/^(zh|auto|system)/i.test(language||'zh');
  const label=zh?'无限重试':'Unlimited retries';
  const hint=zh?'普通请求与手动模型检查中的临时故障都会自动快速重试；站点将临时额度异常报为 billing_error / insufficient_quota 时按低频恢复（至少间隔 60 秒），单 Key 不自动停用；明确硬性账单上限、服务商禁止重试、权限/安全拒绝或工具副作用不明仍停止。断流或空回复只恢复当前安全步骤，遵守服务商冷却并提示可能额外计费。手动检查最多等待至无进展超时的两倍。':'Automatically retry transient errors in regular requests and manual model checks. Treat site-reported billing_error / insufficient_quota as low-frequency recovery (at least 60 s); never auto-pause a single key for it. Explicit hard billing limits, provider no-retry instructions, permission/safety refusals and uncertain tool side effects still stop. Recover only safe interrupted or empty steps, honor cooldowns and warn retries may incur charges. Manual checks stop at up to twice the idle timeout.';
  const idleLabel=zh?'无进展超时':'Idle timeout';
  const options=[1,3,5,10];
  const on=enabled===true;
  async function save(write,value){
    setFailed(false);
    try{await write(value)}catch{setFailed(true)}
  }
  return h('div',{'data-cp360-settings':'','data-cp360-mode':on?'continuous':'finite'},
    h(SettingRow,null,
      h(SettingRowTitle,null,label,h(HelpTooltip,{content:hint,ariaLabel:label+': '+hint})),
      h(Switch,{'aria-label':label,checked:on,onCheckedChange:v=>void save(toggle,v)})),
    failed&&h('div',{role:'alert',className:'text-xs text-destructive'},zh?'保存失败，请重试。':'Could not save. Try again.'),
    h(SettingDivider,{className:'my-2 bg-border/70'}),
    !on?finite:h('details',{'data-cp360-advanced':''},
      h('summary',{className:'cursor-pointer text-sm'},zh?'高级设置':'Advanced settings'),
      h(SettingRow,null,
        h(SettingRowTitle,null,idleLabel,h(HelpTooltip,{content:zh?'连续多久没有收到有效内容后尝试恢复。慢推理模型可适当调长。':'Time without content before recovery. Allow longer for slow reasoning models.'})),
        h('select',{'aria-label':idleLabel,value:String(options.includes(minutes)?minutes:5),className:'h-8 rounded-lg border border-input bg-background px-2 text-foreground text-xs',
          onChange:e=>{const n=Number(e.target.value);if(options.includes(n))void save(setMinutes,n)}},
          options.map(n=>h('option',{key:n,value:String(n)},n+(zh?' 分钟':' min')+(n===5?(zh?'（默认）':' (default)'):''))))),
      h(SettingDivider,{className:'my-2 bg-border/70'}),
      h(CherryRetryCodesField,{label:zh?'附加重试码':'Additional retry codes',
        help:zh?'用逗号分隔，例如 408, 5xx。附加重试码不会覆盖冷却或安全限制。':'Separate codes with commas, e.g. 408, 5xx. Cooldowns and safety restrictions still apply.',
        invalid:zh?'格式错误或状态码不允许，未保存':'Invalid or unsupported code. Not saved.'}),
      h(SettingDivider,{className:'my-2 bg-border/70'}),h(CherryRules,{language})));
}
function settingsSource(){
  let rules=adapt(CherryRules.toString(),"  const [balanceProviders]=usePreference('chat.retry.local_balance_notice_only_v1');",'');
  rules=adapt(rules,'text,codes,balanceProviders)','text,codes)');
  rules=adapt(rules,'429 · 临时限流 → 等待后轮询','429 · 临时限流 → 遵守冷却后重试');
  rules=adapt(rules,'401 · 明确密钥无效 → 1 小时内独立失败 3 次后标记','401 · 明确凭证无效 → 停止重试');
  const helpers=[cherryRetryCodes,CherryRetryCodesField,cherryBaseFailure,cherryVerdictText,
    match.cherryAuthEvidence,match.cherryFacts,match.cherryTextRule,match.cherryBillingStop,match.cherrySoftQuota,match.cherryToolRoute,
    match.cherryBalanceFallback,match.cherrySharedQuota,match.cherryRateHardLimit,match.cherryGatewayEvidence,
    match.cherryCpuLoad,match.cherryBusy,match.cherryDecision,match.cherryShouldRetry,cherryRulePreview,rules,CherryRetryLimit];
  // Bind at module scope, before Ne's local variables can shadow imports.
  return `const CP360RetryLimit=((import_react,import_jsx_runtime,usePreference,SettingRow,SettingRowTitle,SettingDivider,HelpTooltip,Switch,Input,Button,settingsControlClasses,useProviders)=>{
${helpers.join('\n')}
return CherryRetryLimit;
})(R,z,g,T,S,w,o,m,s,a,M,we);\n`;
}
function general(s,once){
  const anchor='function Ee({value:e,onChange:t,nullOptionLabel:n,';
  const finite='(0,z.jsxs)(T,{children:[(0,z.jsx)(S,{children:e(`settings.models.retry.max_attempts`)}),(0,z.jsx)(`div`,{className:M.compact,children:(0,z.jsx)(c,{min:1,max:10,step:1,className:`h-8 rounded-lg px-2.5 text-right`,"aria-label":e(`settings.models.retry.max_attempts`),value:qe,onBlur:e=>void Je(e??1)})})]})';
  if(!s.includes('rt=D(b)?b:D(nt)?nt:me')||!s.includes('Ge&&(0,z.jsxs)(z.Fragment,{children:[(0,z.jsx)(w,{className:`my-2 bg-border/70`}),'+finite))throw Error('Unexpected 2.2.10 retry panel');
  s=once(s,anchor,settingsSource()+anchor);
  return once(s,finite,'(0,z.jsx)(CP360RetryLimit,{language:rt,finite:'+finite+'})');
}

// Same discriminated union in the main parser and the renderer uiParts chunk.
// Only the retrying branch gets optional structured metadata. The original
// fields (including reason) and the settled branch stay exactly as shipped.
function schema(s,once,renderer){
  const names=renderer?{object:'e',number:'c',string:'r',literal:'t',array:'s',enum:'a'}:{object:'y.object',number:'y.number',string:'y.string',literal:'y.literal',array:'y.array',enum:'y.enum'};
  const {object,number,string,literal}=names;
  const first=object+'({state:'+literal+'(`retrying`),modelId:'+string+'(),attempt:'+number+'(),reason:'+string+'()';
  const preview=object+'({state:'+literal+'(`preview`),text:'+string+'().max(65537)})';
  const meta=metadata.replace(/zod\.(object|number|array|enum)\b/g,(_,name)=>names[name]);
  if(meta.includes('zod.'))throw Error('Unbound Plus retry schema');
  return once(s,first+'})',preview+','+first+','+meta+'})');
}

// One display projection for plain messages and live, addressed side entries.
// Keep native body indices/IDs; a put for the same data id supersedes an
// earlier draft, even when the newest value is settled or hidden.
function cp360RetryProjection(entries,message,hoisted){
  let retries;
  const body=entries.filter(entry=>{
    if(message.role!=='assistant'||entry.part.type!=='data-retry')return !hoisted(entry);
    (retries??=new Map()).set(entry.part.id??entry.partId??entry.index,entry);
    return false;
  });
  const tail=retries&&[...retries.values()].filter(({part})=>!cs(part)&&(part.data?.state==='preview'||part.data?.state==='retrying'));
  return {entries:body,cherryRetryTail:tail?.length?tail:void 0,hiddenImageTokens:om,associatedReadOnlyFilePreviews:hm};
}
function progressSource(){
  let component=adapt(line,"'data-ui':'chat.retry-status-block'","'data-ui':'chat.retry-status-block','data-cp360-retry':'','data-cp360-phase':started?'waiting':left>0?'countdown':'ready'");
  component=adapt(component,"h('span',{style:badge},mode(current))","h('span',{'data-cp360-part':'mode',style:badge},mode(current))");
  component=adapt(component,"h('span',{className:'text-foreground',style:{fontWeight:500,marginInlineStart:","h('span',{'data-cp360-part':'action',className:'text-foreground',style:{fontWeight:500,marginInlineStart:");
  component=adapt(component,"'PVP'","(zh?'快速恢复':'Quick recovery')");
  component=adapt(component,"const unknown=zh?'Key 池未知':'Key pool unknown';","const unknown='';");
  component=adapt(component,"h('span',{style:{fontWeight:switched?600:400}},target)","target?h('span',{style:{fontWeight:switched?600:400}},target):null");
  return 'const CP360RetryLine=((import_react,useTranslation,RefreshCw)=>('+component+'))(Q,q,ft);\n';
}
function content(s,once){
  const edit=(from,to)=>{s=once(s,from,to)};
  const root='var pp=Q.memo(({data:e})=>{let{t}=q();return e.state===`settled`?null:';
  // q() must run on every render of pp. All countdown hooks live in its child.
  edit(root,progressSource()+`var pp=Q.memo(({data:e,partId})=>{let{t}=q();
if(e.state==='preview')return typeof e.text==='string'&&e.text.length<=65537?(0,$.jsx)(Ta,{block:{id:'retry-preview-'+partId,content:e.text,status:'streaming'},linkifyFilePaths:true}):null;
const rows=e.cherry?.history;
if(e.state==='retrying'&&Array.isArray(rows)&&rows.length>0&&rows.length<=6&&rows.every(row=>row&&typeof row==='object'))return (0,$.jsx)(CP360RetryLine,{details:e.cherry});
return e.state===\`settled\`?null:`);
  edit('(0,$.jsx)(pp,{data:n},t)','(0,$.jsx)(pp,{data:n,partId:t},t)');
  // 2.2.10 merged both renderers into MessageContent. Route retry leaves
  // through side only after the stock row, nested and hidden-part filters.
  const side='let s=Z(i)?Mm(i,e):void 0,d=s?.renderItem,f=s?.view;';
  edit(side,'if(i.type===`data-retry`)return{layout:{side:L(e,a)}};'+side);
  const projection='function xm(e,t,n,r,i){let a=e=>r&&nm(e.part,i);if(t.role!==`user`||n.length===0)return';
  edit(projection+'{entries:e.filter(e=>!a(e)),hiddenImageTokens:om,associatedReadOnlyFilePreviews:hm};',cp360RetryProjection.toString()+'\n'+projection+' cp360RetryProjection(e,t,a);');
  edit('he=!l?.visible&&!W&&!fe&&!H.length&&!ae.length','he=!V.cherryRetryTail&&!l?.visible&&!W&&!fe&&!H.length&&!ae.length');
  edit('be=(he||ye)&&n&&(0,$.jsx)(Nt,','be=!V.cherryRetryTail&&(he||ye)&&n&&(0,$.jsx)(Nt,');
  // Keep the tail outside AnimatePresence so withdrawing a draft is immediate.
  edit('ids:_e,placeholder:be,children:xe}', 'ids:_e,placeholder:be,children:(0,$.jsxs)($.Fragment,{children:[xe,V.cherryRetryTail?.map(entry=>Um(entry,a,false,de))]})}');
  return s;
}
function apply(ctx){
  if(!line||!metadata)throw Error('Missing Plus retry UI or progress schema');
  preferences(ctx);
  ctx.change(ctx.find('out/main/AgentSessionMessageService-','y.literal(`retrying`)'),'重试事件',schema);
  ctx.change(ctx.find(assets+'uiParts-','t(`retrying`)'),'重试事件',(s,once)=>schema(s,once,true));
  ctx.change(ctx.find(assets+'general-','setting-general-retry-enabled'),'通用设置',general);
  ctx.change(ctx.find(assets+'MessageContent-','chat.retry-status-block'),'重试进度与流式预览',content);
}
module.exports={apply};
