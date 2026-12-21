'use strict';
// 2.2.10 Windows: ModelService exports Z as .n; main.js imports that chunk as l.
// Keep the old helpers in a private scope. Read chunk bindings lazily just as
// the native methods do, including the native mutation/availability guards.
const {createLocalHealth}=require('./health.cjs');
const {cherryKeyToken,cherryAppendKeys,cherryCanChange,cherryDropHistory}=require('./key-batch.cjs');
const issues=require('./key-issues.cjs'), switches=require('./key-switch.cjs'), route=require('./key-route.cjs');

function changeProvider(s,once){
  const helpers=[cherryKeyToken,cherryAppendKeys,...Object.values(issues),...Object.values(switches),...Object.values(route)];
  const kit=`const cherryProviderKit=(()=>{
    const require_Application={get application(){return i.n}},require_v4={get v4(){return a.t}},
      require_message={get userProviderTable(){return o.A},get eq(){return o.et}},
      assertManagedCherryProviderMutationAllowed=J,assertProviderAvailable=Y,rotationCacheKey=Pc;
    ${helpers.map(fn=>fn.toString()).join('\n')}
    return {cherryAppendKeys,cherrySwitchView,cherrySetEnabled,cherryReviewIssues,cherryManageIssues,cherryStartCandidate,cherryStartRotation};
  })();`;
  const init='var Z=new class{';
  s=once(s,init+'rethrowOrderError(',kit+init+`
    cherryAppendKeys(p,keys,enable){const result=cherryProviderKit.cherryAppendKeys(p,keys,enable);if(result.added)this.cherryHealth.changed(p);return result}
    cherrySwitchView(p,entries){return cherryProviderKit.cherrySwitchView(this,p,entries)}
    cherrySetEnabled(p,request){return cherryProviderKit.cherrySetEnabled(this,p,request)}
    cherryReviewIssues(p,action){return cherryProviderKit.cherryReviewIssues(this,p,action)}
    cherryManageIssues(p,payload){return cherryProviderKit.cherryManageIssues(this,p,payload)}
    cherryStartCheck(p,id,ordinal){return cherryProviderKit.cherryStartCandidate(this,p,id,ordinal)}
    cherryStart(p,plan){return cherryProviderKit.cherryStartRotation(this,p,plan)}
    rethrowOrderError(`);
  const register='Ha(`ProviderService`,Z);';
  s=once(s,register,`Z.cherryHealth=(${createLocalHealth.toString()})(Z,()=>i.n.get('PreferenceService'));`+register);

  // Capture the diff inside the original synchronous transaction, after native
  // normalization. Only publish health changes if the transaction committed.
  const add='return s?K.info(`Added API key to provider`';
  s=once(s,add,'if(s)this.cherryHealth.changed(e);'+add);
  s=once(s,'replaceApiKeys(e,t){','replaceApiKeys(e,t){const cherryChanges=[];');
  s=once(s,'let[r]=n.select(q).from(o.A)','let[r]=n.select({...q,apiKeys:o.A.apiKeys}).from(o.A)');
  s=once(s,'let i=Ac(t),[a]=n.update(o.A)',`let i=Ac(t);
    const cherryNext=new Map(i.map(k=>[k.id,k]));
    for(const prev of r.apiKeys??[]){
      const item=cherryNext.get(prev.id);
      if(!item||item.key!==prev.key)cherryChanges.push([prev.id,'remove']);
      else if(item.isEnabled!==prev.isEnabled)cherryChanges.push([prev.id,item.isEnabled?'reenable':'disable']);
    }
    let [a]=n.update(o.A)`);
  const replaced='return K.info(`Replaced provider API keys`';
  s=once(s,replaced,'this.cherryHealth.replaced(e,cherryChanges);'+replaced);
  s=once(s,'updateApiKey(e,t,n){','updateApiKey(e,t,n){let cherryReplaced=false,cherryToggle=false;');
  const trim='let c=n.key?.trim();';
  s=once(s,trim,trim+`cherryReplaced=n.key!==void 0&&c!==a[s].key;cherryToggle=n.isEnabled!==void 0&&n.isEnabled!==a[s].isEnabled;`);
  const updated='return K.info(`Updated API key`';
  s=once(s,updated,`if(cherryReplaced)this.cherryHealth.clear(e,t);
    else if(cherryToggle&&n.isEnabled===true)this.cherryHealth.reenable(e,t);
    else if(cherryToggle&&n.isEnabled===false)this.cherryHealth.clear(e,t,true);`+updated);
  const removed='return K.info(`Deleted API key from provider`';
  s=once(s,removed,'this.cherryHealth.clear(e,t);'+removed);
  const deleted='K.info(`Deleted provider`,{providerId:e})';
  return once(s,deleted,'this.cherryHealth.clear(e,null,true),this.cherryHealth.forgetMarks(e,null),'+deleted);
}

