'use strict';
// Syntax-check the two generated chunks, but never execute a chunk or load
// Electron. Only the relevant declarations, handlers and synthetic rows run.
const assert=require('node:assert/strict'),path=require('node:path');
const {open}=require('./modules/v2211-base.cjs');
const health='chat.retry.local_health_v2',auto='chat.retry.local_auto_pause_v2',marks='chat.retry.local_start_marks_v1';
const mode='chat.retry.local_balance_notice_only_v1',notices='chat.retry.local_balance_notices_v1',notes='chat.retry.local_auth_notes_v1';
const listPath='/providers/:providerId/api-keys',demo='demo';
function slice(s,a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);
}
const providerCore=require(process.env.CHERRYPLUS_PROVIDER_CORE||'./core/provider.cjs');
const nativeSetTimeout=globalThis.setTimeout;
function compile(){
  const ctx=open(),name=ctx.find('out/main/ModelService-'),main='out/main/main.js';
  require('./adapters/2211-provider.cjs').apply(ctx);
  assert.deepEqual([...ctx.parts.keys()],[name,main]);
  for(const [file,part] of ctx.parts){
    assert.equal(part.rules.length,1,'one bootstrap per asset');
    let replay=ctx.text(file);
    for(const {from,to,count} of part.rules){assert(from.length<80&&to.length<512);assert.equal(replay.split(from).length,count+1);replay=replay.split(from).join(to)}
    assert.equal(replay,ctx.get(file));require('./modules/archive.cjs').syntax(replay,false);
  }
  const m=ctx.get(name),s=ctx.get(main),raw=ctx.text(name),before=ctx.text(main);
  assert(m.includes('Object.defineProperty(exports,"n",{enumerable:!0,get:function(){return Z}})'));
  assert(s.includes('const u=require("./'+path.basename(name)+'")'));
  assert.equal(slice(m,'var ProviderService=class{','registerDataService(`ProviderService`,Z);').split("/*cherryplus-core-v1*//*cherryplus-key-service-v1*/require(require('node:path')")[0],slice(raw,'var ProviderService=class{','registerDataService(`ProviderService`,Z);'));
  const head=',Oo={"/providers":{',end=',ko=[`assistant`,`agent`',hook=',cherryProviderRoutes=u.n.cherryCore.wrapRoutes(Oo)';
  assert.equal(s.replace(hook,''),before,'native route bodies and IPC remain untouched');
  const serviceCode='var yt=`cherryai`;'+slice(m,'function isManagedCherryAiProviderId(','function isManagedCherryAiDefaultModel(')+
    slice(m,'var Lr={},','var Y=t.t.withContext(`DataApi:ProviderService`)')+
    slice(m,'var X={providerId:o.A.providerId','function projectEndpointConfigOverrides(')+
    slice(m,'function rowToRuntimeProvider(','var Q=t.t.withContext(`DataApi:ModelService`)')+'return Z;';
  const handlerCode='const '+slice(s,head,end).slice(1)+';return Oo;';
  console.log('PASS two tiny bootstraps, exact native service/route preservation and generated-asset syntax');
  return {serviceCode,handlerCode};
}
const build=(args,code)=>new Function(...Object.keys(args),code)(...Object.values(args));
const entry=(id,isEnabled=true)=>({id,key:'fixture-value-'+id,label:'fixture-label-'+id,isEnabled});
const flag=(k,at=101)=>({p:demo,k,reason:'balance',at,status:402});
function fixture(code,items=[entry('A'),entry('B',false),entry('C')],core=providerCore,version='3.6.7'){
  const store={[health]:[],[mode]:[],[auto]:false,[notices]:[],[marks]:[],[notes]:[]},cache=new Map(),timers=[],logs=[];
  const state={row:{providerId:demo,presetProviderId:null,apiKeys:items},writes:0,tx:0,prefWrites:0};
  const trusted={},prefs={get:key=>store[key],async set(key,value){
    assert(!state.active);if(state.failPrefs)throw Error('preference write');state.prefWrites++;store[key]=structuredClone(value);
  },assertTrustedSender(e,ch){assert.equal(ch,'set');if(e!==trusted)throw Error('untrusted')},ipcHandle(ch,fn){assert.equal(ch,'set');return fn}};
  const table={providerId:'providerId',apiKeys:'apiKeys',presetProviderId:'presetProviderId'},models={providerId:'providerId',id:'id'};
  function query(target,columns){
    let id,update,del=false;
    return {from(t){target=t;return this},where(v){id=v;return this},limit(){return this},set(v){update=v;return this},remove(){del=true;return this},returning(v){columns=v;return this},all(){
      if(target===models)return [];
      assert.equal(target,table);const row=state.row;if(!row||row.providerId!==id)return [];
      if(update||del){assert(state.active);state.writes++;if(del)state.row=null;else{assert.deepEqual(Object.keys(update),['apiKeys']);row.apiKeys=structuredClone(update.apiKeys)}}
      return [structuredClone(columns?Object.fromEntries(Object.entries(columns).map(([k,v])=>[k,row[v]])):row)];
    }};
  }
  const db={select:c=>query(null,c),update:t=>query(t),delete:t=>query(t).remove(),transaction(fn){
    const prev=structuredClone(state.row);assert(!state.active);state.active=true;state.tx++;
    try{const result=fn(db);assert(!result?.then);if(state.failDb)throw Error('db rollback');return result}
    catch(e){state.row=prev;throw e}finally{state.active=false}
  }};
  const app={get:k=>{if(k==='DbService')return {getDb:()=>db,withWriteTx:fn=>db.transaction(fn)};if(k==='PreferenceService')return prefs;if(k==='CacheService')return cache;throw Error('unexpected service')}};
  const noop=()=>{},purge={purgeForEntitiesTx:noop,notifyPurged:noop};let seq=0;
  globalThis.setTimeout=(fn,ms,...args)=>{if(ms===175){timers.push(()=>fn(...args));return {synthetic:true}}return nativeSetTimeout(fn,ms,...args)};
  const svc=build({require:k=>{if(k==='node:crypto'||k==='node:path')return require(k);assert.equal(k,path.join('synthetic-resources','cherryplus',version,'main.cjs'));return core},process:{resourcesPath:'synthetic-resources'},setTimeout:fn=>timers.push(fn),
    i:{n:app},a:{t:()=>`new-${++seq}`},o:{A:table,k:models,et:(_,id)=>id},t:{v:()=> '****'},Y:{info:(...args)=>logs.push(args)},
    l:{C:{notFound:()=>Error('not found'),invalidOperation:()=>Error('managed'),conflict:()=>Error('duplicate'),validation:()=>Error('empty')}},
    getDataService:()=>({getProviderDisplayMetadata:()=>({}),mergeEndpointConfigs:noop,isRegistryProvider:()=>false}),getSingleFileRefId:noop,
    P:purge,H:purge,selectSessionsUsingModelsTx:()=>[],clearSessionsUsingLocalModelsTx:()=>[],clearSingleFileRefTx:noop,notifyModelsDeleted:noop,registerDataService:(name,value)=>{assert.equal(name,'ProviderService');assert(value.cherryHealth)}
  },code.serviceCode);
  // Stand-ins for the unchanged strict Zod schemas also reject mixed native/extension calls.
  const schema=(...names)=>({parse:x=>{if(!x||Object.keys(x).some(k=>!names.includes(k)))throw Error('strict schema');return x}});
  const handlers=build({t:{n:app},u:{n:svc},Vte:schema('enabled'),To:schema('key','label'),Eo:schema('keys'),Do:schema('key','label','isEnabled')},code.handlerCode);

  const request=(method,body,query,keyId,providerId=demo)=>handlers[listPath+(keyId?'/:keyId':'')][method]({params:{providerId,keyId},body,query});
  const h=svc.cherryHealth;
  return {svc,h,state,store,cache,logs,request,get:q=>request('GET',undefined,q),put:b=>request('PUT',b),post:b=>request('POST',b),
    receipt:(id='A')=>{const r={id,attribution:'explicit'};h.bind(demo,r);return r},flush:()=>{while(timers.length)timers.shift()()},
    set:(key,value,e=trusted)=>{if(e!==trusted)return Promise.reject(Error('untrusted'));return request('PUT',{cherryPreference:{key,value}})},remove:()=>handlers['/providers/:providerId'].DELETE({params:{providerId:demo}})};
}
async function verifyCrud(code){
  const {svc,h,state,store,request,get,put,post,receipt,set,remove,logs}=fixture(code);
  const batch={cherryAppendKeys:['fixture-value-B','fixture-new-key','fixture-new-key'],enable:false};
  const a=receipt(),revision=h.revision(demo);assert.deepEqual(await post(batch),{added:1,skipped:2});
  assert.equal(state.writes,1);assert(h.current(a));assert.notEqual(h.revision(demo),revision);
  const after=h.revision(demo);assert.deepEqual(await post(batch),{added:0,skipped:3});assert.equal(h.revision(demo),after);
  assert.deepEqual((await get({enabled:true})).keys.map(k=>k.id),['A','C']);assert(!('cherrySwitch' in await get({enabled:true})));
  assert.equal(state.row.apiKeys[1].label,'fixture-label-B');assert(!state.row.apiKeys.at(-1).isEnabled);
  for(const keys of [[],['not valid'],Array(1001).fill('fixture-too-many')])await assert.rejects(post({cherryAppendKeys:keys,enable:true}));
  await assert.rejects(post({...batch,key:'bad'}),/strict schema/);await assert.rejects(put({cherryManage:{},keys:[]}),/strict schema/);
  await assert.rejects(get({cherryReview:'delete',enabled:true}),/strict schema/);
  const native={key:'fixture-escaped\\,one,two|three',label:'fixture-label-D'};
  assert((await post(native)).apiKeys.every(item=>!Object.hasOwn(item,'key')));assert.equal(state.row.apiKeys.at(-1).key,native.key);
  const rev=h.revision(demo);assert.notEqual(after,rev);await post(native);assert.equal(h.revision(demo),rev);
  const patch=(updates,check)=>request('PATCH',updates,check===undefined?undefined:{cherryCheck:check},'A');
  await patch({label:'fixture-rename',key:'  fixture-value-A  '});assert(h.current(a));assert.equal(h.revision(demo),rev);
  const b=receipt('B');state.failDb=true;
  for(const op of [()=>patch({key:'fixture-fail'}),()=>put({keys:[]}),()=>request('DELETE',null,null,'A'),()=>post({cherryAppendKeys:['fixture-fail'],enable:true}),remove])await assert.rejects(op(),/db rollback/);
  state.failDb=false;assert(h.current(a)&&h.current(b));assert.equal(h.revision(demo),rev);
  await assert.rejects(put({keys:[entry('A'),entry('A')]}),/duplicate/);await assert.rejects(patch({key:entry('B').key}),/duplicate/);
  store[auto]=true;h.fail(a,'balance',402);assert(!state.row.apiKeys[0].isEnabled);assert(!h.current(a));assert(h.current(b));
  const stamp=JSON.stringify([store[health][0].at,'balance',402,false]);await patch({isEnabled:true});
  assert(store[health][0].historical&&store[health][0].reenabledAt);h.success(receipt());assert(store[health][0].recoveredAt);
  assert((await patch({isEnabled:false},stamp)).cherrySkipped);assert((await request('DELETE',null,{cherryCheck:stamp},'A')).cherrySkipped);
  const active=receipt(),c=receipt('C'),keys=structuredClone(state.row.apiKeys);keys[0].key=' fixture-edited ';keys[1].isEnabled=true;keys.splice(2,1);
  store[health].push(flag('B'),flag('C'));await put({keys});assert.equal(state.row.apiKeys[0].key,'fixture-edited');
  assert(!h.current(active)&&!h.current(b)&&!h.current(c));assert.equal(store[health].length,1);assert(store[health][0].reenabledAt);
  const single=receipt();await patch({key:'fixture-edited-again'});assert(!h.current(single));
  store[health].push(flag('A'));await request('DELETE',null,{cherryCheck:JSON.stringify([101,'balance',402,true])},'A');assert(!state.row.apiKeys.some(x=>x.id==='A'));
  const pending=receipt('B');store[marks]=[{p:demo,k:'B'},{p:'other',k:'B'}];await remove();assert(!h.current(pending));assert.deepEqual(store[marks],[{p:'other',k:'B'}]);
  assert(!JSON.stringify([store,logs]).includes('fixture-'));await assert.rejects(set('unrelated',37),/不支持/);
  console.log('PASS native CRUD, append, guards, rollback, receipt invalidation and re-enable history');
}
async function verifyTransactions(code){
  const {svc,h,cache,state,store,receipt,get,put,request}=fixture(code,Array.from({length:1000},(_,i)=>entry(String(i+1),i!==1)));
  const choose=async()=>{const {proof}=await get({cherryStartId:'3',ordinal:3});return {id:'3',ordinal:3,proof}};
  const start=await choose();assert.deepEqual(await put({cherryStart:start}),{changed:true});assert.equal(cache.get('settings.provider.demo.last_used_key_id'),'1');
  assert.equal(svc.resolveApiKey(demo).apiKeySelection.id,'3');assert.equal(svc.resolveApiKey(demo).apiKeySelection.id,'4');
  assert.equal(await get({cherryStartId:'2',ordinal:2}),null);state.row.apiKeys[2].label='changed';assert(!(await put({cherryStart:start})).changed);
  const first=receipt('1'),view=async()=>(await get()).cherrySwitch;
  const toggle=async(action,ids,blocked=[],v)=>put({cherrySetEnabled:{action,ids,blocked,stamp:(v||await view()).stamp}});
  const snap=await view();assert(!JSON.stringify(snap).includes('fixture-'));state.failDb=true;
  await assert.rejects(toggle('only',['2']),/db rollback/);state.failDb=false;assert(h.current(first));assert.equal((await view()).restore,null);
  const writes=state.writes;assert.deepEqual(await toggle('only',['2']),{changed:true,up:1,down:999,enabled:1,skip:0});assert(!h.current(first));assert.equal(state.writes,writes+1);
  assert(!(await toggle('only',['3'],[],snap)).changed);assert((await toggle('only',['3'])).changed);
  const undo=await view();assert.equal(undo.restore.length,999);store[health]=[flag('1')];assert(!(await toggle('restore',undo.restore)).changed);
  assert.equal((await toggle('restore',undo.restore,['1'])).skip,1);assert(!state.row.apiKeys[0].isEnabled);assert.equal((await view()).restore,null);
  assert(!(await toggle('only',['1'],['1'])).changed);assert.equal(cache.get('settings.provider.demo.last_used_key_id'),'4');
  store[health]=state.row.apiKeys.map(k=>flag(k.id));store[health].push({...flag('1'),p:'elsewhere'});
  async function review(action){const r=await get({cherryReview:action});return r.keys.flatMap((k,i)=>r.cherryChecks[i]?[{id:k.id,proof:r.cherryChecks[i].proof}]:[])}
  const apply=(action,items)=>put({cherryManage:{action,items}}),items=await review('delete');assert.equal(items.length,1000);assert(!JSON.stringify(items).includes('fixture-'));
  assert.equal((await apply('picked',items.slice(0,1))).done,0);await assert.rejects(apply('delete',[items[0],items[0]]));
  const pending=receipt('6');state.failDb=true;await assert.rejects(apply('delete',items),/db rollback/);state.failDb=false;
  assert(h.current(pending));assert.equal(state.row.apiKeys.length,1000);assert.equal(store[health].length,1001);
  state.row.apiKeys[0].key='fixture-replaced';state.row.apiKeys[1].label='different';store[health][2].historical=true;store[health][3].at++;store[health].push(flag('5'));
  const before=[state.tx,state.writes,state.prefWrites];assert.deepEqual(await apply('delete',items),{done:995,skipped:5,cleanupFailed:false});
  assert.deepEqual([state.tx,state.writes,state.prefWrites],before.map(n=>n+1));assert(!h.current(pending));assert.equal(state.row.apiKeys.length,5);
  assert.equal((await apply('pause',await review('pause'))).done,1);assert(!state.row.apiKeys[3].isEnabled);
  state.failPrefs=true;assert.deepEqual(await apply('picked',await review('picked')),{done:4,skipped:0,cleanupFailed:true});assert.equal(state.row.apiKeys[0].id,'5');
  for(const provider of ['cherryai','cherryai-subscription'])for(const op of [()=>svc.cherryAppendKeys(provider,['fixture-more'],true),()=>svc.cherrySetEnabled(provider,{}),()=>svc.cherryStartCheck(provider,'1',1),()=>svc.cherryReviewIssues(provider,'pause')])assert.throws(op,/managed/);
  await assert.rejects(request('PUT',{cherryManage:{}},null,null,'cherryai'),/managed/);
  state.row.authConfig={type:'oauth'};await assert.rejects(toggle('off',['5']),/API/);assert.equal(await get({cherryStartId:'5',ordinal:1}),null);
  state.row.presetProviderId='github';await assert.rejects(get(),/not found/);
  const bulk=fixture(code,[entry('1'),entry('2',false),entry('3'),entry('4',false)]);bulk.store[health]=[flag('2')];
  const whole=async action=>{const snap=(await bulk.get()).cherrySwitch,rows=(await bulk.get()).keys;return bulk.put({cherrySetEnabled:{action,ids:rows.map(k=>k.id),blocked:['2'],stamp:snap.stamp}})};
  const beforeOn=[bulk.state.tx,bulk.state.writes],enable=await whole('on');
  assert.deepEqual(enable,{changed:true,up:1,down:0,enabled:3,skip:1});assert.deepEqual([bulk.state.tx-beforeOn[0],bulk.state.writes-beforeOn[1]],[1,1]);
  assert.equal(bulk.state.row.apiKeys.find(k=>k.id==='2').isEnabled,false);
  const beforeOff=[bulk.state.tx,bulk.state.writes],disable=await whole('off');
  assert.deepEqual(disable,{changed:true,up:0,down:3,enabled:0,skip:0});assert.deepEqual([bulk.state.tx-beforeOff[0],bulk.state.writes-beforeOff[1]],[1,1]);
  assert(bulk.state.row.apiKeys.every(k=>!k.isEnabled));
  console.log('PASS native cursor, atomic switches/restore, stale proofs, 1,000-key review, cleanup, all-on/all-off single transactions and access controls');
}
async function verifyPrefs(code){
  const {store,state,h,set,receipt,flush}=fixture(code);
  const old={...flag('A'),historical:true},dup={...old,k:'B'},other={...old,p:'other'};store[health]=[old,dup,dup,other,flag('C')];
  const drop={cherryHistory:'clear',providerId:demo,drop:store[health].map(r=>JSON.stringify(r))};
  const change={cherryBalance:'set',providerId:demo,enabled:true};
  for(const [k,v] of [[mode,change],[health,drop]])await assert.rejects(set(k,v,{}),/untrusted/);
  assert.equal(state.prefWrites,0);assert.equal(await set(health,drop),1);assert.deepEqual(store[health],[dup,dup,other,flag('C')]);assert.equal(await set(health,drop),0);
  await assert.rejects(set(health,{...drop,drop:[0]}));await assert.rejects(set(mode,{...change,enabled:1}));
  await assert.rejects(set(mode,{...change,providerId:'other'}),/余额提醒设置不正确/);assert.deepEqual(store[mode],[]);
  store[mode]=['other'];assert(await set(mode,change));assert(await set(mode,change));assert.deepEqual(store[mode],['other',demo]);
  store[auto]=true;const stale=receipt(),fresh=h.step(receipt());h.fail(fresh,'balance',403);h.success(stale);flush();
  assert.equal(state.writes,0);assert.equal(store[notices].length,1);assert.deepEqual(Object.keys(store[notices][0]).sort(),['at','k','p','status']);
  h.success(receipt());flush();assert.deepEqual(store[notices],[]);await set(mode,{...change,enabled:false});assert.deepEqual(store[mode],['other']);
  const r=receipt(),ticket=h.ticket(demo,'A'),until=Date.now()+60000;h.note401(r,'auth',false);flush();assert.equal(store[notes][0].source,'request');
  h.defer(demo,r,until,429,false);h.defer(demo,r,until+1,429,true);assert.equal(h.deadline(demo,'A'),until+1);
  h.fail(r,'balance',402);flush();assert(!ticket());assert(!state.row.apiKeys[0].isEnabled);assert.deepEqual(store[notes],[]);
  assert.equal(h.cooldown(demo,receipt('B')).until,until);assert.equal(h.cooldown(demo,receipt()).until,until+1);assert(!JSON.stringify(store).includes('fixture-'));
  console.log('PASS trusted-only preferences, exact history, advisory ordering, health notes and retained deadlines');
}
async function verifyRotation(code){
  const f=fixture(code,Array.from({length:200},(_,i)=>entry(String(i+1))));
  const before=structuredClone(f.state.row),checked=await f.get({cherryStartId:'150',ordinal:150});
  assert.deepEqual(await f.put({cherryStart:{id:'150',ordinal:150,proof:checked.proof}}),{changed:true});
  const selected=Array.from({length:401},()=>f.svc.resolveApiKey(demo).apiKeySelection.id);
  assert.deepEqual(selected,Array.from({length:401},(_,i)=>String((149+i)%200+1)));
  assert.deepEqual(f.state.row,before);assert.equal(f.state.writes,0);
  assert.deepEqual(f.store[marks].map(({p,k})=>({p,k})),[{p:demo,k:'150'}]);
  const ticket=f.h.ticket(demo,'150'),receipt=f.receipt('150');
  await f.request('PATCH',{key:'fixture-replacement-150'},undefined,'150');
  assert(!ticket()&&!f.h.current(receipt));
  f.h.fail(receipt,'balance',402);f.h.success(receipt);f.flush();
  assert.deepEqual(f.store[health],[]);assert.deepEqual(f.store[notices],[]);
  assert.equal(f.cache.get('settings.provider.demo.last_used_key_id'),'150');
  console.log('PASS 200-key native rotation from 150 for 401 dispatches, no list writes and stale-result isolation');
}
async function verifyAuth(code){
  const f=fixture(code),{h,store,state,receipt,flush}=f;
  store[auto]=true;
  const one=receipt();h.fail(one,'invalid',401);h.fail(one,'invalid',401);h.fail(one,'invalid',401);
  assert.equal(store[health].length,0);assert(state.row.apiKeys[0].isEnabled);
  h.fail(receipt(),'invalid',401);assert.equal(store[health].length,0);
  h.fail(receipt(),'invalid',401);assert.equal(store[health].length,1);assert(!state.row.apiKeys[0].isEnabled);
  await f.request('PATCH',{isEnabled:true},undefined,'A');
  const old=receipt(),fresh=h.step(receipt());
  h.fail(fresh,'inactive',401,{source:'request',code:'USER_INACTIVE',detail:'not-active'});
  const red=structuredClone(store[health][0]);
  assert.equal(red.reason,'inactive');assert.equal(red.code,'USER_INACTIVE');assert.equal(red.action,'paused');
  assert(!state.row.apiKeys[0].isEnabled);assert(state.row.apiKeys[2].isEnabled);
  h.success(old);flush();assert.deepEqual(store[health][0],red);
  assert(!JSON.stringify(store).includes('fixture-'));
  store[auto]=false;const c=receipt('C');h.fail(c,'banned',401,{source:'request',code:'USER_BANNED'});
  assert(state.row.apiKeys[2].isEnabled);assert.equal(store[health].find(x=>x.k==='C').action,'mark');
  console.log('PASS independent invalid-key evidence, confirmed user state, exact-key auto-pause, late success and disabled auto-pause');
}
async function run(){const code=compile();await verifyCrud(code);await verifyTransactions(code);await verifyPrefs(code);await verifyRotation(code);await verifyAuth(code)}
module.exports={fixture,compile,entry,resetClock:()=>{globalThis.setTimeout=nativeSetTimeout}};
if(require.main===module)run().catch(error=>{console.error(error.stack);process.exitCode=1}).finally(()=>{globalThis.setTimeout=nativeSetTimeout});
