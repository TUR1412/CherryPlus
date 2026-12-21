'use strict';
// Use the verified stock archive and isolated slices of its emitted functions.
// Synthetic models, history and memory-only cache. No Electron, storage or IPC.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const ctx=require('./modules/v2210-base.cjs').open();
require('./modules/v2210-conversation.cjs').apply(ctx);
const ui='out/renderer/assets/', chatName=ctx.find(ui+'chat-','function Gs({enabled:e,runtimeModel:t,'),
  agentName=ctx.find(ui+'useAgentConversationBootstrap-','updateAgentDefault:');
const chat=ctx.get(chatName),agent=ctx.get(agentName),stockChat=ctx.text(chatName),stockAgent=ctx.text(agentName);
const stream=ctx.get(ctx.find('out/main/streamManager-','function resolveAssistantModelId(e,t)'));
const model=ctx.get(ctx.find('out/main/model-','Invalid UniqueModelId format:'));
const runtime=ctx.get(ctx.find(ui+'useAgentChatRuntimeState-','onModelSelectProp:E'));
assert.deepEqual([...ctx.parts.keys()],[chatName,agentName]);
for(const [name,{rules}] of ctx.parts){
  const patched=ctx.get(name);
  const syntax=spawnSync(process.execPath,['--input-type=module','--check'],{input:patched,encoding:'utf8',windowsHide:true});
  assert.equal(syntax.status,0,syntax.error?.message||syntax.stderr);
  let code=ctx.text(name);
  for(const {from,to,count} of rules){assert.equal(code.split(from).length-1,count);code=code.split(from).join(to)}
  assert.equal(code,patched);console.log('Syntax and rule replay OK:',name,rules.length,'rules');
}
function part(code,start,end){
  const i=code.indexOf(start),j=code.indexOf(end,i+start.length);
  assert(i>=0&&j>i,start+' ... '+end);return code.slice(i,j);
}
const load=(scope,src)=>Function(...Object.keys(scope),'"use strict";'+src)(...Object.values(scope));
const {di,parse}=load({},part(model,'function fe(e){return typeof e==`string`','var Y=t.custom')+
  part(model,'function me(e){let t=e.indexOf(`::`)','var he=[')+'return {di:fe,parse:me}');
const models=['red','blue','green'].map(providerId=>({providerId,id:providerId+'::same',modelId:'same',name:'Same',image:providerId!=='blue'}));
const [a,b,defaultModel]=models,lookup=id=>models.find(m=>m.id===id);
const cache=new Map(),draft=load({di,s:{get:k=>cache.get(k),set:(k,v)=>cache.set(k,v)}},
  'const '+part(chat,'Is=864e5,Ls=e=>','function Gs({')+'return {read:Bs,write:Ws}');
let assistantDefault=defaultModel.id,globalDefault=defaultModel.id;
const resolve=load({require_model:{d:parse},require_ModelService:{t:{getByKey:(p,m)=>lookup(p+'::'+m)}},
  assistantDataService:{getById:id=>{assert.equal(id,'shared');return {modelId:assistantDefault}}},
  require_Application:{n:{get:()=>({get:()=>globalDefault})}}},
  part(stream,'function resolveModels(e,t)','function resolvePersistentSiblingsGroupId(')+`return (r,t)=>{
    ${part(stream,'let a=t.mentionedModelIds?.[0],{assistantId:o,defaultModelId:s}=!r?.assistantId',',c=t.trigger===`submit-message`')};
    return resolveModels(t.mentionedModelIds,s).map(m=>m.id)
  }`);

