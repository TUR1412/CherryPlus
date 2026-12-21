'use strict';
// This stylesheet is already linked by the 2.2.10 main and child windows.
// Never override a stock component outside an explicit Plus subtree.
const style=String.raw`
/* CherryPlus: settings, local transactions, live recovery */
:is([data-cp360-keys],[data-cp360-protocols],[data-cp360-settings],[data-cp360-retry]){
  --cp-tint:color-mix(in oklab,var(--primary) 8%,var(--background));
  --cp-stroke:color-mix(in oklab,var(--primary) 38%,var(--border));
  --cp-soft:color-mix(in oklab,var(--foreground) 4%,transparent);
  --cp-ease:var(--ease-out,cubic-bezier(.22,1,.36,1));
  min-inline-size:0;max-inline-size:100%;font-variant-numeric:tabular-nums;
}
:is([data-cp360-keys],[data-cp360-protocols]){container-type:inline-size;container-name:cp360-drawer}
:is([data-cp360-keys],[data-cp360-protocols],[data-cp360-settings],[data-cp360-retry]) :where(button,select,input,textarea,summary):focus-visible{
  outline:2px solid var(--ring);outline-offset:2px
}
:is([data-cp360-keys],[data-cp360-protocols],[data-cp360-settings]) :where(input,textarea,select){min-inline-size:0;max-inline-size:100%}
:is([data-cp360-keys],[data-cp360-protocols]) input[type=checkbox]{accent-color:var(--primary);cursor:pointer}
[data-cp360-keys] [aria-label="当前服务商的余额策略"]{background:var(--background-subtle);border-color:var(--border-subtle);border-radius:var(--radius-lg)}
[data-cp360-keys] [aria-label="密钥筛选"]{background:var(--cp-soft);border-radius:var(--radius-lg);align-items:stretch}
[data-cp360-keys] [aria-label="密钥筛选"] button{min-block-size:30px;line-height:1.35;min-inline-size:0;border-radius:var(--radius-md)}
[data-cp360-keys] [aria-label="密钥筛选"] button[aria-pressed=true]{box-shadow:0 1px 2px var(--cp-soft),inset 0 0 0 1px var(--border-subtle)!important}
[data-cp360-keys] [aria-label="密钥分页"]{row-gap:6px;flex-wrap:wrap}
[data-cp360-keys] [aria-label="密钥分页"] button{min-height:26px}
[data-cp360-keys] [aria-label="批量导入 API 密钥"]:focus-within,
[data-cp360-keys] [data-cherry-switch-review]{border-color:var(--cp-stroke)}
[data-cp360-keys] [aria-label="批量导入 API 密钥"] textarea{font-variant-ligatures:none;line-height:1.6;resize:vertical}
[data-cp360-keys] [data-cp360-key-row]:focus-within{box-shadow:inset 2px 0 var(--border-selected)}
[data-cp360-keys] [aria-busy=true]>[role=status]{background-color:var(--cp-tint);color:var(--foreground)}
[data-cp360-protocols] [data-cp360-provider-list]{overscroll-behavior:contain;scrollbar-gutter:stable;scroll-padding-block:6px}
[data-cp360-protocols] [data-cp360-provider-list]>label:has(>input:checked){background:var(--cp-tint);box-shadow:inset 2px 0 var(--border-selected)}
[data-cp360-protocols] [data-cp360-provider-list]>label:focus-within{outline:2px solid var(--ring);outline-offset:-2px}
[data-cp360-protocols] [data-cp360-provider-list]>label>input:focus-visible{outline:0}
[data-cp360-protocols][data-phase=review] > :first-child{border-inline-start:2px solid var(--border-selected);padding-inline-start:10px}
[data-cp360-advanced]>summary{display:flex;align-items:center;gap:8px;width:fit-content;user-select:none;list-style:none;border-radius:var(--radius-md);min-height:30px;padding:3px 8px;margin-inline-start:-8px;color:var(--muted-foreground)}
[data-cp360-advanced]>summary::-webkit-details-marker{display:none}
[data-cp360-advanced]>summary::before{content:"";inline-size:7px;block-size:7px;flex:none;border-block-end:1.5px solid;border-inline-end:1.5px solid;transform:rotate(-45deg);margin-inline:1px 2px}
[data-cp360-advanced][open]>summary{color:var(--foreground);margin-bottom:6px}
[data-cp360-advanced][open]>summary::before{transform:translateY(-1px) rotate(45deg)}
[data-cp360-retry]{isolation:isolate;overflow-wrap:anywhere;border-radius:var(--radius-lg)!important;background:var(--background-subtle)!important;border-color:var(--border)!important;color:var(--foreground)!important}
[data-cp360-retry]>button{border-radius:inherit;text-align:start}
[data-cp360-retry]>button:focus-visible{outline-offset:-2px}
[data-cp360-retry] [data-cp360-part=mode]{color:var(--muted-foreground);background-color:var(--cp-soft)!important}
[data-cp360-retry] [data-cp360-part=action]{display:inline-flex;gap:6px;align-items:center;font-weight:550}
[data-cp360-retry] [data-cp360-part=action]::before{content:"";inline-size:6px;block-size:6px;flex:none;border-radius:50%;background:var(--primary)}
[data-cp360-retry] [data-retry=history]{background:var(--background);border-end-start-radius:inherit;border-end-end-radius:inherit}
[data-cp360-retry] [data-retry-row]{line-height:1.5}
@container cp360-drawer (max-width:365px){
  [data-cp360-keys] [aria-label="密钥筛选"]{grid-template-columns:repeat(3,minmax(0,1fr))!important}
  [data-cp360-keys] [aria-label="密钥管理工具"]>:first-child{flex-wrap:wrap!important;row-gap:8px!important}
  [data-cp360-keys] [aria-label="密钥管理工具"]>:first-child>:last-child{margin-inline-start:0!important}
  [data-cp360-protocols] [data-cp360-provider-list]>:is(label,div){padding-inline:7px!important}
}
@media(hover:hover){
  [data-cp360-advanced]>summary:hover,[data-cp360-retry]>button:hover,
  [data-cp360-protocols] [data-cp360-provider-list]>label:has(>input:enabled:not(:checked)):hover{background-color:var(--cp-soft)!important;color:var(--foreground)}
  [data-cp360-keys] [data-cp360-key-row]:hover{box-shadow:inset 2px 0 var(--border-strong)}
}
@keyframes cp360-in{from{opacity:0;translate:0 3px}to{opacity:1;translate:0 0}}
@keyframes cp360-signal{0%,100%{opacity:.6}50%{opacity:1}}
@media(prefers-reduced-motion:no-preference){
  [data-cp360-keys] :is([aria-label="批量导入 API 密钥"],[data-cherry-switch-review],[aria-label^="确认"],[aria-label="批量切换启用状态"],[role=status]),
  [data-cp360-protocols] > :first-child,[data-cp360-protocols] [data-cp360-provider-list],
  [data-cp360-advanced][open]>:not(summary),[data-cp360-retry],[data-cp360-retry] [data-retry=history]{animation:cp360-in 155ms var(--cp-ease)}
  [data-cp360-retry][data-cp360-phase=waiting] [data-cp360-part=action]::before{animation:cp360-signal 1.5s ease-in-out 3}
  [data-cp360-advanced]>summary::before{transition:transform 150ms var(--cp-ease)}
  [data-cp360-advanced]>summary,[data-cp360-retry]>button,[data-cp360-protocols] [data-cp360-provider-list]>label,
  [data-cp360-keys] :is([data-cp360-key-row],button[aria-pressed],[aria-label="批量导入 API 密钥"]){transition:background-color 130ms var(--cp-ease),color 130ms var(--cp-ease),box-shadow 130ms var(--cp-ease),border-color 130ms var(--cp-ease)}
}
@media(prefers-reduced-motion:reduce){
  [data-cp360-retry] .animate-spin,[data-cp360-retry] [data-cp360-part=action]::before{animation:none!important}
  :is([data-cp360-retry],[data-cp360-settings],[data-cp360-keys],[data-cp360-protocols]) :where(summary,button,label,[role=status]){transition:none!important;animation:none!important}
}
`;
function apply(ctx){
  ctx.change(ctx.find('out/renderer/assets/ProviderSettings-') , '本地管理视图标记',(s,once)=>{
    const mark=(from,to)=>{s=once(s,from,to)};
    mark('className:`space-y-4`,children:[view.toolbar,','className:`space-y-4`,"data-cp360-keys":"",children:[view.toolbar,');
    mark('className:U.keyRow,style:view.rowStyle(e),','className:U.keyRow,"data-cp360-key-row":"",style:view.rowStyle(e),');
    mark("h('div',{style:{...block,gap:12}},", "h('div',{'data-cp360-protocols':'','data-phase':reports?'results':review?'review':'choose',style:{...block,gap:12}},");
    mark("h('div',{className:'rounded-lg border border-border',style:{minWidth:0,maxHeight:review?", "h('div',{'data-cp360-provider-list':'',key:review?'review':'choose',className:'rounded-lg border border-border',style:{minWidth:0,maxHeight:review?");
    return s;
  });
  const file='out/renderer/assets/useWebSearchFallbackNotice-W6-_gNgg.css';
  const end='@keyframes checkbox-icon-in{0%{opacity:0;transform:scale(.75)}to{opacity:1;transform:scale(1)}}';
  ctx.change(file,'设置与重试卡片动效',(s,once)=>once(s,end,end+style));
}
module.exports={apply,style};
