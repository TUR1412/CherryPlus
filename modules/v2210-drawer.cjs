'use strict';
// Renderer bindings for the pinned Windows 2.2.10 chunks. Keep the native key
// editor, persistence lock, mutations, request form and provider list intact.
const controls=require('./key-controls.cjs');
const protocols=require('./protocols.cjs');
const {changeBatchView,changeKeyMutations}=require('./key-batch.cjs');

// Translate the five edits from key-batch, not the SWR implementation. In _(),
// e is the original provider id; S/u/g/y are the native PUT/POST/DELETE/PATCH
// triggers. Qualify key operations because g is also used by createProvider.
function mutations(input,once){
  const bindings=[
    [': (0, import_react.useCallback)(async ',':(0,l.useCallback)(async'],
    ['(key, label) => {','(t,n)=>{'],['(keyId) => {',' t=>{'],
    ['(keyId, cherryCheck) => {','(t,cherryCheck)=>{'],
    ['(keyId, updates) => {','(t,n)=>{'],['(keyId, updates, cherryCheck) => {','(t,n,cherryCheck)=>{'],
    ['params:{providerId}','params:{providerId:e}'],['replaceApiKeysTrigger','S'],
    ['addApiKeyTrigger','u'],['deleteApiKeyTrigger','g'],['updateApiKeyTrigger','y']
  ];
  const adapt=fragment=>bindings.reduce((str,[from,to])=>str.replaceAll(from,to),fragment);
  return changeKeyMutations(input,(s,from,to)=>{
    const suffix=from.startsWith('await ')?'params:{providerId:e,keyId:t}':'';
    return once(s,adapt(from)+suffix,adapt(to)+suffix);
  });
}

// Executed as a hook inside the stock drawer. Only the current page mounts
// display rows. A draft keeps its position when a background refresh reorders it.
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
  const {filtered,needle,pending,histories,issues}=useMemo(()=>cherryKeySelection(state,tab,query,editingId,healthyOnly),[state,tab,query,editingId,healthyOnly]);
  const matched=filtered.length,editIndex=editingId?filtered.findIndex(entry=>entry.id===editingId):-1;
  const currentPage=editIndex>=0?Math.floor(editIndex/pageSize):Math.max(0,Math.min(page,Math.ceil(matched/pageSize)-1));
  useLayoutEffect(()=>{if(page!==currentPage)setPage(currentPage)},[page,currentPage]);
  const visibleKeys=open&&!importing&&!draft?.isNew?filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize):[];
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
  useLayoutEffect(()=>{const node=listNode.current?.querySelector?.('[data-slot=scroll-area-viewport]');if(node)node.scrollTop=0},[needle]);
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

// Keep endpoint choices inside the native drawer's scroll area, not a nested
// portal. The existing add handler owns form state, validation and persistence.
function CherryEndpointChooser({providerId,open,setOpen,types,add,t}){
  const h=import_react.createElement,id='endpoint-options-'+providerId,label=t('settings.provider.more_endpoints.add');
  return h('div',{className:'space-y-1.5',onKeyDown:e=>{
    if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);e.currentTarget.querySelector('button')?.focus()}
  }},h(Button,{type:'button',variant:'ghost',className:Je.addRowButton,'aria-expanded':open,'aria-controls':open?id:undefined,onClick:()=>setOpen(v=>!v)},
    h(Plus,{className:'size-2.5 shrink-0','aria-hidden':true,style:{transform:open?'rotate(45deg)':undefined}}),h('span',null,label)),
  open&&h('div',{id,role:'group','aria-label':label,className:'rounded-lg border border-border p-1',style:{display:'grid',gap:2}},
    types.map(type=>h(Button,{key:type,type:'button',variant:'ghost',size:'sm',className:'w-full justify-start text-xs',
      onClick:()=>{add(type);requestAnimationFrame(()=>document.getElementById('provider-request-config-endpoint-'+type)?.focus())}},
      type===ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS?'OpenAI Chat Completions':t(Ar[type])))));
}

