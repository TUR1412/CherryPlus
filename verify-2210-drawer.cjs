'use strict';
// Offline only. Never evaluate the archive entry points or mount a real app.
// Evaluate just the emitted components/hooks with synthetic data and fake IPC.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const ctx=require('./modules/v2210-base.cjs').open();
require('./modules/v2210-drawer.cjs').apply(ctx);
const {apply:decorate,style}=require('./modules/v2210-ui.cjs');decorate(ctx);
const asset=name=>'out/renderer/assets/'+name+'.js';
const settings=asset('ProviderSettings-By3_89ry'),providers=asset('useProvider-Bl2CfsNf');
const ui=ctx.get(settings),hook=ctx.get(providers);
const testSource=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
function between(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,'Missing fixture boundary '+a);return s.slice(i,j)}
function build(scope,body){return new Function(...Object.keys(scope),'"use strict";\n'+body)(...Object.values(scope))}
const stylesheet='out/renderer/assets/useWebSearchFallbackNotice-W6-_gNgg.css';
assert.deepEqual([...ctx.parts.keys()].sort(),[settings,providers,stylesheet].sort());
assert(ctx.text('out/renderer/windows/main/index.html').includes(stylesheet.split('/').pop()));
assert(ctx.get(stylesheet).includes(style));assert(!style.includes('@import'));
for(const marker of ['data-cp360-keys','data-cp360-key-row','data-cp360-protocols','data-cp360-provider-list'])assert(ui.includes(marker)&&style.includes(marker));
for(const feature of [':focus-visible','@container cp360-drawer','prefers-reduced-motion:reduce','prefers-reduced-motion:no-preference','var(--background-subtle)'])assert(style.includes(feature));
console.log('PASS: scoped styles, compact drawer, keyboard focus, accessibility and reduced motion markers');
for(const [name,part] of ctx.parts){
  let replay=ctx.text(name);
  for(const rule of part.rules){
    assert(rule.from.length<1000);assert.equal(replay.split(rule.from).length,rule.count+1);
    replay=replay.split(rule.from).join(rule.to);
  }
  assert.equal(replay,ctx.get(name));
  if(name===stylesheet)continue;
  const syntax=spawnSync(process.versions.bun?'node':process.execPath,['--input-type=module','--check'],{input:replay,encoding:'utf8'});
  assert.equal(syntax.status,0,syntax.stderr?.slice(-600));
}
assert(ctx.text(asset('general-cv_5-wcb')).includes('import{n as g,t as _}from"./usePreference-b8kRf4oN.js"'));
assert(ui.includes('import {n as useCherryHealthPref} from "./usePreference-b8kRf4oN.js";'));
assert(ui.includes('n as p,r as m,s as h,t as g}from"./useProvider-Bl2CfsNf.js"'));
assert(ui.includes('a as ie,c as ae,o as oe}from"./useDataApi-CgbePPyz.js"'));
assert(ui.includes('i,l as a,t as o}from"./DataApiService-CNA4iDlX.js"'));
assert(ui.includes('children:[Se,(0,Q.jsx)(CherryProtocolBatch,{providers:a,disabled:v})]'));
assert(ui.includes('(0,Q.jsx)(Yr,{providerId:e,open:y,onClose:()=>x(!1)},e)'));
assert(ui.includes('(0,Q.jsx)(KeyHealthLink,{providerId:e,entries:h?[]:E,show:()=>x(!0),refresh:cherryRefresh})'));
assert.equal(between(ui,'function Xr(','function Zr('),between(ctx.text(settings),'function Xr(','function Zr('));
assert.equal(between(ui,'te=(0,X.useCallback)(async()=>{if(!i)return;let t=jr.has(m)','let n=t===0,a=e===m'),
  between(ctx.text(settings),'te=(0,X.useCallback)(async()=>{if(!i)return;let t=jr.has(m)','let n=t===0,a=e===m'));
console.log('PASS: pinned 2.2.10, two ESM chunks, exact edit replay, preference/entry bindings, unchanged draft and endpoint save');

