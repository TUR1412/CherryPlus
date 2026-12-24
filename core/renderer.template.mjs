// Stable browser renderer. Shared key helpers are inserted by build-renderer.cjs.
// The installed module receives explicit native dependencies from a version adapter.
const keyManagerMotion=`
@keyframes cherryPlusDropIn{from{opacity:0;transform:translateY(-2px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
[data-cherryplus-key-manager] [data-cherryplus-key-row]{border-radius:12px;transition:background-color 150ms ease,box-shadow 150ms ease,border-color 150ms ease}
[data-cherryplus-key-manager] [data-cherryplus-key-row]:focus-within{background-color:color-mix(in srgb,var(--primary) 4%,transparent)}
[data-cherryplus-key-manager] [data-cherry-switch-review],[data-cherryplus-key-manager] [role=alert],[data-cherryplus-key-manager] details[open]>div{animation:cherryPlusDropIn 220ms cubic-bezier(.2,1.25,.4,1);transform-origin:top}
[data-cherryplus-key-manager] button{transition:background-color 140ms ease,transform 180ms cubic-bezier(.2,1.4,.4,1)}
[data-cherryplus-key-manager] button:active:not(:disabled){transform:scale(.975)}
[data-cherryplus-key-manager] button:focus-visible,[data-cherryplus-key-manager] summary:focus-visible,[data-cherryplus-key-manager] input:focus-visible,[data-cherryplus-key-manager] textarea:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
[data-cherryplus-key-manager] [data-cherryplus-key-dropzone]:focus-within{outline:2px solid var(--primary);outline-offset:2px}
@media(prefers-reduced-motion:reduce){[data-cherryplus-key-manager] *,[data-cherryplus-key-manager] *::before,[data-cherryplus-key-manager] *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;transform:none!important}}
`;
export function createKeyManager(host){
  const import_react=host.React;
  if(!import_react?.createElement||typeof host.usePreference!=='function'||typeof host.useProviderApiKeys!=='function'||typeof host.useMutation!=='function')throw Error('CherryPlus key-management host is incomplete');
  const {createElement:h,useState,useRef,useMemo,useCallback,useEffect,useLayoutEffect}=import_react;
  const {Button,Input,Switch,Tooltip,HelpTooltip,toast,dataApiService,useTranslation,useCopyToClipboard}=host;
  const {Plus,ChevronRight,ChevronDown,Search,Copy,Check,PenLine,Trash2}=host.icons;
  const useCherryHealthPref=host.usePreference;
  const maskStoredApiKey=host.maskStoredApiKey??(key=>typeof key==='string'&&key.length>8?key.slice(0,2)+'****'+key.slice(-4):'••••••••');
  const classes=host.keyClasses??{};
  const window={api:{preference:{
    get:key=>globalThis.window.api.preference.get(key),
    set:(key,value)=>value?.cherryHistory==='clear'||value?.cherryBalance==='set'
      ?dataApiService.put('/providers/'+encodeURIComponent(value.providerId)+'/api-keys',{body:{cherryPreference:{key,value}}})
      :globalThis.window.api.preference.set(key,value)
  }}};
  /* CHERRY_SHARED_KEY_FUNCTIONS */

  function useKeyMutations(providerId){
    const native=host.useProviderMutations(providerId);
    const refresh=useMemo(()=>['/providers','/providers/'+providerId,'/providers/'+providerId+'/*'],[providerId]);
    const {trigger:post}=host.useMutation('POST','/providers/:providerId/api-keys',{refresh});
    const {trigger:put}=host.useMutation('PUT','/providers/:providerId/api-keys',{refresh});
    const cherryImportKeys=useCallback((keys,enable)=>post({params:{providerId},body:{cherryAppendKeys:keys,enable}}),[post,providerId]);
    const cherryManageKeys=useCallback(payload=>put({params:{providerId},body:{cherryManage:payload}}),[put,providerId]);
    const cherrySetEnabled=useCallback(payload=>put({params:{providerId},body:{cherrySetEnabled:payload}}),[put,providerId]);
    return {...native,cherryImportKeys,cherryManageKeys,cherrySetEnabled};
  }
  function DraftRow({draft,saving,onChange,onSave,onCancel}){
    const {t}=useTranslation(),[visible,setVisible]=useState(false);
    return h('div',{'data-ui':'settings.api-key-draft-row',className:classes.keyDraftRow??'grid gap-2 p-3'},
      h('div',{className:classes.keyDraftInputs??'grid gap-2'},
        h(Input,{value:draft.label,placeholder:t('settings.provider.api_key.label_placeholder'),disabled:saving,onChange:event=>onChange({...draft,label:event.target.value})}),
        h('div',{className:'flex items-center gap-1'},
          h(Input,{type:visible?'text':'password',value:draft.key,autoComplete:'off',spellCheck:false,autoFocus:true,disabled:saving,
            'aria-label':t('settings.provider.api_key.label'),placeholder:t('settings.provider.api.key.new_key.placeholder'),
            onChange:event=>onChange({...draft,key:event.target.value}),onKeyDown:event=>{if(event.key==='Enter'){event.preventDefault();void onSave()}else if(event.key==='Escape'){event.preventDefault();onCancel()}}}),
          h(Button,{type:'button',variant:'ghost',size:'sm',disabled:saving,'aria-label':t(visible?'settings.provider.api_key.hide_key':'settings.provider.api_key.show_key'),onClick:()=>setVisible(value=>!value)},visible?'隐藏':'显示'))),
      h('div',{className:'flex justify-end gap-2'},
        h(Button,{type:'button',size:'sm',variant:'outline',disabled:saving,'aria-label':t('common.cancel'),onClick:onCancel},t('common.cancel')),
        h(Button,{type:'button',size:'sm',disabled:saving,'aria-label':t('common.save'),onClick:onSave},t('common.save'))));
  }
  function DisplayRow({entry,saving,onEdit,onRemove,onToggleEnabled,cherry}){
    const {t}=useTranslation(),[copied,copy]=useCopyToClipboard(),masked=maskStoredApiKey(entry.key);
    if(host.DisplayRow&&!cherry.pick)return h('div',{className:'flex min-w-0 flex-wrap items-center gap-2'},cherry.prefix,
      h('div',{className:'min-w-0 flex-1'},h(host.DisplayRow,{entry,saving,onEdit,onRemove,onToggleEnabled})),cherry.only,cherry.details);
    const action=(Icon,label,run,destructive=false)=>h(Tooltip,{content:label},h('button',{type:'button',disabled:saving,'aria-label':label,onClick:run,
      className:destructive?classes.keyDestructiveIconButton??'rounded p-1 text-destructive hover:bg-accent':classes.keyIconButton??'rounded p-1 hover:bg-accent'},h(Icon,{size:14,'aria-hidden':true})));
    return h('div',{'data-ui':'settings.api-key-display-row',className:classes.keyDisplayRow??'flex items-center gap-2',style:{display:'flex',alignItems:'center',flexWrap:'wrap',rowGap:5,columnGap:7}},
      cherry.prefix,
      h('div',{className:classes.keyTextBlock,style:{minWidth:80,flex:'1 1 80px'}},
        entry.label?h('div',{className:classes.keyLabel??'truncate text-xs text-muted-foreground'},entry.label):null,
        h('button',{'data-ui':'settings.api-key-display-row.action.copy',type:'button',disabled:saving,title:cherry.pick?'切换选择':t('settings.provider.api_key.copy'),
          className:classes.keyValue??'block truncate text-left font-mono text-xs',onClick:cherry.pick??(()=>copy(entry.key))},masked)),
      !cherry.pick?h('div',{className:classes.keyRowActions??'flex items-center gap-1',style:{display:'flex',marginInlineStart:'auto',flexWrap:'wrap',alignItems:'center',justifyContent:'flex-end',gap:4}},
        cherry.only,action(copied?Check:Copy,t('settings.provider.api_key.copy'),()=>copy(entry.key)),action(PenLine,t('common.edit'),onEdit),action(Trash2,t('common.delete'),onRemove,true),
        h(Switch,{size:'xs',checked:entry.isEnabled,disabled:saving,'aria-label':(entry.isEnabled?'停用 ':'启用 ')+masked,onCheckedChange:onToggleEnabled})):null,
      cherry.details);
  }
  function KeyManager({providerId,open,onClose}){
    const {t}=useTranslation(),{data,refetch}=host.useProviderApiKeys(providerId);
    const {addApiKey,updateApiKey,deleteApiKey,cherryImportKeys,cherryManageKeys,cherrySetEnabled}=useKeyMutations(providerId);
    const apiKeys=useMemo(()=>data?.keys??[],[data?.keys]);
    const [editingId,setEditingId]=useState(null),[draft,setDraft]=useState(null),[saving,setSaving]=useState(false);
    const busy=useRef(false),active=useRef(null);
    useLayoutEffect(()=>{
      active.current=open?{providerId}:null;
      setSaving(busy.current);
      if(!open){setEditingId(null);setDraft(null)}
      return ()=>{active.current=null};
    },[open,providerId]);
    const persist=useCallback(async run=>{
      const session=active.current;
      if(!session||session.providerId!==providerId||busy.current)return false;
      busy.current=true;setSaving(true);
      try{await run();return session===active.current}
      catch{if(session===active.current)toast.error(t('settings.provider.api_key.save_failed'));return false}
      finally{busy.current=false;if(active.current)setSaving(false)}
    },[providerId,t]);
    const cancel=useCallback(()=>{setEditingId(null);setDraft(null)},[]);
    const edit=entry=>{if(saving)return;setEditingId(entry.id);setDraft({id:entry.id,key:entry.key,label:entry.label??'',isNew:false})};
    const add=()=>{if(saving)return;const id=host.createId();setEditingId(id);setDraft({id,key:'',label:'',isNew:true})};
    const save=async()=>{
      if(!draft)return;
      const key=draft.key.trim(),label=draft.label.trim();
      if(!key){toast.warning(t('settings.provider.api.key.error.empty'));return}
      if(apiKeys.some(entry=>entry.id!==draft.id&&entry.key.trim()===key)){toast.warning(t('settings.provider.api.key.error.duplicate'));return}
      if(await persist(()=>draft.isNew?addApiKey(key,label||undefined):updateApiKey(draft.id,{key,label})))cancel();
    };
    const remove=async entry=>{if(await persist(()=>deleteApiKey(entry.id))&&editingId===entry.id)cancel()};
    const view=useCherryKeyDrawer({providerId,open,apiKeys,editingId,draft,saving,persist,refetch,metadata:data?.cherrySwitch,cherryManageKeys,cherrySetEnabled,cherryImportKeys});
    return h(host.Drawer,{open,onClose,title:t('settings.provider.api.key.list.title'),description:t('settings.provider.api_key.list_description'),
      footer:h('div',{className:classes.summaryMeta,style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6,flexWrap:'wrap',width:'100%'}},
        h('span',null,view.enabled+' / '+apiKeys.length+' '+t('settings.provider.api_key.enabled_suffix')),view.pages)},
      h('div',{'data-cherryplus-key-manager':'',className:'space-y-4','aria-busy':saving},
        h('style',{'data-cherryplus-key-motion':''},keyManagerMotion),
        view.toolbar,
        !view.importing?h('div',{className:classes.listWrap,ref:view.listNode},h(host.ScrollArea,{className:classes.listScroller,style:{maxHeight:view.maxHeight},key:view.listKey},
          !apiKeys.length&&!draft?h('div',{className:'px-4 py-6 text-center text-muted-foreground text-sm'},t('error.no_api_key')):null,view.empty,
          view.visibleKeys.map(entry=>h('div',{key:entry.id,'data-cherryplus-key-row':'',className:classes.keyRow??'border-b border-border last:border-0',style:view.rowStyle(entry)},
            editingId===entry.id&&draft?h(host.DraftRow??DraftRow,{draft,saving,onChange:setDraft,onSave:save,onCancel:cancel}):h(DisplayRow,{entry,saving:saving||!!view.review||!!draft,cherry:view.row(entry),onEdit:()=>edit(entry),onRemove:()=>remove(entry),onToggleEnabled:enabled=>persist(()=>updateApiKey(entry.id,{isEnabled:enabled}))}))),
          draft?.isNew?h('div',{'data-cherryplus-key-row':'',className:classes.keyRow??'border-b border-border last:border-0'},h(host.DraftRow??DraftRow,{draft,saving,onChange:setDraft,onSave:save,onCancel:cancel})):null)):null,
        !view.importing?h(Button,{type:'button',className:'w-full',variant:'secondary',size:'sm',disabled:!!draft||saving||!!view.review||view.selection.active,onClick:add},h(Plus,{size:14,'aria-hidden':true}),t('settings.provider.api_setup.add_key')):null));
  }
  // Key the entire stateful manager to the provider. The host wrapper and all
  // native caller code stay unchanged after this single mount point.
  return function CherryPlusKeyManager(props){return h(KeyManager,{...props,key:props.providerId})};
}