const definitions=group=>Object.values(group).map(fn=>fn.toString()).join('\n');
function settings(s,once){
  const edit=(from,to)=>{s=once(s,from,to)};
  // Bind shared helpers at module scope: e.g. the provider list itself shadows
  // Se and B, while the native drawer shadows o. Qr masks even short values.
  const list='function In({selectedProviderId:e,filterModeHint:t,onSelectProvider:n,onCustomProviderCreated:r}){';
  const aliases=`import {n as useCherryHealthPref} from "./usePreference-b8kRf4oN.js";
const import_react=X,Button=I,Input=_e,Switch=At,Tooltip=q,HelpTooltip=Nt,toast=R,
  Plus=Ge,ChevronRight=at,ChevronDown=Yt,Search=Ct,maskStoredApiKey=Qr,
  dataApiService=o,useProviderActions=p,useInvalidateCache=ie,ProviderSettingsDrawer=Vt,
  providerListClasses=H,ENDPOINT_TYPE=B,getProviderHostTopology=Ae,validateApiHost=z,
  isLoginBasedProvider=Le,isCherryAIProvider=Ne,isProviderSettingsListVisibleProvider=re,getFancyProviderName=Se;`;
  edit(list,[aliases,definitions(protocols),CherryEndpointChooser.toString(),list].join('\n'));
  edit('className:H.addFooter,children:Se}',
    'className:H.addFooter,children:(0,Q.jsxs)(`div`,{style:{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:6},children:[Se,(0,Q.jsx)(CherryProtocolBatch,{providers:a,disabled:v})]})}');
  edit('o=Ar[e],s=o?r(o):n?r(`settings.provider.api_host`):e,',
    'o=Ar[e],s=e===B.OPENAI_CHAT_COMPLETIONS?"OpenAI Chat Completions":o?r(o):n?r(`settings.provider.api_host`):e,');
  const start=s.indexOf('ne.length>0&&(0,Q.jsxs)(gt,{open:C,onOpenChange:T,'),stop=s.indexOf(',(0,Q.jsx)(wr,{value:_,invalidField:y,',start);
  if(start<0||stop<=start||stop-start>800||!s.slice(start,stop).includes('onSelect:()=>re(e)'))throw Error('Unexpected endpoint picker');
  edit(s.slice(start,stop),'ne.length>0&&(0,Q.jsx)(CherryEndpointChooser,{providerId:e,types:ne,open:C,setOpen:T,add:re,t:r})');

  const drawer='function Yr({providerId:e,open:t,onClose:n}){';
  // Bun formats Function#toString; retain the exact anchor used by changeBatchView.
  const helpers=definitions(controls).replace(/function keyOverview\(p,\s*items,\s*rows\)\s*\{/,'function keyOverview(p,items,rows){');
  edit(drawer,[helpers,useCherryKeyDrawer.toString(),drawer].join('\n'));
  s=changeBatchView(s,once);
  // Remount the SWR reader when the provider changes, so previous data cannot
  // supply a different provider's keys to any drawer action or draft.
  edit('(0,Q.jsx)(Yr,{providerId:e,open:y,onClose:()=>x(!1)})','(0,Q.jsx)(Yr,{providerId:e,open:y,onClose:()=>x(!1)},e)');
  edit('{data:p,isLoading:h}=m(e),','{data:p,isLoading:h,refetch:cherryRefresh}=m(e),');
  edit('children:i(`settings.provider.api_key.label`)}),c.apiKeyWebsite',
    'children:i(`settings.provider.api_key.label`)}),(0,Q.jsx)(KeyHealthLink,{providerId:e,entries:h?[]:E,show:()=>x(!0),refresh:cherryRefresh}),c.apiKeyWebsite');
  edit('{data:i}=m(e),{addApiKey:a,updateApiKey:o,deleteApiKey:s}=h(e)',
    '{data:i,refetch:refreshKeys}=m(e),{addApiKey:a,updateApiKey:o,deleteApiKey:s,cherrySetEnabled,cherryManageKeys,cherryImportKeys}=h(e)');
  edit('let v=c.filter(e=>e.isEnabled).length,y=(0,X.useCallback)', 'let y=(0,X.useCallback)');
  const mount='[y,o]);return(0,Q.jsx)(Vt,{open:t,onClose:n,title:r(`settings.provider.api.key.list.title`)';
  edit(mount,mount.replace('return','const view=useCherryKeyDrawer({providerId:e,open:t,apiKeys:c,editingId:l,draft:d,saving:p,persist:y,refetch:refreshKeys,metadata:i?.cherrySwitch,cherryManageKeys,cherrySetEnabled,cherryImportKeys});return'));
  edit('className:U.summaryMeta,children:[v,` / `,c.length,` `,r(`settings.provider.api_key.enabled_suffix`)]',
    'className:U.summaryMeta,style:{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,flexWrap:"wrap",width:"100%"},children:[(0,Q.jsxs)(`span`,{children:[view.enabled,` / `,c.length,` `,r(`settings.provider.api_key.enabled_suffix`)]}),view.pages]');
  edit('children:[(0,Q.jsx)(`div`,{className:U.listWrap,children:(0,Q.jsxs)(rt,{className:U.listScroller,',
    'children:[view.toolbar,!view.importing&&(0,Q.jsx)(`div`,{className:U.listWrap,ref:view.listNode,children:(0,Q.jsxs)(rt,{className:U.listScroller,style:{maxHeight:view.maxHeight},');
  edit('c.map(e=>(0,Q.jsx)(`div`,{className:U.keyRow,children:',
    'view.empty,view.visibleKeys.map(e=>(0,Q.jsx)(`div`,{className:U.keyRow,style:view.rowStyle(e),children:');
  edit('(0,Q.jsx)(Zr,{entry:e,saving:p,onEdit:', '(0,Q.jsx)(Zr,{entry:e,cherry:view.row(e),saving:p||!!view.review,onEdit:');
  edit('onCancel:C})}):null]})}),(0,Q.jsxs)(I,{className:`w-full`,variant:`secondary`,size:`sm`,disabled:!!d||p,onClick:x,',
    'onCancel:C})}):null]})},view.listKey),!view.importing&&(0,Q.jsxs)(I,{className:`w-full`,variant:`secondary`,size:`sm`,disabled:!!d||p||!!view.review||view.selection.active,onClick:x,');
  edit('function Zr({entry:e,saving:t,onEdit:n,onRemove:r,onToggleEnabled:i}){',
    'function Zr({entry:e,saving:t,onEdit:n,onRemove:r,onToggleEnabled:i,cherry}){');
  edit('className:U.keyDisplayRow,children:[(0,Q.jsxs)(`div`,{className:U.keyTextBlock,',
    'className:U.keyDisplayRow,style:{flexWrap:"wrap",rowGap:5,columnGap:7},children:[cherry.prefix,(0,Q.jsxs)(`div`,{className:U.keyTextBlock,style:{minWidth:80,flex:"1 1 80px"},');
  edit('title:a(`settings.provider.api_key.copy`),className:', 'title:cherry.pick?"切换选择":a(`settings.provider.api_key.copy`),disabled:t,className:');
  edit('onClick:l,children:o===e.key?`••••••••`:o})]}),(0,Q.jsxs)(`div`,{className:U.keyRowActions,children:[',
    'onClick:cherry.pick||l,children:o===e.key?`••••••••`:o})]}),!cherry.pick&&(0,Q.jsxs)(`div`,{className:U.keyRowActions,style:{marginInlineStart:"auto",maxWidth:"100%",flexWrap:"wrap",justifyContent:"flex-end"},children:[cherry.only,');
  edit('checked:e.isEnabled,disabled:t,onCheckedChange:i})]})]})}',
    'checked:e.isEnabled,"aria-label":(e.isEnabled?"停用 ":"启用 ")+Qr(e.key),disabled:t,onCheckedChange:i})]}),cherry.details]})}');
  return s;
}
function apply(ctx){
  const assets='out/renderer/assets/';
  const name=ctx.find(assets+'ProviderSettings-','ProviderApiKeyListDrawer');
  const hook=ctx.find(assets+'useProvider-','isAddingApiKey:');
  ctx.find(assets+'usePreference-b8kRf4oN.js','export{c as n,l as t}');
  ctx.change(hook,'密钥管理操作',mutations);
  ctx.change(name,'密钥与批量协议管理界面',settings);
}
module.exports={apply};