async function verifyMutations(){
  const calls=[],result={changed:true},id='fixture-provider-二',base='/providers/:providerId/api-keys';
  const l={useCallback:f=>f},a=(method,route,{refresh})=>({trigger:async arg=>{calls.push({method,route,refresh,arg});return result}});
  const i=(route,options)=>({route,options,refetch:()=>result});
  const code=between(hook,'function p(e){','function m(e,')+between(hook,'function _(e){','function v(e){')+between(hook,'function y(e){','function b(e,');
  const api=build({l,a,i},code+'return {mutate:_,read:y}');
  const read=api.read(id);assert.equal(read.route,base);assert.deepEqual(read.options,{params:{providerId:id}});assert.equal(read.refetch(),result);
  const mutate=api.mutate(id),payload={action:'off',ids:['id-1']},keys=['fixture-001'];
  assert.equal(await mutate.cherryImportKeys(keys,false),result);
  assert.equal(await mutate.cherryManageKeys(payload),result);
  assert.equal(await mutate.cherrySetEnabled(payload),result);
  const patch={isEnabled:true};
  assert.equal(await mutate.updateApiKey('id-1',patch,'check'),result);
  assert.equal(await mutate.deleteApiKey('id-1','check'),result);
  await mutate.updateApiKey('id-1',patch);await mutate.deleteApiKey('id-1');await mutate.addApiKey('fixture-002','test');
  const expect=(method,body,single=false,check=false)=>({method,route:base+(single?'/:keyId':''),refresh:['/providers','/providers/'+id,'/providers/'+id+'/*'],
    arg:{params:{providerId:id,...single&&{keyId:'id-1'}},...body&&{body},...check&&{query:{cherryCheck:'check'}}}});
  assert.deepEqual(calls,[expect('POST',{cherryAppendKeys:keys,enable:false}),expect('PUT',{cherryManage:payload}),expect('PUT',{cherrySetEnabled:payload}),
    expect('PATCH',patch,true,true),expect('DELETE',null,true,true),expect('PATCH',patch,true),expect('DELETE',null,true),expect('POST',{key:'fixture-002',label:'test'})]);
  console.log('PASS: actual useProvider mutations, original provider ID, SWR refresh paths, guarded and native operations');
}

const aliases=between(ui,'const import_react=X,Button=I','function cherryProtocolPlan(');
const mask=between(ctx.text(asset('error-CPsLLEOd')),'function Ct(e){return e?e.length>8?','function wt(');
// Reuse only the isolated fixture and test definitions, NOT the old archive
// loader or CLI. Map their stand-ins to the real minified renderer bindings.
async function verifyKeys(){
  const fixtures=testSource('verify-keys.cjs');
  const tests=between(fixtures,'const jsx=','module.exports=')+between(fixtures,'async function filters()','if(require.main===module)');
  const drawer=between(ui,'var Gr=()=>','function $r(');
  const body=`return (function({X,Q,P,s,m,h,we,$t,Jt,U,Vt,rt,I,_e,At,q,Nt,R,Ge,at,Yt,Ct,o,Ut,Wt,on,yt}){
    const p=null,ie=null,H=null,B=null,Ae=null,z=null,Le=null,Ne=null,re=null,Se=null;
    const J='InputGroupInput',Y='InputGroup',qt='InputGroupAddon',le='Eye',ue='EyeOff',wt='X',W={};
    const setTimeout=()=>0,clearTimeout=()=>{};
    ${aliases}\n${drawer}
    return {ProviderApiKeyListDrawer:Yr,keyOverview,KeyHealthLink,KeyHealthFlag};
  })({X:{...import_react,Fragment:'Fragment'},Q:import_jsx_runtime,P:useTranslation,s:loggerService,m:useProviderApiKeys,h:useProviderMutations,we:(${mask}),
    $t:v4,Jt:useCopyToClipboard,U:apiKeyListClasses,Vt:ProviderSettingsDrawer,rt:ScrollArea,I:Button,_e:Input,At:Switch,q:Tooltip,Nt:HelpTooltip,R:toast,
    Ge:Plus,at:ChevronRight,Yt:ChevronDown,Ct:Search,o:dataApiService,Ut:Check,Wt:Copy,on:PenLine,yt:Trash2})`;
  const suite=build({assert,body,require,HEALTH:'chat.retry.local_health_v2',AUTO:'chat.retry.local_auto_pause_v2',console:{log(){}}},
    tests+'return {mount,text,filters,deletion,history,pause,picked,largeList,picker,switches,providerNotices}');
  for(const test of ['filters','deletion','history','pause','picked','largeList','picker','switches','providerNotices'])await suite[test]();
  const mock={keys:[{id:'present',key:'fixture-present',isEnabled:false}],rows:[],automatic:false};
  const d=suite.mount(mock);d.click('一键导入');
  const field=d.find(n=>n.tag==='textarea').props;
  assert.equal(field.style.WebkitTextSecurity,'disc');
  field.onChange({currentTarget:{value:'fixture-present\r\nfixture-A\nfixture-A\n?\n fixture-B '}});
  assert.match(suite.text(d.render()),/可新增 2 · 已有 1 · 批内重复 1 · 无效 1/);
  assert.doesNotMatch(suite.text(d.render()),/fixture-/);
  const confirm=d.button('确认导入 2 把').onClick;await Promise.all([confirm(),confirm()]);
  assert.deepEqual(d.calls,[['import',2,true]]);assert.equal(d.ids().length,3);assert(!mock.keys[0].isEnabled);
  assert.match(suite.text(d.render()),/已新增 2 把.*重复跳过 2/);
  const empty=suite.mount({keys:[],rows:[],automatic:false});empty.click('一键导入');
  const file=empty.find(n=>n.props.type==='file').props;
  await file.onChange({currentTarget:{files:[{name:'demo.txt',size:12,arrayBuffer:async()=>Buffer.from('fixture-file')}]}});
  assert(empty.button('确认导入 1 把'));empty.click('取消');assert.deepEqual(empty.calls,[]);
  console.log('PASS: emitted drawer, 1,000 synthetic entries, 32-row pages, masked search, draft, dedup/import, cross-page selection, issues/history, rotation, switches/restore, balance, stale and reentry guards');
}

