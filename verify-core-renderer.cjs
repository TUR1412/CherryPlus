'use strict';
// Only synthetic data and imports from the independently verified 2.2.11 application.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {open,sha}=require('./modules/v2211-base.cjs');
const sourceMode=process.argv.includes('--source'),ctx=open(),built=path.resolve(sourceMode?'local/ui-subagent':process.argv[2]||'local/final364');
const manifest=sourceMode?null:JSON.parse(fs.readFileSync(path.join(built,'Rules.json'),'utf8'));
const mod=manifest?manifest.sidecars.find(x=>x.name==='renderer.mjs'):{content:require('./core/build-renderer.cjs').source()};
assert(mod,'renderer sidecar is required');
if(manifest){assert.equal(sha(mod.content),mod.sha256);assert.equal(mod.content,require('./core/build-renderer.cjs').source(),'renderer sidecar must match the current source')} 
require('./adapters/2211-renderer.cjs').apply(ctx);require('./adapters/2211-settings.cjs').apply(ctx);
const name=ctx.find('out/renderer/assets/ProviderSettings-','function ProviderApiKeyListDrawer('),ui=ctx.get(name);
const part=ctx.parts.get(name);assert.equal(part.rules.length,1);if(manifest)assert.equal(manifest.parts.find(x=>x.name===name).updated,sha(ui));
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)};
const fixture=fs.readFileSync(path.join(__dirname,'verify-keys.cjs'),'utf8');
const cases=(between(fixture,'const jsx=','module.exports=')+between(fixture,'async function filters()','if(require.main===module)')).replace('stock 2.2.8 injected drawer','external 2.2.11 drawer');
const mask=between(ctx.text(ctx.find('out/renderer/assets/error-','function maskApiKey(')),'function maskApiKey(','function joinApiKeyString(');
const mount=between(ui,'const CherryPlusKeyManager=createCherryPlusKeyManager','function NativeProviderApiKeyListDrawer(');
const body=`const globalThis={window};const setTimeout=()=>0,clearTimeout=()=>{};
${mod.content.replaceAll('export function ','function ')}
const createCherryPlusKeyManager=createKeyManager,cherryPlusUsePreference=useCherryHealthPref;
const Z={...import_react,Fragment:'Fragment'},m=useProviderApiKeys,h=useProviderMutations,P=useTranslation,
 I=Button,_e=Input,kt=Switch,J=Tooltip,Mt=HelpTooltip,R=toast,qt=useCopyToClipboard,Bt=ProviderSettingsDrawer,nt=ScrollArea,W=apiKeyListClasses,
 We=Plus,it=ChevronRight,Jt=ChevronDown,St=Search,Ht=Check,Ut=Copy,an=PenLine,vt=Trash2,
 ApiKeyDraftRow=undefined,ApiKeyDisplayRow=undefined,createEmptyDraft=()=>({id:v4()}),maskStoredApiKey=key=>{const m=(${mask})(key);return m===key?'••••••••':m};
const o={...dataApiService,put:(p,opt)=>{const pref=opt.body.cherryPreference;return pref?window.api.preference.set(pref.key,pref.value):dataApiService.put(p,opt)}};
const oe=(method,route,opt)=>({trigger:async({params,body})=>{
 if(route!=='/providers/:providerId/api-keys')throw Error('unexpected API route');
 const native=h(params.providerId);
 if(body.cherryAppendKeys)return native.cherryImportKeys(body.cherryAppendKeys,body.enable);
 if(body.cherryManage)return native.cherryManageKeys(body.cherryManage);
 if(body.cherrySetEnabled)return native.cherrySetEnabled(body.cherrySetEnabled);
 throw Error('unexpected management request');
}});
${mount}
const {keyOverview,KeyHealthLink,KeyHealthFlag}=(()=>{const import_react=Z;${['keyOverview','KeyHealthLink','KeyHealthFlag'].map(n=>require('./modules/key-controls.cjs')[n].toString()).join('\n')}return {keyOverview,KeyHealthLink,KeyHealthFlag}})();
return {ProviderApiKeyListDrawer,keyOverview,KeyHealthLink,KeyHealthFlag};`;
const suite=new Function('assert','body','require','HEALTH','AUTO',cases+';return {mount,text,nodes,filters,deletion,history,pause,picked,largeList,picker,switches,providerNotices}')(assert,body,require,'chat.retry.local_health_v2','chat.retry.local_auto_pause_v2');
(async()=>{
 for(const n of ['filters','deletion','history','pause','picked','largeList','picker','switches','providerNotices'])await suite[n]();
 const d=suite.mount({keys:[{id:'present',key:'fixture-present',isEnabled:false}],rows:[],automatic:false});d.click('一键导入');
 const field=d.find(n=>n.tag==='textarea').props;assert.equal(field.style.WebkitTextSecurity,'disc');
 field.onChange({currentTarget:{value:'fixture-present\nfixture-A\nfixture-A\n?\nfixture-B'}});
 assert.match(suite.text(d.render()),/可新增 2 · 已有 1 · 批内重复 1 · 无效 1/);assert.doesNotMatch(suite.text(d.render()),/fixture-/);
 const go=d.button('确认导入 2 把').onClick;await Promise.all([go(),go()]);assert.deepEqual(d.calls,[['import',2,true]]);assert.equal(d.ids().length,3);
 const paste=suite.mount({keys:[],rows:[],automatic:false});paste.click('一键导入');
 const textBox=paste.find(n=>n.tag==='textarea');textBox.props.onChange({currentTarget:{value:'fixture-paste-A\nfixture-paste-B'}});
 assert.match(suite.text(paste.render()),/可新增 2/);await paste.click('确认导入 2 把');assert.equal(paste.db.keys.length,2);assert.equal(paste.calls.length,1);
 const drop=suite.mount({keys:[],rows:[],automatic:false});drop.click('一键导入');
 const zone=drop.find(n=>n.props['aria-label']==='粘贴或拖放 API 密钥');assert(zone);
 zone.props.onDragEnter({preventDefault(){},currentTarget:zone.props,dataTransfer:{types:['text/plain']}});
 zone.props.onDrop({preventDefault(){},dataTransfer:{types:['text/plain'],files:[],getData:()=> 'fixture-drop-A\nfixture-drop-B'}});
 assert.match(suite.text(drop.render()),/可新增 2/);await drop.click('确认导入 2 把');assert.equal(drop.db.keys.length,2);assert.equal(drop.calls.length,1);
 console.log('PASS renderer import: paste, drag/drop, dedupe and duplicate-submit guards');
 const bulk=suite.mount();bulk.search('#150');
 const allOff=bulk.find(n=>n.props['aria-label']==='一键关闭当前服务商所有已启用密钥').props;
 assert(!allOff.disabled,'one-click full stop stays visible under a one-key filter');allOff.onClick();
 assert.match(suite.text(bulk.render()),/已启用 225 → 0/);assert.match(suite.text(bulk.render()),/全部分页/);bulk.click('取消');assert.deepEqual(bulk.calls,[]);
 bulk.find(n=>n.props['aria-label']==='一键关闭当前服务商所有已启用密钥').props.onClick();await bulk.click('确认全部停用');
 assert.equal(bulk.calls.length,1);assert.equal(bulk.calls[0][0],'off');assert.equal(bulk.calls[0][1],230);assert.equal(bulk.db.keys.filter(k=>k.isEnabled).length,0);
 const allOn=bulk.find(n=>n.props['aria-label']==='一键启用当前服务商全部可用密钥').props;
 assert(!allOn.disabled);allOn.onClick();assert.match(suite.text(bulk.render()),/已启用 0 → 227/);assert.match(suite.text(bulk.render()),/跳过异常 3 把/);
 await bulk.click('确认启用');assert.equal(bulk.calls.length,2);assert.equal(bulk.calls[1][0],'on');assert.equal(bulk.calls[1][1],230);
 assert.equal(bulk.db.keys.filter(k=>k.isEnabled).length,227);assert(['1','2','3'].every(id=>!bulk.db.keys.find(k=>k.id===id).isEnabled));
 console.log('PASS all-provider buttons ignore filtering, are confirmed, skip three red keys and issue exactly one transaction each');
 const pending=suite.mount(),switchInRow=suite.nodes(pending.row(0)).find(n=>n.tag==='Switch');let finish;
 pending.onUpdate=()=>new Promise(resolve=>{finish=resolve});
 const writing=switchInRow.props.onCheckedChange(false);pending.render(false);pending.render();
 assert(pending.find(n=>Object.hasOwn(n.props,'data-cherryplus-key-manager')).props['aria-busy']);
 finish();await writing;
 assert.equal(pending.find(n=>Object.hasOwn(n.props,'data-cherryplus-key-manager')).props['aria-busy'],false);
 const closed=suite.mount();let finishClosed;
 closed.onUpdate=()=>new Promise(resolve=>{finishClosed=resolve});
 const writingClosed=suite.nodes(closed.row(0)).find(n=>n.tag==='Switch').props.onCheckedChange(false);
 closed.render(false);finishClosed();await writingClosed;closed.render();
 assert.equal(closed.find(n=>Object.hasOwn(n.props,'data-cherryplus-key-manager')).props['aria-busy'],false);
 console.log('PASS drawer close/reopen during and after a pending save clears busy state');
 const code=mod.content.replaceAll('export function ','function '),timers=new Map(),document={documentElement:{lang:'zh-CN'}};
 let fakeNow=10000,nextTimer=0;
 const {createRetryStatus,createRetrySettings}=new Function('Date','setInterval','clearInterval','globalThis',code+';return {createRetryStatus,createRetrySettings}')(
   class extends Date{static now(){return fakeNow}},fn=>{const id=++nextTimer;timers.set(id,fn);return id},id=>timers.delete(id),{document});
 function hooks(factory,props){
   let cursor=0,dirty=false,tree,currentProps=props;const slots=[],effects=[];
   const React={
     createElement:(tag,attrs,...children)=>({tag,props:{...attrs,...(children.length?{children:children.length===1?children[0]:children}:{})}}),
     useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{const next=typeof value==='function'?value(slots[i]):value;if(!Object.is(next,slots[i])){slots[i]=next;dirty=true}}]},
     useEffect(run,deps){const i=cursor++,previous=slots[i];if(previous&&deps.every((d,n)=>Object.is(d,previous.deps[n])))return;effects.push(()=>{previous?.cleanup?.();slots[i]={deps,cleanup:run()}})}
   };
   const Component=factory(React);
   function render(next=currentProps){currentProps=next;for(let n=0;n<8;n++){cursor=0;dirty=false;tree=Component(currentProps);for(const effect of effects.splice(0))effect();if(!dirty)return tree}throw Error('retry render loop')}
   return {render,find:predicate=>suite.nodes(render()).find(predicate),dispose:()=>slots.forEach(slot=>slot?.cleanup?.())};
 }
 const payload={state:'retrying',reason:'HTTP 503 SyntheticMarker',attempt:2,modelId:'demo',cherry:{firstAt:9500,history:[{n:2,at:9000,wait:3000,http:503,why:'server',kind:'independent',keyNo:777,nextNo:888,total:999,error:'HTTP 503 CasePreserved SyntheticMarker'}]}};
 const status=hooks(React=>createRetryStatus({React,Spinner:'Spinner',useTranslation:()=>({t:()=> 'waiting'})}),{data:payload});
 let result=status.render();assert.match(suite.text(result),/SyntheticMarker/);assert.match(suite.text(result),/等待 2 秒后重试/);assert.equal(result.props['data-phase'],'waiting');assert.equal(timers.size,1);
 assert(!status.find(n=>Object.hasOwn(n.props,'data-cherryplus-retry-panel')));
 const announcement=status.find(n=>n.props.role==='status');assert.doesNotMatch(suite.text(announcement),/等待 2 秒/,'countdown must not be announced every second');
 const toggle=()=>status.find(n=>Object.hasOwn(n.props,'data-cherryplus-retry-toggle')).props.onClick();
 toggle();result=status.render();assert.match(suite.text(result),/近期失败/);assert.match(suite.text(result),/CasePreserved SyntheticMarker/);
 assert.doesNotMatch(suite.text(result),/#777|#888|999|independent|独立账号|切换路径|池大小/);
 fakeNow=11500;for(const fn of timers.values())fn();assert.match(suite.text(status.render()),/等待 1 秒后重试/);
 fakeNow=12500;for(const fn of timers.values())fn();assert.match(suite.text(status.render()),/即将再次请求/);
 const sent={...payload,cherry:{...payload.cherry,history:[{...payload.cherry.history[0],startedAt:11800}]}};
 fakeNow=14400;result=status.render({data:sent});assert.equal(result.props['data-phase'],'in-flight');assert.match(suite.text(result),/上次失败：HTTP 503 SyntheticMarker/);assert.match(suite.text(result),/上次失败原因/);assert.match(suite.text(result),/请求已发出 · 已等待 2 秒/);assert.equal(timers.size,1);
 assert(!status.find(n=>Object.hasOwn(n.props,'data-cherryplus-retry-ring')));
 const secrets=['sk-syntheticSecret0123456789','VeryShortSecret','Bearer abcdefghi12345','Abcd0123456789Efgh0123456789Ijkl0123456789','api.example.invalid'];
 const unsafe='HTTP 503 StillReadable · key #777 -> #888 · pool size 999 · switching path private-route · api_key='+secrets[1]+'; '+secrets[0]+'; '+secrets[2]+'; '+secrets[3]+'; https://'+secrets[4]+'/token';
 const unsafePayload={...payload,reason:unsafe,cherry:{history:[{...payload.cherry.history[0],error:unsafe}]}};
 result=status.render({data:unsafePayload});const exposed=suite.text(result);
 assert.match(exposed,/StillReadable/);for(const secret of secrets)assert(!exposed.includes(secret),'credential or URL exposed '+secret);
 assert.doesNotMatch(exposed,/#777|#888|pool size|switching path|private-route|999/);
 const many={...payload,cherry:{history:Array.from({length:12},(_,n)=>({...payload.cherry.history[0],n:n+1,error:'history-entry-'+n}))}};
 result=status.render({data:many});const list=status.find(n=>Object.hasOwn(n.props,'data-cherryplus-retry-history'));assert.equal(suite.nodes(list).filter(n=>n.tag==='li').length,6);assert.doesNotMatch(suite.text(list),/history-entry-[0-5](?:\D|$)/);
 const changed={...payload,reason:'credential #777 switching path secret',cherry:{history:[{...payload.cherry.history[0],why:'key-changed',error:'untrusted secret'}]}};
 result=status.render({data:changed});assert.match(suite.text(result),/正在重新准备请求/);assert.doesNotMatch(suite.text(result),/secret|777|密钥已变更/);
 assert.equal(status.render({data:{state:'settled'}}),null);assert.equal(timers.size,0);
 result=status.render({data:{state:'preview',text:'transient draft'}});assert.match(suite.text(result),/transient draft/);assert.equal(timers.size,0);
 document.documentElement.lang='en-US';result=status.render({data:payload});assert.match(suite.text(result),/Retry in|Retrying now/);assert.equal(status.find(n=>Object.hasOwn(n.props,'data-cherryplus-retry-toggle')).props['aria-expanded'],false);
 result=status.render({data:{state:'retrying',attempt:NaN,cherry:{history:[null,false,'invalid']}}});assert.match(suite.text(result),/Preparing recovery/);assert.doesNotMatch(suite.text(result),/undefined|NaN|Infinity/);assert.equal(timers.size,0);status.dispose();
 assert.match(mod.content,/@media\(prefers-reduced-motion:reduce\)\{\[data-cherryplus-retry-card\][^}]+animation:none!important;transition:none!important/);assert.match(mod.content,/data-cherryplus-key-row/);assert.match(mod.content,/button:focus-visible/);
 console.log('PASS live countdown, in-flight elapsed time, bounded expandable failures, privacy, English, malformed events, timer cleanup and reduced-motion coverage');
 const preferences={'chat.retry.local_continuous_v1':true,'chat.retry.local_idle_minutes_v350':7},saved=[];
 let failSave=false;
 const settings=hooks(React=>createRetrySettings({React,usePreference:key=>[preferences[key],async value=>{if(failSave)throw Error('synthetic save failure');preferences[key]=value;saved.push([key,value])}],Row:'row',Title:'title',Switch:'switch',HelpTooltip:'tooltip'}),{language:'zh-CN',finite:'finite-controls'});
 result=settings.render();assert.match(suite.text(result),/无限重试/);assert.equal(settings.find(n=>n.tag==='select').props.value,5);
 await settings.find(n=>n.tag==='select').props.onChange({target:{value:'3'}});assert.deepEqual(saved,[['chat.retry.local_idle_minutes_v350',3]]);
 await settings.find(n=>n.tag==='switch').props.onCheckedChange(false);assert.match(suite.text(settings.render()),/finite-controls/);
 failSave=true;await settings.find(n=>n.tag==='switch').props.onCheckedChange(true);assert.match(suite.text(settings.render()),/设置未保存/);settings.dispose();
 console.log('PASS preserved unlimited-retry preferences, finite controls, timeout choices and save failures');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
