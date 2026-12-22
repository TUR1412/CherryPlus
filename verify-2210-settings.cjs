'use strict';
// Run with Node 22. Only pinned code fragments with synthetic, in-memory state;
// no app, user cache, IPC, provider requests or real timers.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {defaults}=require('./modules/settings.cjs');
const ctx=require('./modules/v2210-base.cjs').open();
require('./modules/v2210-settings.cjs').apply(ctx);
const ui='out/renderer/assets/';
const moduleName=(prefix,key)=>ctx.find((['streamManager','AgentSessionMessageService'].includes(prefix)?'out/main/':ui)+prefix+'-',key);
const bundle=(p,key)=>ctx.get(moduleName(p,key));
const main=ctx.get('out/main/main.js'),general=bundle('general','setting-general-retry-enabled');
const messages=bundle('MessageContent','chat.retry-status-block'),agent=bundle('AgentSessionMessageService','y.literal(`retrying`)');
const uiParts=bundle('uiParts','t(`retrying`)'),stream=bundle('streamManager','chat.retry.enabled');
const part=(s,start,end)=>{const i=s.indexOf(start),j=s.indexOf(end,i+start.length);assert(i>=0&&j>i,`${start} ... ${end}`);return s.slice(i,j)};
const load=(scope,src)=>Function(...Object.keys(scope),'"use strict";\n'+src)(...Object.values(scope));
const no=()=>false,noop=()=>undefined;
assert.equal(main,ctx.text('out/main/main.js'));
assert.equal(ctx.parts.size,7);
for(const [name,{rules}] of ctx.parts){
  let source=ctx.text(name);
  for(const {from,to,count} of rules){
    assert(from.length<500&&count===1);assert.equal(source.split(from).length,2);
    source=source.split(from).join(to);
  }
  assert.equal(source,ctx.get(name));
  const check=spawnSync(process.execPath,['--check','--input-type=module'],{input:source,encoding:'utf8',windowsHide:true});
  assert.equal(check.status,0,check.error?.message||check.stderr.slice(-500));
}
console.log('Verified 2.2.10: 7 modules, exact rule replay and syntax PASS');

// Parse the contiguous chapter of default entries only; never execute the app.
const native={'chat.retry.backoff_enabled':true,'chat.retry.enabled':false,'chat.retry.fallback_model_ids':[],'chat.retry.max_attempts':3};
const readDefaults=s=>load({},'return {'+part(s,'"chat.retry.backoff_enabled":','"chat.save.knowledge.last_base_id"')+'}');
const all=readDefaults(stream);
for(const p of ['streamManager','preferenceSchemas','useLanguageSync']){
  const name=moduleName(p,'chat.retry.enabled');
  assert.deepEqual(readDefaults(ctx.text(name)),native);
  assert.deepEqual(readDefaults(ctx.get(name)),{...native,...defaults});
  assert.equal(ctx.parts.get(name).rules.length,1);
}
const pref=bundle('PreferenceService','PreferenceService');
assert(pref.includes('from"./'+moduleName('preferenceSchemas','chat.retry.enabled').split('/').pop()+'"')&&pref.includes('u.default[e]'));
assert.equal(Object.keys(defaults).length,15);
function seed(data,rows){
  const Seeder=load({te:require('node:crypto'),a:{Xa:{default:data}},ja:'table'},part(main,'function Aa(e){return(0,te.createHash)','var joe=')+';return '+part(main,'class{name=`preference`;description=`Insert default preference values`',',za=r.t.withContext'));
  const instance=new Seeder();
  instance.run({select:()=>({from:()=>({all:()=>rows.slice()})}),insert:()=>({values:added=>({run:()=>rows.push(...added)})})});
  return instance.version;
}
const rows=[{scope:'default',key:'chat.retry.local_continuous_v1',value:false},{scope:'other',key:'chat.retry.local_idle_minutes_v350',value:10}];
const version=seed(native,[]),plusVersion=seed(all,rows);assert.notEqual(version,plusVersion);
assert.equal(seed(all,rows),plusVersion);assert.equal(rows.length,Object.keys(all).length+1);
assert.deepEqual(Object.fromEntries(rows.filter(r=>r.scope==='default').map(r=>[r.key,r.value])),{...all,'chat.retry.local_continuous_v1':false});
console.log('Stock seeder version, insert-only defaults and renderer fallback maps PASS');

