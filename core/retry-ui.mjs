// Retry settings and live status share the native palette. Only state changes animate.
const retryMotion = `
@keyframes cp-retry-arrive{from{opacity:0;transform:translateY(3px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes cp-retry-reveal{from{opacity:0;transform:translateY(-3px) scale(.99)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes cp-retry-rotate{to{transform:rotate(360deg)}}
[data-cherryplus-retry-card]{animation:cp-retry-arrive 220ms cubic-bezier(.2,1.3,.4,1)}
[data-cherryplus-retry-toggle]{transition:background-color 160ms ease,transform 160ms cubic-bezier(.2,1.4,.4,1)}
[data-cherryplus-retry-toggle]:hover{background:color-mix(in srgb,currentColor 4%,transparent)!important}
[data-cherryplus-retry-toggle]:active{transform:scale(.987)}
[data-cherryplus-retry-toggle]:focus-visible,[data-cherryplus-retry-card] summary:focus-visible{outline:2px solid var(--primary);outline-offset:-3px}
[data-cherryplus-retry-ring]{transform:rotate(-90deg)}
[data-cherryplus-retry-spinner]{display:grid;place-items:center;animation:cp-retry-rotate 1.2s linear infinite}
[data-cherryplus-retry-panel]{animation:cp-retry-reveal 200ms cubic-bezier(.2,1.25,.4,1);transform-origin:top}
[data-cherryplus-retry-chevron]{transition:transform 220ms cubic-bezier(.2,1.4,.4,1)}
[data-cherryplus-retry-card] details[open]>div{animation:cp-retry-reveal 180ms ease-out}
@media(prefers-reduced-motion:reduce){[data-cherryplus-retry-card],[data-cherryplus-retry-card] *,[data-cherryplus-retry-card] *::before,[data-cherryplus-retry-card] *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}[data-cherryplus-retry-toggle]:active{transform:none}}
`;
export function createRetrySettings({React,usePreference,Row,Title,Switch,HelpTooltip}){
  const h=React.createElement;
  return function CherryPlusRetrySettings({language,finite}){
    const [enabled,setEnabled]=usePreference('chat.retry.local_continuous_v1');
    const [minutes,setMinutes]=usePreference('chat.retry.local_idle_minutes_v350');
    const [failed,setFailed]=React.useState(false);
    const zh=/^(zh|auto|system)/i.test(language||globalThis.document?.documentElement.lang||'zh');
    const save=async(set,value)=>{try{setFailed(false);await set(value)}catch{setFailed(true)}};
    const hint=zh?'未知错误默认持续重试，无需逐个添加错误码。手动停止、明确安全或权限拒绝、服务商明确禁止重试、硬性账单限制和工具结果无法确认时停止。遵守服务商冷却。重试可能额外计费。':'Unknown failures retry by default without an error-code allowlist. Stop on user cancellation, explicit safety or permission refusals, provider no-retry instructions, hard billing limits and uncertain tool effects. Honor cooldowns. Retries may incur charges.';
    return h('div',{'data-cherryplus':'retry-settings',className:'space-y-2'},
      h(Row,null,h(Title,null,zh?'无限重试':'Unlimited recovery',h(HelpTooltip,{content:hint})),h(Switch,{checked:enabled===true,'aria-label':zh?'无限重试':'Unlimited recovery',onCheckedChange:v=>void save(setEnabled,v)})),
      enabled===true&&h(Row,null,h(Title,null,zh?'无进展超时':'Idle timeout'),h('select',{value:[1,3,5,10].includes(minutes)?minutes:5,'aria-label':zh?'无进展超时':'Idle timeout',className:'h-8 rounded-lg border border-input bg-background px-2 text-xs',onChange:e=>{const n=Number(e.target.value);if([1,3,5,10].includes(n))void save(setMinutes,n)}},[1,3,5,10].map(n=>h('option',{value:n,key:n},n+(zh?' 分钟':' min'))))),
      enabled!==true&&finite,
      failed&&h('p',{role:'alert',className:'text-xs text-destructive'},zh?'设置未保存，请重试。':'Could not save settings.'));
  };
}
export function createRetryStatus({React,useTranslation,Spinner}){
  const h=React.createElement;
  return function CherryPlusRetryStatus({data={}}){
    useTranslation();
    const [expanded,setExpanded]=React.useState(false),[now,setNow]=React.useState(()=>Date.now());
    const history=Array.isArray(data.cherry?.history)?data.cherry.history.filter(row=>row&&typeof row==='object').slice(-6):[];
    const current=history.at(-1),startedAt=Number.isFinite(current?.startedAt)?current.startedAt:undefined;
    const due=Number.isFinite(current?.at)&&Number.isFinite(current?.wait)?current.at+Math.max(0,current.wait):undefined;
    const active=data.state!=='settled'&&data.state!=='preview';
    React.useEffect(()=>{
      if(!active||!current)return undefined;
      setNow(Date.now());
      const timer=setInterval(()=>setNow(Date.now()),1000);
      return ()=>clearInterval(timer);
    },[active,due,startedAt,current?.n]);
    React.useEffect(()=>{if(!active)setExpanded(false)},[active]);
    if(data.state==='settled')return null;
    if(data.state==='preview')return h('div',{'data-cherryplus':'stream-preview',className:'whitespace-pre-wrap break-words text-sm',role:'status'},data.text);
    const zh=/^(zh|auto|system)/i.test(globalThis.document?.documentElement.lang||'zh-CN');
    const waiting=!!current&&startedAt===undefined,left=waiting&&due!==undefined?Math.max(0,due-now):0;
    const seconds=left>0?Math.ceil(left/1000):0,elapsed=startedAt!==undefined?Math.max(0,Math.floor((now-startedAt)/1000)):0;
    const label=waiting?(seconds?(zh?'等待 '+seconds+' 秒后重试':'Retry in '+seconds+'s'):(zh?'即将再次请求':'Retrying now')):
      startedAt!==undefined?(zh?'请求已发出 · 已等待 '+elapsed+' 秒':'Request sent · waiting '+elapsed+'s'):(zh?'正在准备恢复':'Preparing recovery');
    const recovery=waiting?(current.kind==='cooldown'?(zh?'等待服务商冷却':'Waiting for provider cooldown'):(zh?'正在自动恢复':'Recovering automatically')):
      startedAt!==undefined?(zh?'等待服务商响应':'Waiting for the provider'):(zh?'正在准备恢复':'Preparing recovery');
    const attempt=Number.isSafeInteger(data.attempt)&&data.attempt>0?data.attempt:undefined;
    const attempts=attempt?(zh?'第 '+attempt+' 次尝试':'Attempt '+attempt):'';
    const reason=current?.why==='key-changed'?reasonFor(current,zh):retryPublicText(data.reason)||retryPublicText(current?.error)||reasonFor(current,zh);
    const previous=startedAt!==undefined&&current?.n>0;
    const summary=previous?(zh?'上次失败：':'Previous attempt: ')+reason:reason;
    const visibleReason=summary.length>150?summary.slice(0,147)+'…':summary;
    const r=12,circumference=2*Math.PI*r,progress=waiting&&current?.wait>0?Math.max(0,Math.min(1,left/current.wait)):0;
    const quiet={position:'absolute',width:1,height:1,padding:0,margin:-1,overflow:'hidden',clipPath:'inset(50%)',whiteSpace:'nowrap',border:0};
    return h('section',{'data-ui':'chat.retry-status-block','data-cherryplus':'retry-status','data-cherryplus-retry-card':'','aria-label':zh?'自动恢复状态':'Recovery status',
      'data-phase':waiting?'waiting':startedAt!==undefined?'in-flight':'retrying',
      style:{width:'100%',maxWidth:520,minWidth:0,boxSizing:'border-box',overflow:'hidden',border:'1px solid color-mix(in srgb,var(--foreground) 12%,transparent)',borderRadius:18,background:'color-mix(in srgb,var(--background) 94%,var(--muted))',fontSize:12,lineHeight:1.55,fontVariantNumeric:'tabular-nums'}},
      h('style',{'data-cherryplus-motion':'retry-status'},retryMotion),
      h('span',{role:'status','aria-live':'polite','aria-atomic':true,style:quiet},[summary,recovery,attempts].filter(Boolean).join('。')),
      h('button',{type:'button','data-cherryplus-retry-toggle':'','aria-expanded':expanded,'aria-label':(zh?'自动恢复，':'Recovery, ')+label+(zh?'，':' , ')+(expanded?(zh?'收起详情':'Hide details'):(zh?'展开近期失败和详情':'Show recent failures and details')),
        onClick:()=>setExpanded(value=>!value),style:{display:'grid',gridTemplateColumns:'28px minmax(0,1fr) 24px',alignItems:'center',gap:10,width:'100%',padding:'11px 12px',border:0,borderRadius:17,textAlign:'start',cursor:'pointer',color:'inherit',font:'inherit',background:'transparent'}},
        waiting?h('svg',{'data-cherryplus-retry-ring':'','aria-hidden':true,width:27,height:27,viewBox:'0 0 32 32'},
          h('circle',{cx:16,cy:16,r,fill:'none',stroke:'currentColor',strokeOpacity:.12,strokeWidth:3}),
          h('circle',{cx:16,cy:16,r,fill:'none',stroke:'var(--primary)',strokeWidth:3,strokeLinecap:'round',strokeDasharray:String(circumference),strokeDashoffset:String(circumference*(1-progress)),style:{transition:'stroke-dashoffset 800ms linear'}})):
          h('span',{'data-cherryplus-retry-spinner':'','aria-hidden':true,style:{width:27,height:27,opacity:.8}},h(Spinner,{size:18})),
        h('span',{style:{display:'grid',gap:4,minWidth:0}},
          h('span',{'data-cherryplus-retry-reason':'',className:'text-foreground',style:{fontWeight:600,overflowWrap:'anywhere'}},visibleReason),
          h('span',{style:{display:'flex',gap:'3px 8px',alignItems:'baseline',flexWrap:'wrap'}},
            h('span',{'data-cherryplus-retry-phase':'',style:{color:waiting?'var(--primary)':'var(--muted-foreground)',fontWeight:waiting?550:400}},label),
            attempts?h('span',{className:'text-muted-foreground',style:{fontSize:11}},attempts):null)),
        h('span',{'data-cherryplus-retry-chevron':'','aria-hidden':true,style:{width:24,height:24,display:'grid',placeItems:'center',borderRadius:9,background:'color-mix(in srgb,currentColor 6%,transparent)',fontSize:12,transform:expanded?'rotate(180deg)':'none'}},'⌄')),
      expanded?h('div',{'data-cherryplus-retry-panel':'',style:{padding:'0 12px 11px',display:'grid',gap:9}},
        h('div',{style:{padding:'9px 10px',borderRadius:12,background:'color-mix(in srgb,currentColor 4%,transparent)',overflowWrap:'anywhere'}},
          h('strong',{'data-cherryplus-retry-cause':'',style:{fontSize:11,fontWeight:600}},previous?(zh?'上次失败原因':'Previous failure'):(zh?'等待原因':'Reason for waiting')),
          h('div',{className:'text-muted-foreground',style:{marginTop:3,whiteSpace:'pre-wrap',fontSize:11,maxHeight:180,overflowY:'auto'}},reason),
          h('div',{style:{marginTop:6,fontSize:11,color:'var(--primary)'}},recovery)),
        h('div',null,h('strong',{style:{display:'block',fontSize:11,fontWeight:600,marginBottom:3}},zh?'近期失败':'Recent failures'),
          history.length?h('ol',{'data-cherryplus-retry-history':'',style:{listStyle:'none',margin:0,padding:0}},
            ...history.slice().reverse().map((row,index)=>{
              const detail=row.why==='key-changed'?'':retryPublicText(row.error),n=Number.isSafeInteger(row.n)&&row.n>0?row.n:undefined;
              return h('li',{key:String(row.at)+'-'+index,style:{borderTop:'1px solid color-mix(in srgb,currentColor 9%,transparent)'}},
                h('details',null,
                  h('summary',{style:{cursor:'pointer',padding:'7px 2px',fontSize:11,overflowWrap:'anywhere'}},
                    h('span',{style:{fontWeight:550}},n?(zh?'重试 '+n:'Retry '+n):(zh?'本次等待':'Current wait')),
                    h('span',{style:{marginInlineStart:8}},reasonFor(row,zh)),
                    h('span',{className:'text-muted-foreground',style:{marginInlineStart:8,whiteSpace:'nowrap'}},formatWait(row.wait,zh))),
                  h('div',{className:'text-muted-foreground',style:{margin:'0 0 7px',padding:'6px 9px',borderRadius:9,background:'color-mix(in srgb,currentColor 3%,transparent)',fontSize:11,whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:160,overflowY:'auto'}},detail||reasonFor(row,zh))));
            })):
            h('p',{className:'text-muted-foreground',style:{fontSize:11,margin:0}},zh?'暂无更多失败记录':'No earlier failures recorded'))) :null);
  };
}
function reasonFor(row,zh){
  const labels=zh?{'key-changed':'正在重新准备请求','shared-quota':'额度冷却','tool-route':'工具协议不兼容',empty:'空回复',balance:'余额限制',cpu:'CPU 过载',limited:'请求限流',auth:'认证未通过',timeout:'响应超时',stream:'连接中断',busy:'服务繁忙',capacity:'请求缓冲区已满',server:'上游服务错误',model:'模型不可用',request:'请求失败',retry:'请求暂时中断','tool-input':'工具输入中断'}:{'key-changed':'Preparing the request again','shared-quota':'Quota cooldown','tool-route':'Tool protocol mismatch',empty:'Empty reply',balance:'Balance limit',cpu:'CPU overloaded',limited:'Rate limited',auth:'Authentication failed',timeout:'Timed out',stream:'Disconnected',busy:'Service busy',capacity:'Buffer full',server:'Upstream service error',model:'Model unavailable',request:'Request failed',retry:'Request interrupted','tool-input':'Tool input interrupted'};
  const code=Number.isInteger(row?.http)&&row.http>=100&&row.http<=599?'HTTP '+row.http:'';
  return [labels[row?.why]||labels.retry,code].filter(Boolean).join(' · ');
}
function formatWait(ms,zh){const seconds=Math.max(0,Math.round((Number(ms)||0)/1000));if(seconds<60)return zh?'等待 '+seconds+' 秒':'wait '+seconds+'s';const minute=Math.floor(seconds/60),rest=seconds%60;return zh?'等待 '+minute+' 分'+(rest?' '+rest+' 秒':''):'wait '+minute+'m'+(rest?' '+rest+'s':'')}
