'use strict';
// Standalone functions serialized into both the test and installed drawer.
function KeyHealthTools({state,tab,select,query,search,panel,notice,mode,locate,resetFilters,disabled:busy,automatic,setAuto,balanceOnly,setBalanceNotice,
  pending,histories,issues,pause,deleteIssues,selection,switches,deletePicked,clearAllHistory,review,cancelReview,confirmReview,report,progress,matched,healthyOnly,filterHealthy}){
  const h=import_react.createElement, disabled=busy||!!review||!!progress,picked=review?.kind==='picked',remove=picked||review?.kind==='delete';
  const red='var(--destructive, #dc2626)',amber='var(--warning-subtle-foreground, #a16207)';
  const muted='text-muted-foreground', issueCount=state.bad.length-state.history.length;
  const tabs=[['all','全部',state.items.length],['on','已启用',state.enabled],['off','已停用',state.items.length-state.enabled],['issues','异常',issueCount],['history','历史',state.history.length]];
  const row={display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',minWidth:0};
  const button={height:30,fontSize:12,paddingInline:6,minWidth:0,gap:3};
  const icon=(tag,size=14)=>h(tag,{size,'aria-hidden':true,style:{flexShrink:0}});
  const hint=report||notice,manage=panel==='manage'||selection.active,authCount=state.index.records.length;
  const filtering=!!query||tab!=='all'||healthyOnly;
  const compact={fontSize:11,padding:'3px 7px',borderRadius:6,lineHeight:'17px',whiteSpace:'nowrap'};
  const total=matched>32?'跨全部分页':'当前筛选',whole=state.items.length?'全部密钥 · '+state.items.length+' 把':'暂无密钥';
  return h('section',{'aria-label':'密钥管理工具','aria-busy':!!progress,style:{display:'grid',gap:9,minWidth:0,fontSize:12,lineHeight:'18px',fontVariantNumeric:'tabular-nums'}},
    h('div',{style:{...row,justifyContent:'space-between'}},
      h('div',{style:row},
        h(Button,{type:'button',size:'sm',variant:'outline',disabled:disabled||selection.active,style:button,onClick:()=>mode('import')},icon(Plus),'一键导入'),
        h(Button,{type:'button',size:'sm',variant:manage?'secondary':'outline',disabled,style:button,'aria-expanded':manage,onClick:()=>mode(manage?'':'manage')},'更多管理',icon(manage?ChevronDown:ChevronRight,13))),
      h('div',{style:{...row,gap:3,marginLeft:'auto'}},h('span',{className:muted},'全局自动停用'),
        h(HelpTooltip,{content:'确认账户未启用、暂停或封禁后停用对应密钥。明确余额不足且有可用备用密钥时也会停用，除非该服务商已选“仅提醒”。普通 401 只提示，凭证无效需 1 小时内 3 次独立失败。'}),
        h(Switch,{size:'xs',checked:automatic===true,'aria-label':'自动停用故障密钥',disabled,onCheckedChange:v=>void setAuto(v).catch(()=>toast.error('设置未保存'))}))),
    !review&&!progress?h('div',{role:'group','aria-label':'当前服务商 · 全部 API 密钥一键启用或关闭',className:'rounded-md border border-border/70 bg-muted/20',style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6,flexWrap:'wrap',padding:'7px 9px'}},
      h('div',{style:{display:'grid',gap:1}},h('strong',{style:{fontSize:12}},'全部密钥 · '+state.items.length+' 把'),h('span',{className:muted,style:{fontSize:11}},'异常标红项启用时自动跳过 · 一次保存')),
      h('div',{style:{...row,gap:5}},
        h(Button,{type:'button',size:'sm',variant:'outline','aria-label':'一键启用当前服务商全部可用密钥',title:'一次事务启用本服务商所有可用密钥；红标异常项会跳过',disabled:disabled||selection.active||!switches.ready||!switches.allSafe||!switches.allOn,style:{...button,color:'var(--primary)',fontWeight:600},onClick:()=>switches.beginAll('on')},'一键启用全部'),
        h(Button,{type:'button',size:'sm',variant:'outline','aria-label':'一键关闭当前服务商所有已启用密钥',title:'一次事务关闭本服务商全部已启用密钥；将逐步确认是否关闭到零把',disabled:disabled||selection.active||!switches.ready||!switches.allSafe||!switches.allOff,style:{...button,color:'var(--destructive)'},onClick:()=>switches.beginAll('off')},'一键关闭全部'))):null,
    !review&&!progress?h('div',{role:'group','aria-label':'当前服务商的余额策略',style:{...row,justifyContent:'space-between',gap:4,padding:'6px 8px'},className:'rounded-md border border-border'},
      h('div',{style:{...row,gap:4}},h('span',{style:{fontWeight:550}},'余额不足仅提醒'),
        h(HelpTooltip,{content:'只对当前服务商生效。开启后，新的余额不足提示不再标红或自动停用，不加入异常批处理。原有停用状态不变，认证、权限和计费限制仍按原规则处理。'})),
      h('div',{style:{...row,gap:5}},h('span',{className:muted,style:{fontSize:11}},'仅此服务商'),
        h(Switch,{size:'xs',checked:balanceOnly,'aria-label':'仅此服务商余额不足只提醒',disabled:disabled||selection.active,onCheckedChange:setBalanceNotice})),
      (state.index.balances.size||tab==='balance'||state.index.balanceOff||tab==='balance-off')?h('div',{style:{...row,flex:'1 0 100%',gap:4}},
        state.index.balances.size||tab==='balance'?h('button',{type:'button',disabled,'aria-pressed':tab==='balance',className:'rounded-md hover:bg-accent',style:{...compact,background:tab==='balance'?'var(--accent)':'var(--muted)'},onClick:()=>{resetFilters();select(tab==='balance'?'all':'balance')}},'余额待核实 '+state.index.balances.size):null,
        state.index.balanceOff||tab==='balance-off'?h('button',{type:'button',disabled,'aria-pressed':tab==='balance-off',title:'查看余额异常且已停用的密钥；核实后可手动开启单项开关',className:'rounded-md hover:bg-accent',style:{...compact,background:tab==='balance-off'?'var(--accent)':'var(--muted)'},onClick:()=>{resetFilters();select(tab==='balance-off'?'all':'balance-off')}},'余额异常已停用 '+state.index.balanceOff):null):null):null,
    h('div',{'aria-label':'密钥筛选',role:'group',className:'rounded-lg bg-muted/50',style:{...row,padding:3,gap:2,display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))'}},
      tabs.map(([id,title,n])=>h('button',{type:'button',key:id,'aria-pressed':id===tab,onClick:()=>select(id),disabled,
        className:'rounded-md hover:bg-accent text-muted-foreground disabled:opacity-60',style:{...row,flexDirection:'column',justifyContent:'center',gap:0,padding:'3px 1px',fontSize:12,whiteSpace:'nowrap',cursor:disabled?'default':'pointer',
          background:id===tab?'var(--background)':undefined,boxShadow:id===tab?'0 1px 3px #00000015':undefined,fontWeight:id===tab?600:400,color:id===tab?'var(--foreground)':undefined}},
        title+' ',h('span',{style:{fontSize:11,fontWeight:600,color:id==='issues'&&n?red:id==='history'&&n?amber:'inherit'}},n)))),
    h('div',{style:{position:'relative',minWidth:0}},
      h(Search,{size:14,className:muted,style:{position:'absolute',top:9,left:10,pointerEvents:'none',zIndex:1}}),
      h(Input,{type:'search',value:query,disabled,autoComplete:'off',spellCheck:false,maxLength:64,style:{height:32,paddingLeft:31,fontSize:12,width:'100%'},
        placeholder:'备注、尾号、#5、#10-20 或 @池位','aria-label':'搜索密钥、编号或故障原因',onChange:e=>search(e.target.value),
        onKeyDown:e=>{if(e.key==='Escape'&&query&&!e.nativeEvent?.isComposing){e.preventDefault();e.stopPropagation();search('')}}})),
    !review&&!progress?h('div',{style:{...row,gap:4}},
      h('div',{style:{flex:'1 1 auto'}},h(CherryRouteSummary,{state,disabled,healthyOnly,filterHealthy,locate,selection})),
      authCount||tab==='auth'?h('button',{type:'button','aria-pressed':tab==='auth',className:'hover:bg-accent',style:{...compact,fontWeight:550,background:tab==='auth'?'var(--accent)':'var(--muted)'},disabled,onClick:()=>{resetFilters();select(tab==='auth'?'all':'auth')}},'401 · '+authCount):null):null,
    filtering&&!review&&!progress?h('div',{style:{...row,justifyContent:'space-between',fontSize:11},className:muted},
      h('span',{'aria-live':'polite'},'匹配 '+matched+' / '+state.items.length+' 把'+(matched===0?' · 可清除筛选重新查找':'')),
      h('button',{type:'button',disabled,onClick:resetFilters,style:compact,className:'text-foreground hover:bg-accent'},'清除筛选')):null,
    !disabled&&!selection.active&&switches.restoreCount!=null?h('div',{style:{...row,justifyContent:'space-between',padding:'5px 8px',fontSize:11},className:'rounded-md bg-muted/50'},
      h('span',{className:muted},'重启前可恢复'+(switches.restoreSkipped?' · 跳过异常 '+switches.restoreSkipped+' 把':'')),
      h('button',{type:'button',title:'这里恢复的是上次批量操作前的组合，手动改动列表后失效。',onClick:()=>switches.begin('restore'),className:'rounded-md text-foreground hover:bg-accent',style:{fontSize:12,padding:'2px 3px',fontWeight:550,textDecoration:'underline',textUnderlineOffset:3}},switches.restoreCount?'恢复之前 '+switches.restoreCount+' 把':'恢复为全部停用')):null,
    progress?h('div',{role:'status',className:'rounded-lg bg-muted/50 text-muted-foreground',style:{...row,padding:'9px 10px'}},
      h('span',{'aria-hidden':true,className:'animate-spin rounded-full',style:{width:12,height:12,border:'2px solid currentColor',borderRightColor:'transparent'}}),progress)
      :review?.kind==='switch'?h(CherrySwitchReview,{review,cancel:cancelReview,confirm:confirmReview,busy})
      :review?h('div',{role:'group','aria-label':picked?'确认删除所选密钥':remove?'确认删除异常密钥':'确认清除历史',className:'rounded-lg border border-border',
        style:{display:'grid',gap:7,padding:'10px 11px',borderColor:remove?'color-mix(in srgb, '+red+' 28%, transparent)':undefined,background:remove?'color-mix(in srgb, '+red+' 4%, transparent)':undefined}},
        h('div',{role:'alert'},h('strong',{style:{display:'block',color:remove?red:undefined,marginBottom:3}},picked?'永久删除所选 '+review.count+' 把密钥？':remove?'永久删除 '+review.count+' 把异常密钥？':'清除 '+review.count+' 条历史记录？'),
          h('span',{className:muted},picked?'含未标红 '+review.nonRed+' 把，仍启用 '+(review.count-review.off)+' 把。将删除所有分页中勾选的密钥，已变化的项目会跳过。无法撤销。':remove
            ?'本服务商 · 当前筛选'+(review.multi?'（所有分页）':'')+' · 含已停用 '+review.off+' 把。正常、历史和已变化的密钥不会删除。此操作无法撤销。'
            :'只清除当前筛选'+(review.multi?'所有分页':'')+'的历史，不删除密钥，不改变开关。已变化的记录会保留。')),
        h('div',{style:{...row,justifyContent:'flex-end'}},
          h(Button,{type:'button',size:'sm',style:button,variant:'outline',disabled:busy,onClick:cancelReview},'取消'),
          h(Button,{type:'button',size:'sm',style:button,variant:remove?'destructive':'default',disabled:busy,onClick:confirmReview},remove?'确认删除 '+review.count+' 把':'确认清除历史')))
      :selection.active?h(CherryPickedTools,{selection,switches,matched,disabled,deletePicked,mode}):manage?h('div',{className:'rounded-lg border border-border bg-muted/30',style:{display:'grid',gap:7,padding:'8px 10px'}},
        h('div',{className:muted,style:{...row,justifyContent:'space-between'}},
          h('span',null,(filtering?'匹配 ':'共 ')+matched+' 把'+(matched>32?' · 含所有分页':'')),
          h(Button,{size:'sm',variant:'outline',type:'button',disabled:disabled||!matched,onClick:()=>mode('pick'),style:button},'多选管理')),
        h(CherrySwitchButtons,{switches,disabled,selection,filtering}),
        !switches.ready&&state.items.length?h('span',{className:muted},state.items.length>10000?'列表超过 10,000 把，批量启停不可用。':'暂时无法核对列表，请重新打开。'):null,
        !!issues.length&&h('span',{className:muted,style:{fontSize:11}},'异常 '+issues.length+' 把 · 批量启用时跳过红标'),
        (issues.length||histories.length)?h('div',{style:{...row,gap:4}},
          pending.length?h(Button,{size:'sm',variant:'outline',type:'button',disabled,onClick:pause,title:'停用'+total+'中仍启用的异常密钥',style:button},'停用异常 '+pending.length):null,
          histories.length?h(Button,{size:'sm',variant:'outline',type:'button',disabled,onClick:clearAllHistory,title:'只清除历史标记，不删除密钥',style:button},'清除历史 '+histories.length):null,
          issues.length?h(Button,{size:'sm',variant:'outline',type:'button',disabled,onClick:deleteIssues,title:'删除'+total+'的异常密钥，含异常已停用项',style:{...button,color:red,marginLeft:'auto',borderColor:'color-mix(in srgb, '+red+' 32%, transparent)'}},'删除异常 '+issues.length):null):null):null,
    !progress&&!review&&hint?h('div',{role:'status','aria-live':'polite',className:muted,style:{fontSize:12,overflowWrap:'anywhere'}},hint):null);
}
function CherryKeyPages({count,page,size,go,disabled}){
  const h=import_react.createElement;
  if(count<=size)return h('span',{className:'text-xs text-muted-foreground',title:'已发送的请求不受影响。下次取用时按最新设置选择密钥。'},'新请求即时生效');
  const pageButton=(back,enabled)=>h('button',{type:'button',disabled:!enabled||disabled,'aria-label':back?'上一页':'下一页',
    className:'inline-flex items-center justify-center rounded-md hover:bg-accent disabled:opacity-35',
    onClick:()=>go(back?page-1:page+1),style:{width:28,height:26,cursor:enabled&&!disabled?'pointer':'default'}},
    h(ChevronRight,{size:14,style:{transform:back?'rotate(180deg)':undefined},'aria-hidden':true}));
  return h('nav',{'aria-label':'密钥分页',className:'flex items-center justify-between text-xs text-muted-foreground',
    style:{display:'flex',alignItems:'center',justifyContent:'flex-end',gap:4,fontVariantNumeric:'tabular-nums'},title:'当前筛选共 '+count+' 把 · 新请求即时生效'},
    h('div',{style:{display:'flex',gap:4,alignItems:'center'}},pageButton(true,page>0),
      h('span',{'aria-live':'polite'},(page+1)+' / '+Math.ceil(count/size)+' 页'),pageButton(false,(page+1)*size<count)));
}
module.exports={KeyHealthTools,CherryKeyPages};