const jsx=(tag,props,key)=>({tag,props:props??{},key}),runtime={jsx,jsxs:jsx,Fragment:'Fragment'};
const createElement=(tag,props,...children)=>jsx(tag,{...props,children:children.length===1?children[0]:children},props?.key);
function nodes(el){return Array.isArray(el)?el.flatMap(nodes):el?.tag?[el,...nodes(el.props.children)]:[]}
const find=(el,tag)=>nodes(el).find(x=>x.tag===tag);
function hooks(){
  let i=0;const slots=[];
  const memo=fn=>fn();
  return {createElement,Fragment:'Fragment',memo:f=>f,useCallback:f=>f,useMemo:memo,useSyncExternalStore:(_,get)=>get(),useId:()=>'uuid',
    useState(v){const k=i++;if(!(k in slots))slots[k]=typeof v==='function'?v():v;return [slots[k],n=>{slots[k]=typeof n==='function'?n(slots[k]):n}]},
    useRef(current){return slots[i++]??={current}},
    useEffect(fn,deps){const k=i++,old=slots[k];if(!old||deps.some((v,i)=>v!==old.deps[i])){old?.dispose?.();slots[k]={deps,dispose:fn()}}},
    draw(fn){i=0;return fn()},close(){for(const slot of slots)slot?.dispose?.()}};
}
async function settings(){
  const saved={...structuredClone(defaults),'chat.retry.local_atomic_v34':false,'chat.retry.local_empty_v350':false,'chat.retry.local_fast_transient_v1':false,'chat.retry.local_429_mode_v2':'race','chat.retry.local_independent_v2':true};
  const written=[],read=new Set(),providers=[];
  const R=hooks(),scope={R,z:runtime,T:'row',S:'title',w:'separator',o:'help',m:'switch',s:'input',a:'button',M:{model:'model'},
    g:k=>{read.add(k);return [saved[k],async value=>{written.push(k);saved[k]=value}]},
    we:(query,options)=>{assert.equal(query,undefined);providers.push(options.enabled);return {providers:[{id:'demo',name:'Demo'}]}}};
  const source=part(general,'const CP360RetryLimit=', 'function Ee(');
  assert.doesNotMatch(source,/抢资源|独立账户|PVP|local_(?:fast_transient|atomic|429_mode|empty|independent)/);
  const limit=load(scope,source+'return CP360RetryLimit;');
  assert.match(general,/Ge&&\(0,z\.jsxs\)\(z.Fragment,\{children:\[\(0,z.jsx\)\(w,\{className:`my-2 bg-border\/70`\}\),\(0,z.jsx\)\(CP360RetryLimit,\{language:rt,finite:/);
  assert(general.includes('value:qe,onBlur:e=>void Je(e??1)')&&general.includes('checked:Ye,onCheckedChange:e=>void Xe(e)')&&general.includes('value:G,onSelect:e=>void Ze(e)')&&general.includes('value:et,onBlur:e=>void tt(e??2)'));
  const finite=jsx('finite',{}),pane=(language='zh-CN')=>R.draw(()=>limit({finite,language}));
  assert.equal(pane().props['data-cp360-settings'],'');
  assert.equal(nodes(pane()).filter(e=>e.tag==='switch').length,1);
  for(const word of ['冷却','权限','安全','工具','计费'])assert(find(pane(),'help').props.content.includes(word),word);
  assert.equal(find(pane(),'switch').props['aria-label'],'无限重试');
  assert.equal(find(pane('en'),'switch').props['aria-label'],'Unlimited retries');
  assert.equal(find(pane(),'details').props.open,undefined);assert.equal(find(pane(),'finite'),undefined);
  const idle=()=>find(find(pane(),'details'),'select').props;
  assert.equal(idle().value,'5');assert.deepEqual(idle().children.map(x=>x.props.value),['1','3','5','10']);
  idle().onChange({target:{value:'invalid'}});assert.equal(idle().value,'5');
  idle().onChange({target:{value:'3'}});assert.equal(idle().value,'3');
  find(pane(),'switch').props.onCheckedChange(false);
  assert.equal(find(pane(),'finite'),finite);assert.equal(find(pane(),'details'),undefined);
  find(pane(),'switch').props.onCheckedChange(true);assert.equal(idle().value,'3');
  assert.deepEqual(written,['chat.retry.local_idle_minutes_v350','chat.retry.local_continuous_v1','chat.retry.local_continuous_v1']);
  assert.deepEqual([...read],['chat.retry.local_continuous_v1','chat.retry.local_idle_minutes_v350']);
  function child(name){const item=nodes(find(pane(),'details')).find(e=>e.tag.name===name);assert(item);R.close();const isolated=hooks();Object.assign(R,isolated);return ()=>R.draw(()=>item.tag(item.props))}
  const codes=child('CherryRetryCodesField');
  const input=()=>find(codes(),'input').props;
  input().onChange({target:{value:'401, 403'}});assert(input()['aria-invalid']);await input().onBlur();assert.equal(written.length,3);
  input().onChange({target:{value:'408， 5xx 408'}});await input().onBlur();assert.equal(saved['chat.retry.local_codes_v1'],'408, 5xx');
  const rules=child('CherryRules');
  find(rules(),'button').props.onClick();assert.deepEqual(providers,[false]);
  nodes(rules()).find(e=>e.props.children==='本地测试').props.onClick();assert.equal(providers.at(-1),true);
  function test(status,message){
    const set=(label,value)=>nodes(rules()).find(e=>e.props['aria-label']===label).props.onChange({target:{value}});
    set('HTTP 状态码',String(status));set('测试错误文字',message);
    return nodes(rules()).find(e=>e.props.role==='status').props.children;
  }
  assert.match(test(500,'Upstream HTTP/2 stream failed'),/等待后重试/);
  assert.match(test(429,'rate_limit_exceeded'),/冷却/);
  assert.match(test(403,'permission_denied'),/停止/);
  assert.match(test(401,'invalid_api_key'),/停止/);
  assert.match(test(503,'content_policy_violation'),/安全拦截/);
  assert.match(test(503,'do not retry'),/不重试/);
  assert.match(test(403,'billing_error insufficient_quota'),/60 秒.*单 Key 不自动停用/);
  assert.equal(written.length,4);R.close();
  console.log('Single switch, stock finite/image/fallback/backoff, advanced settings, offline rules and compatibility PASS');
}

// Evaluate only the bundled, import-free Zod implementation and the effective
// union expressions. No main process initialization, app preload or IPC.
function schemas(){
  const lib=bundle('schemas','ZodDiscriminatedUnion');
  const z=load({e:def=>Object.defineProperties({},Object.fromEntries(Object.entries(def).map(([k,get])=>[k,{get}])))},
    part(lib,'function t(e){let t=Object.values(e)','export{')+';return {string:xl,number:Eu,literal:Ad,object:ad,array:nd,enum:Dd,discriminatedUnion:pd}');
  const parser=load({y:z},'return '+part(agent,'y.discriminatedUnion(`state`,[y.object({state:y.literal(`preview`)',',gr=y.object('));
  const rendered=load({l:z.discriminatedUnion,e:z.object,t:z.literal,r:z.string,s:z.array,c:z.number,a:z.enum},'return '+part(uiParts,'l(`state`,[e({state:t(`preview`)', ';var A=e('));
  for(const union of [parser,rendered]){
    for(const item of [plain,progress,settled,preview('a'.repeat(65537)),{...progress,cherry:{firstAt:1,history:Array(6).fill(row)}}])assert.deepEqual(union.parse(item),item);
    for(const item of [preview('x'.repeat(65538)),preview(null),{state:'retrying'},{state:'unknown'},...[[{...row,why:'invalid'}],[{...row,wire:'invalid'}],[{...row,kind:'invalid'}],[],Array(7).fill(row)].map(history=>({...progress,cherry:{firstAt:1,history}}))])assert.equal(union.safeParse(item).success,false);
    assert.deepEqual(union.parse({...plain,cherry:{firstAt:1,history:[{...row,extra:'discard'}]}}).cherry.history,[row]);
  }
  console.log('Both RetryPartDataSchema unions: native events, optional metadata, 1–6 rows and preview size PASS');
}
const row={n:1,at:1000,wait:3000,http:503,why:'busy',kind:'safe',keyNo:1,nextNo:1,total:2};
const latest={...row,n:2,at:5000,wait:15000,http:429,why:'limited',kind:'cooldown',wire:'responses-config',nextNo:2};
const plain={state:'retrying',modelId:'demo',attempt:2,reason:'sample'},progress={...plain,cherry:{firstAt:1000,history:[row,latest]}},settled={state:'settled'},preview=text=>({state:'preview',text});
const md='## 草稿\n\n| A | B |\n|---|---|\n| 1 | **2** |';
const retry=data=>({type:'data-retry',id:'retry',data});
function status(){
  const Q=hooks(),timers=new Map();let now=5000,language='zh';
  const pp=load({Q,$:runtime,Ta:'ChatMarkdown',ft:'icon',q:()=>({t:s=>s,i18n:{language}}),Date:{now:()=>now},
    setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn},clearTimeout:key=>timers.delete(key)},
    part(messages,'const CP360RetryLine=', 'function mp(')+'return pp;');
  const render=data=>pp({data,partId:'slot'});
  assert.equal(render(settled),null);
  assert.equal(render(plain).props.title,plain.reason);
  for(const history of [[],[null],Array(7).fill(row)])assert.equal(render({...plain,cherry:{firstAt:0,history}}).props.title,plain.reason);
  assert.equal(render(preview(md)).props.block.content,md);
  assert.equal(render(preview('a'.repeat(65538))),null);
  const live=render(progress);assert.equal(live.tag.name,'CherryRetryLine');
  const card=(last=latest)=>Q.draw(()=>live.tag({details:{firstAt:1000,history:[row,last]}}));
  const button=()=>find(card(),'button').props;
  assert.equal(card().props['data-cp360-retry'],'');assert.equal(card().props['data-cp360-phase'],'countdown');
  assert.match(button()['aria-label'],/请求限流.*已选 Responses.*冷却.*第 2 次重试.*准备切换 Key 1 → 2.*15 秒后发送/);
  assert.equal(button()['aria-expanded'],false);button().onClick();assert.equal(button()['aria-expanded'],true);
  assert.deepEqual(nodes(card()).filter(e=>e.tag==='li').map(e=>e.props['data-retry-row']),[2,1]);
  assert.equal(nodes(card()).find(e=>e.props['data-retry']==='history').tag,'div');
  assert.deepEqual(nodes(card()).map(e=>e.props['data-cp360-part']).filter(Boolean),['mode','action']);
  function advance(ms){assert.equal(timers.size,1);const [task]=timers.keys();timers.delete(task);now+=ms;task()}
  advance(14400);assert.match(button()['aria-label'],/0\.6 秒/);advance(600);assert.equal(card().props['data-cp360-phase'],'ready');
  const sent={...latest,startedAt:now};assert.equal(card(sent).props['data-cp360-phase'],'waiting');
  assert.match(find(card(sent),'button').props['aria-label'],/已切换至 Key 2.*等待响应/);
  for(const [why,label] of [['empty','空回复'],['stream','连接中断'],['tool-input','工具参数断流'],['tool-route','工具协议不兼容'],['shared-quota','额度等待'],['key-changed','密钥已变更']])assert(find(card({...sent,why}),'button').props['aria-label'].includes(label));
  advance(281000);assert.match(JSON.stringify(card(sent)),/可能额外计费/);language='en';assert.match(find(card(sent),'button').props['aria-label'],/Awaiting response/);
  now=5000;card();assert.equal(timers.size,1);Q.close();assert.equal(timers.size,0);
  console.log('Stock status fallback, countdown, dispatch, history, long-wait warning and timer cleanup PASS');
}

// Exercise MessageContent's snapshot and addressed-row paths, not a model
// of the patch. Use the real fold, parent filter, projection and render calls;
// React, unrelated tool UI and external services are inert stand-ins.
function renderer(source){
  const list=bundle('MessageListProvider',' as tt');
  const tree=load({S:e=>e!==null&&typeof e==='object'},part(list,'function It(e,t){let n=e[t]', 'function Bt(e,t){let n;')+
    part(list,'var xn=(e,t)=>({key:e,size:1,item:t})','function En(e,t,n)')+'return {ge:zt,L:xn,P:Sn,k:Cn,w:wn,Ce:Tn}');
  let parts,active,keep,reader;
  const Q=hooks();Q.use=k=>k==='Wi'?new Set():reader;
  const env={...tree,Q,$:runtime,Fi:()=>parts,he:()=>({isActiveTurnProcessing:active,isStreamLive:active}),re:noop,
    ue:()=>({keepIntermediateAssistantText:keep,collapseCompletedToolHistory:true}),pe:()=>({}),ni:{ownsRowParts:no,getPartId:noop},
    q:()=>({t:s=>s}),Z:e=>e.type==='dynamic-tool',Hn:e=>e.toolName,T:noop,S:noop,N:noop,z:noop,
    V:no,se:noop,La:no,Yo:{isResultPart:no},rs:no,Qo:no,Mi:()=>[],Bn:e=>e.type==='file',Vr:no,dr:no,uc:()=>[],gr:()=>({all:[]}),
    Qa:()=>({}),$r:(m,i)=>m.id+i,oc:no,rc:noop};
  for(const name of ['Wi','Us','tc','eh','Nt','Kf','$m','Qm','Zp','Zf','ju','Ta','ft'])env[name]=name;
  const {ph,pp,Ls}=load(env,[
    part(source,'function eo(e,t){if(e.length===0)return;', 'var Q=e(t())'),
    part(source,'var is=new Set([`TodoWrite`','var Rs=new'),
    part(source,'function Id(e,t,n){if(!e||!t)return e??t','var Ld=Object.freeze'),
    part(source,'function nf(e,t){if(e.kind===`explore-fold`','function ff({data:e,live:t=!1})'),
    part(source,source.includes('const CP360RetryLine=')?'const CP360RetryLine=':'var pp=Q.memo(({data:e})','function mp('),
    part(source,'function Qp(e){return Bn(e)','var Em=Q.memo('),
    part(source,'function Am(e,t,n,r,i){let a=e.type','function Gm(e){for('),
    part(source,'var th=Q.memo(function({collapseCompletedToolHistory:',',nh=[],rh='),
    part(source,'var sh=()=>()=>{},ch=()=>void 0',',mh=Q.memo('),
    'return {ph,pp,Ls};'].join(';\n'));
  const runs=r=>r?[r.first,...tree.k(r.middle),...(r.last?[r.last]:[])]:[];
  return (input,options={})=>{
    parts=input;active=options.active??true;keep=!!options.keep;
    const ids=options.ids??input.map((_,i)=>'slot-'+i);
    const snapshot={slots:ids.map(partId=>({partId}))};
    reader=options.live?{read:id=>parts[ids.indexOf(id)],row:()=>({getSnapshot:()=>snapshot,subscribe:noop})}:undefined;
    const message={role:'assistant',status:active?'pending':'success',id:'reply',partIds:options.ids,...options.message};
    const view=Q.draw(()=>ph({message,hoistAttachments:!!options.hoist})).props.children;
    const root=Q.draw(()=>view.tag(view.props)),body=[],keys=[],tail=[];
    const add=(p,k)=>{body.push(p);keys.push(k)};
    const panel=find(root,'Qm')?.props,layout=panel?.liveLayout;
    if(layout){
      for(const group of runs(layout.history)){
        if(group.kind==='inline')add(group.entry.part,group.entry.key);
        else for(const run of runs(group.runs))for(const e of tree.k(run.entries))add(e.part,e.key);
      }
      for(const e of tree.k(layout.tail))add(e.part,e.key);
    }else if(panel){
      const items=active?panel.projectedLiveItems:Ls(panel.entries,{keepIntermediateAssistantText:keep}).items;
      for(const item of items)for(const e of item.kind==='part'?[item.entry]:item.entries)add(e.part,e.partId??e.index);
    }
    const animation=find(root,'Nt');
    for(const leaf of nodes(root).filter(n=>n.tag===pp)){
      assert(!nodes(animation).includes(leaf),'transient draft must not be retained by AnimatePresence');
      assert.equal(leaf.key,leaf.props.partId);tail.push({id:leaf.key,rendered:pp(leaf.props)});
    }
    return {body,keys,tail,placeholder:!!root.props.placeholder,entries:panel?.entries,open:layout?.openTail};
  };
}
function previews(){
  const view=renderer(messages),before=renderer(ctx.text(moduleName('MessageContent','chat.retry-status-block')));
  const put=Function('state','dataChunk',part(ctx.text('node_modules/ai/dist/index.js'),'const existingUIPart = dataChunk.id','onData == null'));
  const strip=load({},part(stream,'function stripTransientStatusParts(e)','function finalizeInterruptedParts(')+'return stripTransientStatusParts');
  const original={type:'text',text:'first',state:'done'},thought={type:'reasoning',text:'note',state:'done'},tool={type:'dynamic-tool',toolName:'mock',state:'output-available'},last={type:'text',text:'answer',state:'streaming'};
  const state={message:{parts:[original]}};
  put(state,retry(preview('old')));put(state,retry(settled));state.message.parts.push(thought,tool,last);put(state,retry(progress));put(state,retry(preview(md)));
  const parts=Object.freeze(state.message.parts.map(p=>Object.freeze(structuredClone(p))));
  assert.equal(parts.length,5);assert.equal(parts[1].data.text,md);
  const formal=[original,thought,tool,last],ids=['a','slot','b','c','d'];
  function check(v,key){
    assert.equal(v.placeholder,false);assert.equal(v.tail.length,1);assert.equal(v.tail[0].id,key);
    assert.deepEqual(v.tail[0].rendered,jsx('Ta',{block:{id:'retry-preview-'+key,content:md,status:'streaming'},linkifyFilePaths:true}));
  }
  for(const live of [false,true]){
    for(const keep of [false,true]){
      const options={live,keep,ids};
      assert.deepEqual(before(parts,options).body,parts);
      const v=view(parts,options);check(v,'slot');
      assert.deepEqual(v.body,formal);assert.deepEqual(v.keys,['a','b','c','d']);
      if(live)assert.equal(v.open,'d');else assert.deepEqual(v.entries.map(e=>e.index),[0,2,3,4]);
      assert.deepEqual(view(formal,{live,keep}),before(formal,{live,keep}));
    }
    const only=view([retry(preview(md))],{live});check(only,live?'slot-0':'reply-part-0');assert.deepEqual(only.body,[]);
    const wait=view([retry(progress),last],{live});assert.equal(wait.placeholder,false);assert.equal(wait.tail[0].rendered.tag.name,'CherryRetryLine');assert.deepEqual(wait.body,[last]);
    const native=view([retry(plain)],{live});assert.equal(native.tail[0].rendered.props.title,plain.reason);
    assert.equal(view([retry(preview(md)),last,retry(settled)],{live}).tail.length,0);
    assert.equal(view([retry(settled)],{live}).placeholder,true);
    assert.equal(view([{...retry(preview(md)),providerMetadata:{cherry:{hidden:true}}}],{live}).tail.length,0);
    check(view([retry(preview('stale')),last,retry(preview(md))],{live}),live?'slot-2':'reply-part-2');
    const nested={...retry(preview('nested')),parentToolUseId:'outer'},image={type:'file',mediaType:'image/png',url:'memory:image'};
    const mixed=view([nested,retry(preview(md)),image,last],{live,hoist:true});check(mixed,live?'slot-1':'reply-part-1');assert.deepEqual(mixed.body,[last]);
  }
  assert.equal(view(parts,{ids,live:true,message:{isFilteredSlice:true,partIds:['a','d']}}).tail.length,0);
  assert.equal(view([retry(preview(md))],{message:{role:'user'}}).tail.length,0);
  put(state,retry(settled));const saved=strip(state.message.parts);assert.deepEqual(saved,formal);assert.equal(strip(saved),saved);
  for(const active of [true,false]){
    const done=view(state.message.parts,{active});assert.deepEqual(done.body,formal);assert.equal(done.tail.length,0);
  }
  console.log('SDK put, native strip, addressed rows and snapshots: tail order, stable IDs, no stale drafts, filters and placeholders PASS');
}
(async()=>{await settings();schemas();status();previews()})().catch(error=>{console.error(error.stack);process.exitCode=1});
