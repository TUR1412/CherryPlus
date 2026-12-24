'use strict';
const {cherrySwitchPlan}=require('./key-switch.cjs');
// Only the visible confirmation summary goes into React state. The ticket holds
// the provider-bound revision and IDs, never the raw list or an imported key.
function cherrySwitchScope(state,filtered,selection,metadata,providerId){
  const red=new Set(state.bad.filter(k=>state.flags.get(k.id)?.historical!==true).map(k=>k.id));
  const ready=metadata?.providerId===providerId&&typeof metadata.stamp==='string'&&/^[a-f0-9]{64}$/.test(metadata.stamp);
  const targets=selection.active?selection.entries:filtered;
  const restore=ready&&Array.isArray(metadata.restore)?metadata.restore:null;
  const available=restore&&cherrySwitchPlan(state.items,red,'restore',restore);
  const on=targets.filter(k=>!k.isEnabled&&!red.has(k.id)).length;
  const off=targets.filter(k=>k.isEnabled).length;
  const allOn=state.items.filter(k=>!k.isEnabled&&!red.has(k.id)).length;
  const allOff=state.enabled;
  const allSafe=state.items.length>0&&state.items.length<=10000;
  const only=targets.length>0&&!targets.some(k=>red.has(k.id))&&(on>0||state.enabled!==off);
  function preview(action,entry,all=false){
    if(!ready||selection.active&&selection.changed||all&&!allSafe)return null;
    const ids=action==='restore'?restore:all?state.items.map(k=>k.id):entry?[entry.id]:targets.map(k=>k.id);
    const plan=cherrySwitchPlan(state.items,red,action,ids);
    if(!plan||!plan.up.length&&!plan.down.length)return null;
    const matches=new Set(filtered.map(k=>k.id));
    const outside=plan.down.filter(id=>!matches.has(id)).length;
    const ordinals=ids.slice(0,4).map(id=>'#'+state.ordinals.get(id)).join('、')+(ids.length>4?' …':'');
    const unit=all?'全部':selection.active?'所选':filtered.length===state.items.length?'全部':'匹配项';
    const title=action==='restore'?'恢复之前的启用组合？':action==='only'?
      (ids.length===1?'仅启用 '+ordinals+'？':'仅启用这 '+ids.length+' 把？'):
      (action==='on'?'启用':'停用')+unit+'？';
    const summary={kind:'switch',action,title,scope:entry?'单项':unit,count:ids.length,ordinals,
      before:plan.before,after:plan.after,up:plan.up.length,down:plan.down.length,skip:plan.skip,outside,
      masked:entry?maskStoredApiKey(entry.key):'',total:state.items.length};
    return {summary,request:{action,ids:[...ids],stamp:metadata.stamp,blocked:[...red]}};
  }
  return {ready,red,on,off,allOn,allOff,allSafe,only,preview,previewAll:action=>preview(action,null,true),enabled:state.enabled,
    restoreSkipped:available?.skip||0,restoreCount:available&&(available.up.length||available.down.length)?available.after:null};
}
function CherryOnlyKey({entry,ordinal,switches,disabled}){
  const h=import_react.createElement;
  const selected=entry.isEnabled&&switches.enabled===1,blocked=switches.red.has(entry.id);
  const title=selected?'当前仅启用这一把':blocked?'有当前异常，请先在单项开关核实处理':'仅启用此项，停用本服务商的其他密钥（含筛选外）';
  return h('button',{type:'button',disabled:disabled||selected||blocked||!switches.ready,
    title,'aria-label':'仅启用此项 #'+ordinal,'aria-pressed':selected,
    className:'shrink-0 rounded-md hover:bg-accent '+(selected?'text-primary':'text-muted-foreground hover:text-foreground disabled:opacity-40'),
    style:{height:25,paddingInline:5,whiteSpace:'nowrap',fontSize:11,fontWeight:selected?600:500,
      color:selected?'var(--foreground)':undefined,
      background:selected?'color-mix(in srgb,var(--primary) 10%,transparent)':undefined},
    onClick:()=>switches.begin('only',entry)},selected?'仅此项':'仅启用');
}
function CherrySwitchButtons({switches,disabled,selection,filtering}){
  if(!selection.active&&!filtering)return null;
  const h=import_react.createElement,scope=selection.active?'所选':'匹配';
  const stop=disabled||!switches.ready||selection.changed;
  const action=(label,kind,n,off)=>h(Button,{type:'button',size:'sm',variant:'outline',disabled:stop||off,
    style:{fontSize:12,paddingInline:7,height:28,flex:'1 0 auto',fontVariantNumeric:'tabular-nums'},
    onClick:()=>switches.begin(kind)},label+(n==null?'':' '+n));
  return h('div',{role:'group','aria-label':'按当前范围批量切换',className:'rounded-md border border-border/70 p-2',style:{display:'grid',gap:6}},
    h('div',{style:{fontSize:11,color:'var(--muted-foreground)'}},selection.active?'已选密钥':'当前筛选 · '+switches.on+' 把可启用 · '+switches.off+' 把可关闭'),
    h('div',{style:{display:'flex',gap:5,flexWrap:'wrap'}},action('启用'+scope,'on',switches.on,!switches.on),action('停用'+scope,'off',switches.off,!switches.off),action('仅启用'+scope,'only',null,!switches.only)));
}
function CherrySwitchReview({review:r,cancel,confirm,busy}){
  const h=import_react.createElement,none=r.after===0,wide=r.action==='only'||r.action==='restore';
  const row={display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'};
  const hint=wide?'当前服务商 · 所有分页'+(r.outside?'，含筛选外停用 '+r.outside+' 把':''):
    r.scope==='所选'?'仅修改跨页勾选的密钥。':r.scope==='全部'?'本服务商的全部分页。':'仅修改当前筛选的匹配项，含所有分页。';
  return h('div',{role:'group','aria-label':'确认启停范围','data-cherry-switch-review':'',className:'rounded-lg border border-border bg-muted/30',
    style:{display:'grid',gap:6,padding:'10px 12px',fontSize:12,lineHeight:'18px'},
    onKeyDown:e=>{if(e.key==='Escape'&&!busy){e.preventDefault();e.stopPropagation();cancel()}}},
    h('div',{style:{...row,justifyContent:'space-between'}},h('strong',{style:{fontSize:13}},r.title),
      h('span',{style:{fontWeight:600,fontVariantNumeric:'tabular-nums'}},'已启用 '+r.before+' → '+r.after)),
    r.masked||r.action==='only'&&r.count>1?h('div',{className:'text-muted-foreground',style:{fontVariantNumeric:'tabular-nums'}},r.masked||r.ordinals):null,
    h('div',{role:'status'},'启用 '+r.up+' 把 · 停用 '+r.down+' 把'+(r.skip?' · 跳过异常 '+r.skip+' 把':'')),
    h('div',{className:'text-muted-foreground'},hint),
    r.action==='only'?h('span',{className:'text-muted-foreground'},'仅切换开关，不删除密钥。重启前可恢复原组合。'):null,
    none?h('strong',{role:'alert',style:{color:'var(--destructive)'}},'操作后没有启用的密钥，新请求可能无法发送。'):null,
    h('div',{style:{...row,justifyContent:'flex-end'}},
      h(Button,{type:'button',size:'sm',variant:'outline',disabled:busy,onClick:cancel},'取消'),
      h(Button,{type:'button',size:'sm',variant:none?'destructive':'default',disabled:busy,onClick:confirm},
        none?'确认全部停用':r.action==='restore'?'确认恢复':r.action==='only'?'确认仅启用':r.action==='on'?'确认启用':'确认停用')));
}
module.exports={cherrySwitchPlan,cherrySwitchScope,CherryOnlyKey,CherrySwitchButtons,CherrySwitchReview};