const B={OPENAI_CHAT_COMPLETIONS:'chat',OPENAI_RESPONSES:'responses',ANTHROPIC_MESSAGES:'anthropic',GOOGLE_GENERATE_CONTENT:'google',OPENAI_IMAGE_GENERATION:'image',OPENAI_IMAGE_EDIT:'edit'};
const base={B,Qr:null,H:{},I:'Button',_e:'Input',At:'Switch',q:'Tooltip',Nt:'HelpTooltip',R:{},Ge:'Plus',at:'Right',Yt:'Down',Ct:'Search',Vt:'ProviderSettingsDrawer',
  Ae:p=>({primaryEndpoint:p.defaultChatEndpoint}),z:s=>s.startsWith('https://'),Se:p=>p.name,Le:p=>p.id==='login',Ne:p=>p.id==='managed',re:p=>p.id!=='hidden'};
async function verifyProtocols(){
  const definitions=between(ui,'function cherryProtocolPlan(','function CherryEndpointChooser(');
  const mount=(extra={})=>build({...base,X:extra.import_react,p:extra.useProviderActions,ie:extra.useInvalidateCache,o:extra.dataApiService},
    aliases+definitions+'return {plan:cherryProtocolPlan,apply:cherryProtocolApply,panel:CherryProtocolPanel}');
  const tests=between(testSource('verify-protocols.cjs'),'const {plan,apply}=mount();','verify();');
  await build({mount,assert},tests+'return verify()');
}

async function verifyEndpoints(){
  const chooser=between(ui,'function CherryEndpointChooser(','function In({');
  const request=between(ui,'function Tr(e,t,n){','var Ur=');
  const provider={defaultChatEndpoint:'responses',endpointConfigs:{responses:{baseUrl:'https://source.invalid'},image:{baseUrl:'https://img.invalid'}},settings:{extraHeaders:{test:'keep'}}};
  const slots=[],effects=[],writes=[],errors=[],focused=[];let cursor=0;
  const jsx=(tag,props)=>typeof tag==='function'?tag(props):{tag,props};
  const X={useMemo:f=>f(),useCallback:f=>f,useEffect:f=>effects.push(f),useRef:v=>slots[cursor++]??={current:v},
    useState(init){const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v}]},
    createElement:(tag,props,...children)=>jsx(tag,{...props,children:children.length===1?children[0]:children})};
  const scope={...base,X,Q:{jsx,jsxs:jsx},s:{withContext:()=>({})},P:()=>({t:v=>v}),g:()=>({provider,updateProvider:async p=>writes.push(p)}),un:()=>({syncProviderModels:async()=>{}}),
    R:{error:v=>errors.push(v),success(){}},V:s=>s.trim(),Xt:x=>!Object.keys(x).length,$t:()=>1,requestAnimationFrame:f=>f(),document:{getElementById:id=>({focus:()=>focused.push(id)})},
    p:null,ie:null,o:null,w:'Footer',Ze:{},Je:{},W:{},G:()=>'',tn:'Label',en:'Badge',Y:'InputGroup',J:'Input',wr:'Image',Zt:'Braces',Qt:'List',yt:'Trash'};
  const render=build(scope,aliases+chooser+request+'return Hr');
  const nodes=x=>Array.isArray(x)?x.flatMap(nodes):x?.props?[x,...nodes(x.props.children),...nodes(x.props.footer)]:[];
  function page(open=true){cursor=0;const result=render({open,providerId:'mock',onClose(){}});for(const f of effects.splice(0))f();return nodes(result)}
  const select=f=>{const el=page().find(x=>f(x.props));assert(el,String(f));return el.props};
  const toggle=()=>select(p=>p['aria-expanded']!==undefined).onClick();
  const click=label=>select(p=>p.children===label).onClick();
  const field=()=>select(p=>p.id==='provider-request-config-endpoint-chat');
  page();toggle();assert.equal(select(p=>p.role==='group').children.length,3);
  click('OpenAI Chat Completions');assert.equal(focused[0],field().id);assert.equal(field().value,'');
  field().onChange({target:{value:'bad'}});click('common.save');assert.equal(errors.length,1);assert.equal(writes.length,0);
  field().onChange({target:{value:'https://chat.invalid'}});click('common.save');await Promise.resolve();
  assert.equal(writes.length,1);assert.equal(writes[0].defaultChatEndpoint,'responses');
  assert.deepEqual(writes[0].endpointConfigs,{...provider.endpointConfigs,chat:{baseUrl:'https://chat.invalid'}});
  assert.deepEqual(writes[0].providerSettings.extraHeaders,provider.settings.extraHeaders);
  console.log('PASS: native request drawer, inline chooser, focus, validation, default, other endpoints and headers preserved');
}
(async()=>{await verifyMutations();await verifyKeys();await verifyProtocols();await verifyEndpoints()})().catch(e=>{console.error(e);process.exitCode=1});
