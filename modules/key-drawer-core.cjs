'use strict';
// Shared key-management hook. Kept separate from versioned renderer bindings.
function useCherryKeyDrawer({providerId,open,apiKeys,editingId,draft,saving,persist,refetch,metadata,cherryManageKeys,cherrySetEnabled,cherryImportKeys}){
  const {createElement:h,useState,useMemo,useRef,useLayoutEffect,useEffect}=import_react;
  const [rows]=useCherryHealthPref('chat.retry.local_health_v2',{optimistic:false});
  const [automatic,setAuto]=useCherryHealthPref('chat.retry.local_auto_pause_v2');
  const [marks]=useCherryHealthPref('chat.retry.local_start_marks_v1');
  const [notes]=useCherryHealthPref('chat.retry.local_auth_notes_v1');
  const [balanceProviders]=useCherryHealthPref('chat.retry.local_balance_notice_only_v1');
  const [balanceNotes]=useCherryHealthPref('chat.retry.local_balance_notices_v1');
  const balanceOnly=Array.isArray(balanceProviders)&&balanceProviders.includes(providerId);
  const [tab,setTab]=useState('all'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
  const [healthyOnly,setHealthyOnly]=useState(false),[panel,setPanel]=useState(''),[notice,setNotice]=useState('');
  const listNode=useRef(null),showingOnly=useRef(false),lastMatch=useRef(null);
  const importing=open&&panel==='import',pageSize=32;
  useLayoutEffect(()=>{
    setPanel('');setNotice('');setTab('all');setQuery('');setPage(0);setHealthyOnly(false);
    showingOnly.current=false;lastMatch.current=null;
  },[open,providerId]);
  const state=useMemo(()=>{
    const s=keyOverview(providerId,apiKeys,rows);
    s.index=cherryKeySearchIndex(s,providerId,marks,notes,balanceNotes);
    return s;
  },[providerId,apiKeys,rows,marks,notes,balanceNotes]);
  // A backend health write bypasses the drawer's own mutation cache.
  const refreshed=useRef(null);
  useEffect(()=>{
    if(!open){refreshed.current=null;return}
    if(saving||!refetch)return;
    const stale=state.active.filter(entry=>state.flags.get(entry.id)?.action==='paused');
    if(!stale.length){refreshed.current=null;return}
    const stamp=JSON.stringify([providerId,...stale.map(entry=>[entry.id,state.flags.get(entry.id).at])]);
    if(refreshed.current===stamp)return;
    refreshed.current=stamp;
    const failed=()=>{if(refreshed.current===stamp)refreshed.current=null};
    try{refetch()?.catch?.(failed)}catch{failed()}
  },[open,providerId,saving,state,refetch]);
  const {filtered,needle,pending,histories,issues}=useMemo(()=>cherryKeySelection(state,tab,query,editingId,healthyOnly),[state,tab,query,editingId,healthyOnly]);
  const matched=filtered.length,editIndex=editingId?filtered.findIndex(entry=>entry.id===editingId):-1;
  const currentPage=editIndex>=0?Math.floor(editIndex/pageSize):Math.max(0,Math.min(page,Math.ceil(matched/pageSize)-1));
  useLayoutEffect(()=>{if(page!==currentPage)setPage(currentPage)},[page,currentPage]);
  const adding=!!draft?.isNew;
  const visibleKeys=useMemo(()=>open&&!importing&&!adding?filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize):[],[open,importing,adding,filtered,currentPage]);
  const selection=useCherrySelection({providerId,open,panel,tab,query,healthyOnly,filtered,visibleKeys,state});
  const actions=useCherryKeyActions({providerId,open,state,rows,persist,cherryManageKeys,cherrySetEnabled,metadata,filtered,refetch,pending,histories,issues,matched,selection,
    afterSwitch:action=>{
      setPanel('');setNotice('');showingOnly.current=action==='only';
      if(action==='only'||action==='restore'){setQuery('');setTab(action==='only'?'on':'all');setPage(0);setHealthyOnly(false)}
    }});
  const {review,clearHistory,switches}=actions;
  const resetNotice=()=>{setNotice('');actions.resetNotice()};
  const picker=useCherryKeyPicker({providerId,open,state,persist,refetch,resetNotice,setNotice});
  const select=v=>{showingOnly.current=false;resetNotice();picker.expand(null);setTab(v);setPage(0);setHealthyOnly(false)};
  const search=v=>{if(showingOnly.current&&v&&tab==='on'&&!selection.active)select('all');resetNotice();picker.expand(null);setQuery(v);setPage(0)};
  const filterHealthy=()=>{select('all');setHealthyOnly(!healthyOnly)};
  const resetFilters=()=>{select('all');search('')};
  const locate=()=>{const id=state.index.last,n=state.ordinals.get(id);if(n){select('all');search('#'+n);setPanel('');picker.expand(id)}};
  const numberMatch=/^#\d+$/.test(needle)?filtered[0]?.id:null;
  useLayoutEffect(()=>{const node=listNode.current?.querySelector?.('[data-slot=scroll-area-viewport]');if(node)node.scrollTop=0},[open,needle,tab,healthyOnly,currentPage]);
  useLayoutEffect(()=>{
    const prev=lastMatch.current;lastMatch.current={needle,id:numberMatch};
    if(prev?.needle===needle&&prev.id&&numberMatch&&numberMatch!==prev.id){setQuery('');picker.expand(null);setPage(0)}
  },[needle,numberMatch]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4200);return ()=>clearTimeout(timer)},[notice]);
  useLayoutEffect(()=>{
    if(review||draft)picker.expand(null);
    if(review?.kind==='switch')listNode.current?.parentElement?.querySelector?.('[data-cherry-switch-review]')?.scrollIntoView?.({block:'nearest'});
  },[review,!!draft]);
  const toolbar=importing?h(CherryImportKeys,{key:providerId,providerId,entries:apiKeys,submit:cherryImportKeys,persist,busy:saving,close:()=>setPanel(''),
    complete:msg=>{setPanel('');resetFilters();setNotice(msg)}}):h(KeyHealthTools,{state,tab,select,query,search,selection,locate,resetFilters,balanceOnly,
    disabled:saving||!!draft,automatic,setAuto,pending,histories,issues,matched,healthyOnly,filterHealthy,...actions,panel,notice,
    mode:id=>{resetNotice();picker.expand(null);setPanel(id)}});
  const pages=!importing&&!draft?.isNew&&h(CherryKeyPages,{count:matched,page:currentPage,size:pageSize,go:n=>{setPage(n);picker.expand(null)},disabled:saving||!!draft||!!review});
  const empty=apiKeys.length&&!matched&&!draft?h('div',{role:'status',className:'px-4 py-6 text-center text-muted-foreground text-sm'},
    tab==='issues'&&!needle?'暂无异常密钥':tab==='history'&&!needle?'暂无历史异常':'无匹配密钥'):null;
  const maxHeight=review?'min(48vh, max(116px, calc(100vh - 496px)))':panel==='manage'||panel==='pick'?'min(52vh, max(124px, calc(100vh - 472px)))':'min(60vh, max(132px, calc(100vh - 394px)))';
  function rowStyle(entry){
    const issue=state.index.byId.get(entry.id).issue;
    return {paddingBlock:9,paddingInline:12,...(issue?{background:'color-mix(in srgb, var(--destructive, #dc2626) 3%, transparent)',boxShadow:'inset 2px 0 var(--destructive, #dc2626)'}:{})};
  }
  function row(entry){
    const {ordinal,rank,flag,note,balance}=state.index.byId.get(entry.id);
    const disabled=saving||!!review,pick=selection.active?()=>selection.toggle(entry):undefined;
    return {pick,
      prefix:h(import_react.Fragment,null,
        pick?h('input',{type:'checkbox',checked:selection.has(entry),disabled,'aria-label':'选择密钥 #'+ordinal,onChange:pick,style:{width:16,height:16,cursor:'pointer',accentColor:'var(--primary)'}}):null,
        h(CherryKeyNumber,{entry,picker,ordinal,disabled:disabled||!!draft||!!pick})),
      only:!pick&&h(CherryOnlyKey,{entry,ordinal,switches,disabled:disabled||!!draft}),
      details:h(import_react.Fragment,null,
        flag?h(KeyHealthFlag,{flag,entry,disabled,onClear:draft||pick?undefined:()=>clearHistory(entry)}):null,
        balance?h(CherryBalanceNotice,{notice:balance}):null,
        flag||note?h(CherryKeyEvidence,{flag,note,rank,ordinal}):null,
        picker.expanded===entry.id?h('div',{style:{flex:'1 0 100%',minWidth:0}},h(CherryKeyChoice,{entry,ordinal,health:flag,picker,rank,disabled:disabled||!!draft})):null)};
  }
  return {enabled:state.enabled,visibleKeys,importing,toolbar,pages,empty,listNode,maxHeight,review,selection,rowStyle,row,listKey:tab+':'+currentPage+':'+healthyOnly+':'+!!draft?.isNew};
}
module.exports={useCherryKeyDrawer};