// Deterministic commit scheduler. Keep refs, memo dependencies and effect
// cleanups across topic changes, including the frame before layout effects.
function scheduler(){
  const slots=[];let index,dirty,layout,effects;
  const changed=(i,deps)=>!slots[i]||deps.some((v,j)=>!Object.is(v,slots[i].deps[j]));
  const useMemo=(fn,deps)=>{const i=index++;if(changed(i,deps))slots[i]={deps,value:fn()};return slots[i].value};
  const effect=(queue,fn,deps)=>{const i=index++;if(!changed(i,deps))return;const previous=slots[i];slots[i]={deps};
    queue.push(()=>{previous?.cleanup?.();slots[i].cleanup=fn()})};
  return {useMemo,useCallback:(fn,deps)=>useMemo(()=>fn,deps),useRef:v=>slots[index++]??={current:v},
    useState(initial){const i=index++;if(!slots[i])slots[i]=[initial,next=>{
      const old=slots[i][0],v=typeof next==='function'?next(old):next;
      if(!Object.is(old,v)){slots[i][0]=v;dirty=true}
    }];return slots[i]},
    useLayoutEffect:(fn,deps)=>effect(layout,fn,deps),useEffect:(fn,deps)=>effect(effects,fn,deps),useEffectEvent:f=>f,
    render(fn){let result,first,runs=0;do{
      index=0;dirty=false;layout=[];effects=[];result=fn();first??=result;
      layout.forEach(run=>run());effects.forEach(run=>run());assert(++runs<12,'selector did not settle');
    }while(dirty);return {...result,first}},
    close(){for(const slot of slots)slot.cleanup?.()}
  };
}
function composer(src,linked=true){
  const Q=scheduler(),writes=[],prepares=[];
  const view=load({Q,nc:[],models,read:draft.read,br:m=>m.image,Qt:()=>({}),Pr:()=>({providers:[]}),
    wr:()=>undefined,Ne:async model=>{writes.push(model.id)},Rn:()=>{},zn:{current:0},Fn:null,Bn:'default',
    Ji:v=>{const ref=Q.useRef(v);ref.current=v;return ref},_n:()=>{prepares.push('history')},dn:{},fn:{},h:{},sn:{},fr:{}},`
    ${part(src,'function Gs({','var Ks=50,qs=')}
    return (e,Le,i,jn,Mn,Yt,J)=>{
      const m=e,x=true,s=${linked?'"shared"':'null'},G=s&&!Mn?{id:s,modelId:jn?.id??null}:undefined,Nn=G?.id??null,
        r=Le?.id,Re=false,u=[],y='home',p=Q.useMemo(()=>read(m),[m]),[V,be]=Q.useState([]),Jt=models;
      let ${part(src,'Wt=(0,Q.useRef)({mentionedModelIds:[...p.mentionedModelIds]',',{models:Jt,isLoading:Yt}')};
      ${part(src,'let Jn=(0,Q.useCallback)(e=>{if(!e||!G)return;', 'let rr=')}
      let ${part(src,'hr=(0,Q.useCallback)(()=>{let e=_n(),t=dn.current;',',Gr=(0,Q.useMemo)(')};
      let ${part(src,'Xr=(0,Q.useMemo)(()=>({scopeKey:e,supportsImageInput:Fr,',';(0,Q.useLayoutEffect)(()=>{f?.(lt?null:Xr)')};
      const previous=Q.useRef(m);
      Q.useLayoutEffect(()=>{if(previous.current!==m){previous.current=m;let n=p;
        ${part(src,'Wt.current={mentionedModelIds:[...n.mentionedModelIds]',',W(n.files)')};
      }},[m]);
      const payload={${part(src,'mentionedModels:Wr.length?',',reasoningEffortSelection:')}};
      return {...Xr,models:Nr,ids:payload.mentionedModels,restore:Z,hydrate:Qn,saved:()=>Wt.current,
        submit:async()=>{${part(src,'Cr&&await Jn(Cr)',',i=await Va(n,t)')};return payload.mentionedModels}};
    }`);
  return {writes,prepares,close:Q.close,
    visit:(topic,history,{pending=false,model=defaultModel,loading=false,draftPending=false,locked}={})=>
      Q.render(()=>view(topic,history,pending,model,loading,draftPending,locked&&{lockedMentionedModels:locked}))};
}
function expected(state,selection,linked){
  const ids=selection.map(m=>m.id);
  assert.deepEqual(state.mentionedModelSelectorValue.map(m=>m.id),ids);
  assert.deepEqual(state.submittedMentionedModels.map(m=>m.id),state.ids??[]);
  assert.deepEqual(resolve({assistantId:linked?'shared':null},{trigger:'submit-message',mentionedModelIds:state.ids}),ids);
}
async function testChat(){
  const stock=composer(stockChat);stock.visit('A',a).onMentionedModelsSelect([a]);stock.visit('A',a);
  stock.visit('B',b);assert.equal(stock.visit('A',a).mentionedModelSelectorValue[0].id,b.id);
  assert.deepEqual(stock.writes,[a.id]);stock.close();
  assert.equal(chat.split('onModelSelect:vr,onMentionedModelsSelect:_r').length-1,3);
  assert.equal(chat.split('placement:t,useMentionedModelSelector:!0,').length-1,2);
  assert(chat.includes('providerFailed:te&&!Qr,currentModel:Rr,filter:rc,onSelect:vr'));
  for(const [start,end] of [['function $o({model:e','function es({assistantId:e'],['{canAddImageFile:di',',gi=(0,Q.useRef)(m)'],
    ['Ba=(0,Q.useCallback)(e=>{let t=I(e,{files:me',',lo=(0,Q.useCallback)(async(e,t)=>{let n=fa(e)']]){
    assert.equal(part(chat,start,end),part(stockChat,start,end),'native picker / attachment / queue code changed');
  }
  for(const linked of [true,false]){
    cache.clear();const c=composer(chat,linked),visit=c.visit;
    const first=visit('A',a);first.onMentionedModelsSelect([a]);expected(visit('A',a),[a],linked);
    expected(visit('B',b),[b],linked);expected(visit('A',a),[a],linked);
    const count=c.prepares.length;
    first.onModelSelect(b);first.onMentionedModelsSelect([b]);first.onMentionedModelMultiSelectModeChange(true);
    first.onMentionedModelSelectorRestore();first.hydrate([b],true);first.restore([b],[b],true);
    expected(visit('A',a),[a],linked);assert.equal(c.prepares.length,count);
    for(let i=0;i<40;i++){
      const topic=i%2?'A':'B',model=i%2?a:b;
      const pending=visit(topic,undefined,{pending:true});
      for(const state of [pending.first,pending]){
        assert.deepEqual(state.mentionedModelSelectorValue,[]);assert.deepEqual(state.mentionedModels,[]);
        assert.equal(state.ids,undefined);assert.equal(state.mentionedModelMultiSelectMode,false);
      }
      const ready=visit(topic,model);expected(ready,[model],linked);assert.equal(ready.supportsImageInput,model.image);
    }
    expected(visit('A',a,{model:b}),[a],linked);
    const cold=visit('cold',undefined,{pending:true,loading:true,model:null});cold.onModelSelect(b);
    cold.hydrate([a],false);cold.hydrate(null,false);expected(visit('cold',a),[b],linked);
    const multi=visit('multi',a);multi.onMentionedModelMultiSelectModeChange(true);multi.onMentionedModelsSelect([a,b]);
    const both=visit('multi',a);expected(both,[a,b],linked);assert.equal(both.mentionedModelMultiSelectMode,true);
    assert.equal(both.supportsImageInput,false);assert.deepEqual(visit('multi',a,{locked:[defaultModel,a]}).models,[defaultModel,a]);
    draft.write('saved',{...draft.read('saved'),text:'fixture',files:[{name:'test.png'}],knowledgeBaseIds:['kb'],...both.saved()});
    both.onMentionedModelMultiSelectModeChange(false);expected(visit('multi',a),[a],linked);
    const restored=visit('saved',b);expected(restored,[a,b],linked);assert.equal(restored.mentionedModelMultiSelectMode,true);
    restored.onModelSelect(b);const single=visit('saved',a);expected(single,[b],linked);assert.equal(single.mentionedModelMultiSelectMode,false);
    single.onMentionedModelSelectorRestore();expected(visit('saved',a),[defaultModel],linked);
    assert.deepEqual(visit('fresh').saved().mentionedModelIds,[]);expected(visit('fresh'),[defaultModel],linked);
    const loading=visit('saved',a,{draftPending:true});assert.deepEqual(loading.models,[]);assert.equal(loading.ids,undefined);
    assert.deepEqual(loading.saved().mentionedModelIds,[a.id,b.id]);loading.onMentionedModelsSelect([b]);
    expected(visit('saved',a),[b],linked);assert.deepEqual(visit('saved',a).saved().mentionedModelIds,[b.id]);
    const remount=composer(chat,linked);expected(remount.visit('saved',b),[a,b],linked);
    assert.deepEqual(draft.read('saved').files,[{name:'test.png'}]);assert.equal(draft.read('saved').text,'fixture');
    assert.deepEqual(draft.read('saved').knowledgeBaseIds,['kb']);remount.close();
    draft.write('removed',{...draft.read('removed'),mentionedModelIds:['gone::same']});
    expected(visit('removed',b),[defaultModel],linked);
    const edit=visit('edit',b);edit.restore([a,b],[a,b],true);expected(visit('edit',b),[a,b],linked);
    expected(visit('follow'),[defaultModel],linked);
    globalDefault=assistantDefault=b.id;expected(visit('follow',undefined,{model:b}),[b],linked);
    assistantDefault=null;globalDefault=null;
    const empty=visit('empty',undefined,{model:null});assert.deepEqual(empty.models,[]);assert.equal(empty.ids,undefined);
    const topic={assistantId:linked?'shared':null};
    assert.throws(()=>resolve(topic,{trigger:'submit-message'}),/no model configured|No default model/);
    empty.onModelSelect(b);const picked=visit('empty',undefined,{model:null});
    assert.deepEqual(resolve(topic,{trigger:'submit-message',mentionedModelIds:await picked.submit()}),[b.id]);
    assert.equal(assistantDefault,null);assert.equal(globalDefault,null);assert.deepEqual(c.writes,[]);
    assistantDefault=globalDefault=defaultModel.id;c.close();
    console.log('Chat OK:',linked?'shared assistant':'no assistant','/ 40 switches, late history/draft, multi, locked, attachments, null default');
  }
}
async function testAgent(src,patched){
  const owner={id:'agent',type:'pi-durable',model:a.id},A={id:'A',agentId:owner.id,model:null},B={...A,id:'B'},writes=[];
  const visible=load({},'return (e,a)=>'+part(src,'e?.model??(a?a.model:o?s:void 0)',',{model:l,isLoading:u}'));
  const target=load({},'return (o,r,s=false,c=null)=>{const '+part(stream,'m=s&&!c,h=o.type===`local`',',g=null;if(h)')+';return h}');
  const handlers=[...src.matchAll(/onModelSelect:(e=>Ht\(e(?:,!0)?\))/g)].map(m=>m[1]);assert.equal(handlers.length,2);
  const choose=load({G:{useCallback:f=>f},mt:async p=>{writes.push('owner');owner.model=p.model;return true},
    ft:async p=>{writes.push(p.id);(p.id==='A'?A:B).model=p.model;return true}},`return (q,J,X,Q,ve=false)=>{
    let W,open,Be=false;const Ie=v=>W=v,Ve=v=>Be=v,Re=v=>open=v,we=()=>{};
    let ${part(src,'Vt=(0,G.useCallback)(({sessionId:e,agentId:t,model:n,updateAgentDefault:r})',',Ut=(0,G.useCallback)')};
    const confirm=${part(src,'async()=>{q&&W&&W.sessionId===q.id', '})]})},it=')};
    return {top:${handlers[0]},composer:${handlers[1]},profile:Ht,pending:()=>open&&W,confirm,move:s=>q=s}
  }`);
  const start=(session,empty=true,skip=false)=>choose(session,owner,lookup(visible(session,owner)),empty,skip);
  await start(B).composer(b);assert.equal(visible(B,owner),b.id);assert.equal(target(owner,B),b.id);
  assert.equal(visible(A,owner),patched?a.id:b.id);assert.equal(target(owner,A),patched?a.id:b.id);
  if(!patched){assert.deepEqual(writes,['owner']);return}
  assert.deepEqual(writes,['B']);assert.equal(target(owner,B,true),a.id);
  const existing=start(A,false);await existing.top(defaultModel);assert.equal(existing.pending().updateAgentDefault,false);
  assert.equal(existing.pending().sessionId,A.id);assert.equal(visible(A,owner),a.id);
  existing.move(B);await existing.confirm();assert.deepEqual(writes,['B']);
  existing.move(A);await existing.confirm();assert.equal(visible(A,owner),defaultModel.id);
  await start(B,false,true).composer(a);await start(B).profile(b);
  assert.deepEqual(writes,['B','A','B','B']);assert.equal(target(owner,A),defaultModel.id);assert.equal(target(owner,B),b.id);
  assert.equal(owner.model,a.id);assert.equal(target(owner,A,true),a.id);assert.equal(target({...owner,type:'local'},B),null);
  assert.equal(src.replaceAll('onModelSelect:e=>Ht(e)','onModelSelect:e=>Ht(e,!0)'),stockAgent);
  assert.equal(runtime.split('onModelSelect:jr').length-1,2);assert(runtime.includes('if(E){await E(n);return}'));
  console.log('Agent OK: stock reproduced; both pickers, confirmation + session guard, profile, local and scheduled targets');
}
(async()=>{await testChat();await testAgent(stockAgent,false);await testAgent(agent,true)})().catch(e=>{console.error(e);process.exitCode=1});
