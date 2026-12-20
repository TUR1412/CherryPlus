'use strict';
// Shared by the drawer and the synchronous transaction. Operate on IDs and
// switches only. A filter is never used as an implicit exclusivity boundary.
function cherrySwitchPlan(entries,blocked,action,ids){
  if(!['on','off','only','restore'].includes(action)||!Array.isArray(ids)||
    (action!=='restore'&&!ids.length)||!entries.length||entries.length>10000||ids.length>entries.length)return null;
  const wanted=new Set(ids),seen=new Set(),up=[],down=[];
  if(wanted.size!==ids.length)return null;
  let before=0,skip=0,matched=0;
  for(const {id,isEnabled} of entries){
    if(typeof id!=='string'||!id||id.length>512||typeof isEnabled!=='boolean'||seen.has(id))return null;
    seen.add(id);
    const selected=wanted.has(id);
    if(selected)matched++;
    if(isEnabled)before++;
    if(action==='only'&&selected&&blocked.has(id))return null;
    const enable=selected?action!=='off':(action==='only'||action==='restore'?false:isEnabled);
    if(enable===isEnabled)continue;
    if(enable&&blocked.has(id)){skip++;continue}
    (enable?up:down).push(id);
  }
  const after=before+up.length-down.length;
  if(matched!==ids.length||(action==='restore'&&skip&&!after))return null;
  return {up,down,before,after,skip};
}
// Process-local revision bound to the entire provider list, including hidden
// rows. No key, label or provider response is put in a switch request or undo.
function cherrySwitchStamp(providerId,entries){
  const crypto=require('node:crypto');
  const secret=cherrySwitchStamp.secret??=crypto.randomBytes(32);
  const mac=crypto.createHmac('sha256',secret).update(JSON.stringify(providerId));
  for(const k of entries)mac.update(JSON.stringify([k.id,k.key,k.label??null,k.isEnabled]));
  return mac.digest('hex');
}
function cherrySwitchView(service,providerId,entries){
  if(!Array.isArray(entries)||!entries.length||entries.length>10000)return null;
  const stamp=cherrySwitchStamp(providerId,entries);
  const saved=service.cherrySwitchUndo?.get(providerId);
  return {providerId,stamp,restore:saved?.after===stamp?[...saved.before]:null};
}
function cherrySetEnabled(service,providerId,request){
  assertManagedCherryProviderMutationAllowed(providerId,'change API key enabled states');
  const {action,ids,stamp,blocked}=request??{};
  if(!request||Object.keys(request).sort().join(',')!=='action,blocked,ids,stamp'||
    !['on','off','only','restore'].includes(action)||typeof stamp!=='string'||!/^[a-f0-9]{64}$/.test(stamp)||
    !Array.isArray(ids)||ids.length>10000||!Array.isArray(blocked)||blocked.length>10000)throw Error('无效的启停操作');
  const app=require_Application.application,prefs=app.get('PreferenceService');
  const undo=service.cherrySwitchUndo??=new Map();
  const stale={changed:false};
  // Scope, current health and every target are checked before the *one* write.
  // In particular a removed/replaced target must never leave the provider empty.
  const change=app.get('DbService').getDb().transaction(tx=>{
    const table=require_message.userProviderTable,where=require_message.eq(table.providerId,providerId);
    const [row]=tx.select().from(table).where(where).limit(1).all();
    assertProviderAvailable(row,providerId);
    if(row.authConfig?.type&&row.authConfig.type!=='api-key')throw Error('仅支持 API 密钥服务商');
    const entries=row.apiKeys??[],view=cherrySwitchView(service,providerId,entries);
    if(!view||view.stamp!==stamp)return;
    const flags=cherryIssueIndex(providerId,entries,prefs.get('chat.retry.local_health_v2'));
    const red=new Set();
    for(const k of entries){
      const f=flags.get(k.id);
      if(f===null||typeof k.key!=='string'||!k.key.trim())return;
      if(f&&f.historical!==true)red.add(k.id);
    }
    if(blocked.length!==red.size||new Set(blocked).size!==red.size||blocked.some(id=>!red.has(id)))return;
    if(action==='restore'&&(!view.restore||ids.length!==view.restore.length||ids.some((id,i)=>id!==view.restore[i])))return;
    const plan=cherrySwitchPlan(entries,red,action,ids);
    if(!plan||!plan.up.length&&!plan.down.length)return;
    const changed=new Set([...plan.up,...plan.down]);
    const next=entries.map(k=>changed.has(k.id)?{...k,isEnabled:!k.isEnabled}:k);
    const previous=undo.get(providerId);
    // Multiple consecutive solo switches all return to the initial group.
    const before=action==='only'&&previous?.only&&view.restore?view.restore:entries.filter(k=>k.isEnabled).map(k=>k.id);
    const saved=action==='restore'?null:{before,only:action==='only',after:cherrySwitchStamp(providerId,next)};
    const [updated]=tx.update(table).set({apiKeys:next}).where(where).returning({providerId:table.providerId}).all();
    if(updated?.providerId!==providerId)throw Error('启用状态未保存');
    return {changed,saved,plan};
  });
  if(!change)return stale;
  undo.delete(providerId);
  if(change.saved){
    if(undo.size>=24)undo.delete(undo.keys().next().value);
    undo.set(providerId,change.saved);
  }
  // Invalidate only affected in-flight receipts, never health notes, deadlines,
  // the last start bookmark, the native cursor, or another provider's state.
  const {plan}=change;
  service.cherryHealth.switches(providerId,change.changed);
  return {changed:true,up:plan.up.length,down:plan.down.length,enabled:plan.after,skip:plan.skip};
}
module.exports={cherrySwitchPlan,cherrySwitchStamp,cherrySwitchView,cherrySetEnabled};
