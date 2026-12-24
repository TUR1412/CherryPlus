'use strict';
// Stable provider core. The host supplies services, never bundle variable names,
// database tables or renderer state. All mutations use the native guarded API.
const crypto=require('node:crypto');
const {createLocalHealth}=require('../modules/health.cjs');
const {cherryKeyToken,cherryDropHistory}=require('../modules/key-batch.cjs');
const {cherryIssueIndex,cherryIssueCheck}=require('../modules/key-issues.cjs');
const {cherrySwitchPlan,cherrySwitchStamp,cherrySwitchView}=require('../modules/key-switch.cjs');
const installed=new WeakMap(),routeOwners=new WeakMap();
const HEALTH='chat.retry.local_health_v2',BALANCE='chat.retry.local_balance_notice_only_v1',MARKS='chat.retry.local_start_marks_v1';
const has=(value,key)=>value!=null&&Object.hasOwn(value,key);
const shape=(value,keys)=>value!=null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===keys.split(',').sort().join(',');
function installProvider(host){
  const {service,uuid,rotation}=host??{};
  if(!service||typeof service!=='object'||typeof uuid!=='function')throw Error('Invalid provider host');
  if(installed.has(service))return installed.get(service);
  for(const name of ['getApiKeys','getAuthConfig','addApiKey','replaceApiKeys','updateApiKey','deleteApiKey','delete'])if(typeof service[name]!=='function')throw Error('Missing provider host method '+name);
  if(typeof host.preferences!=='function'&&(!host.preferences||typeof host.preferences.get!=='function'||typeof host.preferences.set!=='function'))throw Error('Missing preferences host');
  const preferences=()=>{
    const value=typeof host.preferences==='function'?host.preferences():host.preferences;
    if(!value||typeof value.get!=='function'||typeof value.set!=='function')throw Error('Preference service unavailable');
    return value;
  };
  function assertManaged(providerId,operation){
    if(typeof providerId!=='string'||!providerId||providerId.length>512)throw Error('服务商标识无效');
    if(host.assertManagedMutation)host.assertManagedMutation(providerId,operation);
    // Rotation and previews have no native write to invoke its guard. Keep the
    // reserved providers protected even when the optional host guard is absent.
    if(providerId==='cherryai'||providerId==='cherryai-subscription')throw Error('managed Cherry provider cannot be modified');
  }
  function assertWritable(providerId,operation){
    assertManaged(providerId,operation);
    const auth=service.getAuthConfig(providerId);
    if(auth?.type&&auth.type!=='api-key')throw Error('当前服务商不支持 API 密钥操作');
  }
  function entries(providerId){
    const list=service.getApiKeys(providerId);
    if(!Array.isArray(list))throw Error('服务商数据不可用');
    return list;
  }
  const originals=Object.fromEntries(['addApiKey','replaceApiKeys','updateApiKey','deleteApiKey','delete'].map(name=>[name,service[name]]));
  const health=createLocalHealth(service,preferences);
  function snapshot(providerId){
    try{return entries(providerId).map(({id,key,label,isEnabled})=>({id,key,label,isEnabled}))}catch{return null}
  }
  function diff(providerId,before,after){
    if(!before||!after){health.clear(providerId,null,true);return}
    const next=new Map(after.map(row=>[row.id,row]));let changed=before.length!==after.length;
    for(const old of before){
      const row=next.get(old.id);
      if(!row||row.key!==old.key){changed=true;health.clear(providerId,old.id)}
      else if(row.isEnabled!==old.isEnabled){changed=true;if(row.isEnabled===true)health.reenable(providerId,old.id);else health.clear(providerId,old.id,true)}
      next.delete(old.id);
    }
    if(changed||next.size)health.changed(providerId);
  }
  // Native 2.2.11 mutations are synchronous transactions. No asynchronous work
  // occurs between a snapshot, a native commit and receipt invalidation.
  const wrappers={};
  for(const name of Object.keys(originals))wrappers[name]=function(...args){
    const providerId=args[0],before=snapshot(providerId);
    const value=Reflect.apply(originals[name],this,args);
    // Side-effect bookkeeping must never turn a committed write into a failed
    // user operation. Native transaction failures escape before this section.
    try{
      if(name==='delete'){health.clear(providerId,null,true);health.forgetMarks(providerId,null)}
      else diff(providerId,before,snapshot(providerId));
    }catch{}
    return value;
  };
  // Internal batches call the captured native replacement once and then apply
  // their specific health transition. This avoids duplicate cleanup and never
  // bypasses native availability, managed-provider or transaction protections.
  function commit(providerId,list){return Reflect.apply(originals.replaceApiKeys,service,[providerId,list])}
  function append(providerId,keys,enable){
    assertWritable(providerId,'append API keys');
    if(!Array.isArray(keys)||!keys.length||keys.length>1000||!keys.every(cherryKeyToken)||keys.join('\n').length>1048576||typeof enable!=='boolean')throw Error('导入内容格式有误');
    const current=entries(providerId),known=new Set(current.map(row=>row.key.trim())),added=[];
    for(const key of keys){if(known.has(key))continue;known.add(key);added.push({id:uuid(),key,isEnabled:enable})}
    if(added.length){commit(providerId,current.concat(added));health.changed(providerId)}
    return {added:added.length,skipped:keys.length-added.length};
  }
  function switchView(providerId,list){return cherrySwitchView(service,providerId,list??entries(providerId))}
  function setEnabled(providerId,request){
    assertWritable(providerId,'change API key enabled states');
    const {action,ids,stamp,blocked}=request??{};
    if(!shape(request,'action,ids,stamp,blocked')||!['on','off','only','restore'].includes(action)||typeof stamp!=='string'||!/^[a-f0-9]{64}$/.test(stamp)||!Array.isArray(ids)||ids.length>10000||!Array.isArray(blocked)||blocked.length>10000)throw Error('无效的启停操作');
    const current=entries(providerId),view=switchView(providerId,current),stale={changed:false};
    if(!view||view.stamp!==stamp)return stale;
    const flags=cherryIssueIndex(providerId,current,preferences().get(HEALTH)),red=new Set();
    for(const row of current){const flag=flags.get(row.id);if(flag===null||typeof row.key!=='string'||!row.key.trim())return stale;if(flag&&flag.historical!==true)red.add(row.id)}
    if(blocked.length!==red.size||new Set(blocked).size!==red.size||blocked.some(id=>!red.has(id)))return stale;
    if(action==='restore'&&(!view.restore||ids.length!==view.restore.length||ids.some((id,index)=>id!==view.restore[index])))return stale;
    const plan=cherrySwitchPlan(current,red,action,ids);
    if(!plan||!plan.up.length&&!plan.down.length)return stale;
    const changed=new Set([...plan.up,...plan.down]),next=current.map(row=>changed.has(row.id)?{...row,isEnabled:!row.isEnabled}:row);
    const undo=service.cherrySwitchUndo??=new Map(),previous=undo.get(providerId);
    const before=action==='only'&&previous?.only&&view.restore?view.restore:current.filter(row=>row.isEnabled).map(row=>row.id);
    const saved=action==='restore'?null:{before,only:action==='only',after:cherrySwitchStamp(providerId,next)};
    commit(providerId,next);
    undo.delete(providerId);
    if(saved){if(undo.size>=24)undo.delete(undo.keys().next().value);undo.set(providerId,saved)}
    health.switches(providerId,changed);
    return {changed:true,up:plan.up.length,down:plan.down.length,enabled:plan.after,skip:plan.skip};
  }
  function review(providerId,action){
    assertWritable(providerId,'review API key issues');
    if(!['delete','pause','picked'].includes(action))throw Error('无效的批量操作');
    const keys=entries(providerId),flags=cherryIssueIndex(providerId,keys,preferences().get(HEALTH));
    return {keys,cherryChecks:keys.map(row=>cherryIssueCheck(providerId,action,row,flags.get(row.id)))};
  }
  async function manage(providerId,payload){
    assertWritable(providerId,'manage API key issues');
    const {action,items}=payload??{};
    if(!shape(payload,'action,items')||!['delete','pause','picked'].includes(action)||!Array.isArray(items)||!items.length||items.length>10000)throw Error('无效的批量操作');
    const selected=new Map();
    for(const item of items){
      if(!shape(item,'id,proof')||typeof item.id!=='string'||!item.id||item.id.length>512||selected.has(item.id)||typeof item.proof!=='string'||!/^[0-9a-f]{64}$/.test(item.proof))throw Error('批量确认信息有误');
      selected.set(item.id,item.proof);
    }
    const prefs=preferences(),current=entries(providerId),flags=cherryIssueIndex(providerId,current,prefs.get(HEALTH)),affected=new Map(),next=[],remove=action!=='pause';
    for(const row of current){
      const flag=flags.get(row.id),proof=selected.get(row.id);
      if(!proof||cherryIssueCheck(providerId,action,row,flag)?.proof!==proof){next.push(row);continue}
      affected.set(row.id,flag);if(!remove)next.push({...row,isEnabled:false});
    }
    if(!affected.size)return {done:0,skipped:items.length,cleanupFailed:false};
    commit(providerId,next);
    let cleanupFailed=false;
    try{
      health.retireBatch(providerId,affected.keys(),remove);
      if(remove){
        const latest=prefs.get(HEALTH),kept=latest.filter(row=>!(row?.p===providerId&&affected.has(row.k)&&JSON.stringify(affected.get(row.k))===JSON.stringify(row)));
        if(kept.length!==latest.length)await prefs.set(HEALTH,kept);
      }
    }catch{cleanupFailed=true}
    return {done:affected.size,skipped:items.length-affected.size,cleanupFailed};
  }
  const rotationSecret=crypto.randomBytes(32);
  function startCandidate(providerId,id,ordinal){
    assertManaged(providerId,'position API key rotation');
    if(typeof id!=='string'||!id||id.length>512||!Number.isSafeInteger(ordinal)||ordinal<1)return null;
    const keys=entries(providerId),row=keys[ordinal-1];
    if(row?.id!==id||row.isEnabled!==true||!row.key)return null;
    const auth=service.getAuthConfig(providerId);
    if(auth?.type&&auth.type!=='api-key')return null;
    const flags=preferences().get(HEALTH);
    if(!Array.isArray(flags)||flags.some(flag=>flag?.p===providerId&&flag.k===id&&flag.historical!==true))return null;
    if(keys.some(key=>typeof key.id!=='string'||!key.id)||new Set(keys.map(key=>key.id)).size!==keys.length)return null;
    const enabled=keys.filter(key=>key.isEnabled),index=enabled.indexOf(row),previous=enabled[(index+enabled.length-1)%enabled.length].id;
    const proof=crypto.createHmac('sha256',rotationSecret).update(JSON.stringify([providerId,id,ordinal,row.label,row.key,previous])).digest('hex');
    return {entry:row,proof,previous};
  }
  function start(providerId,plan){
    if(!shape(plan,'id,ordinal,proof')||typeof plan.proof!=='string'||!/^[a-f0-9]{64}$/.test(plan.proof))return {changed:false};
    const check=startCandidate(providerId,plan.id,plan.ordinal);
    if(!check||check.proof!==plan.proof)return {changed:false};
    if(typeof rotation?.set!=='function')throw Error('当前版本不支持调整原生轮询起点');
    rotation.set(providerId,check.previous);
    try{
      const prefs=preferences(),marks=prefs.get(MARKS)??[];
      if(!Array.isArray(marks))throw Error('起点记录不可用');
      const next=marks.filter(row=>row?.p!==providerId);next.push({p:providerId,k:plan.id,at:Date.now()});
      return Promise.resolve(prefs.set(MARKS,next)).then(()=>({changed:true}),()=>({changed:true,unsaved:true}));
    }catch{return {changed:true,unsaved:true}}
  }
  function canChange(providerId,keyId,check){
    if(typeof check!=='string'||!check||check.length>512)return false;
    const flags=preferences().get(HEALTH);
    if(!Array.isArray(flags))return false;
    const matches=flags.filter(row=>row?.p===providerId&&row.k===keyId);
    if(matches.length!==1)return false;
    const flag=matches[0];
    if(!['balance','blocked','invalid'].includes(flag.reason)||!Number.isFinite(flag.at)||(flag.historical!==false&&flag.historical!==undefined)||flag.reenabledAt||flag.recoveredAt)return false;
    const keys=entries(providerId).filter(row=>row.id===keyId);
    return keys.length===1&&typeof keys[0].isEnabled==='boolean'&&JSON.stringify([flag.at,flag.reason,flag.status,keys[0].isEnabled])===check;
  }
  async function setPreference(key,value,providerId){
    const prefs=preferences();
    if(key===HEALTH&&value?.cherryHistory==='clear'){
      if(!shape(value,'cherryHistory,providerId,drop')||providerId!==undefined&&value.providerId!==providerId)throw Error('历史记录格式有误');
      assertManaged(value.providerId,'clear API key history');
      const before=prefs.get(key),next=cherryDropHistory(before,value.providerId,value.drop);
      if(next.length!==before.length)await prefs.set(key,next);
      return before.length-next.length;
    }
    if(key===BALANCE&&value?.cherryBalance==='set'){
      if(!shape(value,'cherryBalance,providerId,enabled')||typeof value.enabled!=='boolean'||providerId!==undefined&&value.providerId!==providerId)throw Error('余额提醒设置不正确');
      assertManaged(value.providerId,'set balance notice mode');
      const current=prefs.get(key);
      if(!Array.isArray(current)||current.some(item=>typeof item!=='string'))throw Error('原有设置不可用');
      if(current.includes(value.providerId)!==value.enabled)await prefs.set(key,value.enabled?[...current,value.providerId]:current.filter(item=>item!==value.providerId));
      return prefs.get(key).includes(value.providerId)===value.enabled;
    }
    throw Error('不支持此增强设置操作');
  }
  const methods={cherryAppendKeys:append,cherrySwitchView:switchView,cherrySetEnabled:setEnabled,cherryReviewIssues:review,cherryManageIssues:manage,cherryStartCheck:startCandidate,cherryStart:start};
  for(const key of [...Object.keys(methods),'cherryHealth','cherryCore'])if(has(service,key))throw Error('Provider core already has conflicting property '+key);
  const core={version:1,service,health,canChange,setPreference,wrapRoutes:routes=>wrapRoutes(routes,core)};
  Object.assign(service,wrappers,methods,{cherryHealth:health,cherryCore:core});installed.set(service,core);
  return core;
}
function wrapRoutes(routes,core){
  if(!routes||typeof routes!=='object'||!core?.service||typeof core.canChange!=='function')throw Error('Invalid provider route host');
  if(routeOwners.has(routes)){if(routeOwners.get(routes)!==core)throw Error('Provider routes already belong to another core');return routes}
  const list='/providers/:providerId/api-keys',item=list+'/:keyId';
  const read=routes[list]?.GET,post=routes[list]?.POST,put=routes[list]?.PUT,patch=routes[item]?.PATCH,remove=routes[item]?.DELETE;
  if([read,post,put,patch,remove].some(fn=>typeof fn!=='function'))throw Error('Provider routes unavailable');
  const svc=core.service;
  routes[list].GET=async function(request){
    const {params,query}=request,p=params.providerId;
    if(shape(query,'cherryStartId,ordinal'))return svc.cherryStartCheck(p,query.cherryStartId,query.ordinal);
    if(shape(query,'cherryReview'))return svc.cherryReviewIssues(p,query.cherryReview);
    const result=await Reflect.apply(read,this,[request]);
    return query?.enabled?result:{...result,cherrySwitch:svc.cherrySwitchView(p,result.keys)};
  };
  routes[list].POST=async function(request){
    const body=request.body;
    if(shape(body,'cherryAppendKeys,enable'))return svc.cherryAppendKeys(request.params.providerId,body.cherryAppendKeys,body.enable);
    return Reflect.apply(post,this,[request]);
  };
  routes[list].PUT=async function(request){
    const body=request.body,p=request.params.providerId;
    if(shape(body,'cherrySetEnabled'))return svc.cherrySetEnabled(p,body.cherrySetEnabled);
    if(shape(body,'cherryStart'))return svc.cherryStart(p,body.cherryStart);
    if(shape(body,'cherryManage'))return svc.cherryManageIssues(p,body.cherryManage);
    // The native Preference_Set handler discards its return value. These two
    // atomic commands use the existing trusted Data API and return their result
    // without altering the native IPC handler or its sender checks.
    if(shape(body,'cherryPreference')&&shape(body.cherryPreference,'key,value'))return core.setPreference(body.cherryPreference.key,body.cherryPreference.value,p);
    return Reflect.apply(put,this,[request]);
  };
  routes[item].PATCH=async function(request){
    if(request.query?.cherryCheck!==undefined&&!core.canChange(request.params.providerId,request.params.keyId,request.query.cherryCheck))return {cherrySkipped:true};
    return Reflect.apply(patch,this,[request]);
  };
  routes[item].DELETE=async function(request){
    if(request.query?.cherryCheck!==undefined&&!core.canChange(request.params.providerId,request.params.keyId,request.query.cherryCheck))return {cherrySkipped:true};
    return Reflect.apply(remove,this,[request]);
  };
  routeOwners.set(routes,core);return routes;
}
module.exports={installProvider,wrapRoutes};