function changeHandlers(s,once){
  // Existing trusted Data API routes only. Mixed payloads must still fail the
  // native strict schemas. No change to the enabled-only list or auth config.
  const routes=',gae={"/providers":{';
  s=once(s,routes,`,cherryCanChange=(()=>{
    const require_Application={get application(){return t.n}},require_ModelService={get providerService(){return l.n}};
    return ${cherryCanChange.toString()}
  })()`+routes);
  const list='let n=uae.parse(t??{});';
  s=once(s,list+'return{keys:l.n.getApiKeys(e.providerId,n)}',`if(t?.cherryStartId!==void 0&&Object.keys(t).length===2&&Object.hasOwn(t,'ordinal'))return l.n.cherryStartCheck(e.providerId,t.cherryStartId,t.ordinal);
    if(t?.cherryReview!==void 0&&Object.keys(t).length===1)return l.n.cherryReviewIssues(e.providerId,t.cherryReview);
    ${list}const keys=l.n.getApiKeys(e.providerId,n);return n.enabled?{keys}:{keys,cherrySwitch:l.n.cherrySwitchView(e.providerId,keys)}`);
  const post='let n=pae.parse(t);',put='let n=mae.parse(t);';
  s=once(s,post,`if(t?.cherryAppendKeys!==void 0&&Object.keys(t).length===2&&Object.hasOwn(t,'enable'))return l.n.cherryAppendKeys(e.providerId,t.cherryAppendKeys,t.enable);`+post);
  s=once(s,put,`if(t&&Object.keys(t).length===1){
    if(t.cherrySetEnabled!==void 0)return l.n.cherrySetEnabled(e.providerId,t.cherrySetEnabled);
    if(t.cherryStart!==void 0)return l.n.cherryStart(e.providerId,t.cherryStart);
    if(t.cherryManage!==void 0)return l.n.cherryManageIssues(e.providerId,t.cherryManage);
  }`+put);
  const guard='if(query?.cherryCheck!==void 0&&!cherryCanChange(e.providerId,e.keyId,query.cherryCheck))return {cherrySkipped:true};';
  s=once(s,'PATCH:async({params:e,body:t})=>{let n=hae.parse(t);','PATCH:async({params:e,body:t,query})=>{let n=hae.parse(t);'+guard);
  s=once(s,'DELETE:async({params:e})=>l.n.deleteApiKey(e.providerId,e.keyId)','DELETE:async({params:e,query})=>{'+guard+'return l.n.deleteApiKey(e.providerId,e.keyId)}');

  const trusted='this.assertTrustedSender(e,r.x.Preference_Set)';
  return once(s,trusted+',await this.set(t,n)',trusted+`;
    if(t==='chat.retry.local_health_v2'&&n?.cherryHistory==='clear'){
      ${cherryDropHistory.toString()}
      const before=this.get(t),next=cherryDropHistory(before,n.providerId,n.drop);
      if(next.length!==before.length)await this.set(t,next);
      return before.length-next.length;
    }
    if(t==='chat.retry.local_balance_notice_only_v1'&&n?.cherryBalance==='set'){
      const {providerId,enabled}=n;
      if(typeof providerId!=='string'||!providerId.trim()||providerId.length>512||typeof enabled!=='boolean'||Object.keys(n).length!==3)throw Error('余额提醒设置不正确');
      const current=this.get(t);
      if(!Array.isArray(current)||current.some(p=>typeof p!=='string'))throw Error('原有设置不可用');
      if(current.includes(providerId)!==enabled)await this.set(t,enabled?[...current,providerId]:current.filter(p=>p!==providerId));
      return this.get(t).includes(providerId)===enabled;
    }
    await this.set(t,n)`);
}
function apply(ctx){
  const name=ctx.find('out/main/ModelService-','Ha(`ProviderService`,Z);');
  ctx.change(name,'密钥服务',changeProvider);
  ctx.change('out/main/main.js','密钥路由与本地健康设置',changeHandlers);
}
module.exports={apply};
