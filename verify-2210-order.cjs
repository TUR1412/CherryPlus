'use strict';
// Node 22. Only evaluate these pinned JS slices, with synthetic input and an
// in-memory stand-in for the store. No application services or bundle startup.
const assert=require('node:assert/strict');
const ctx=require('./modules/v2210-base.cjs').open();
const mainPath='out/main/main.js',servicePath=ctx.find('out/main/AgentSessionMessageService-');
const asset=name=>ctx.find('out/renderer/assets/'+name+'-');
const section=(s,start,end)=>{
  const a=s.indexOf(start),b=s.indexOf(end,a+start.length);
  assert(a>=0&&b>a,`${start} ... ${end}`);return s.slice(a,b)+'\n';
};
const run=(env,src)=>Function(...Object.keys(env),'"use strict";\n'+src)(...Object.values(env));
const sdk=ctx.text('node_modules/ai/dist/index.js');
const ai=run({},section(sdk,'function isDataUIPart(part) {','var getToolOrDynamicToolName =')+'return {isToolUIPart,isDataUIPart,getToolName}');
const runtime=ctx.text(ctx.find('out/main/dist-','message.text-append'));
const edits=run({},section(runtime,'function b(e){switch(e.type){case`message.parts`:', 'function x(t,n){')+
  section(runtime,'function S(e,t){switch(t.type){case`open`:', 'function C(t,n,r)')+'return {m:b,i:S}');
const storage=ctx.text(ctx.find('out/main/AgentSessionContextService-'));
const body=run({},section(storage,'function Bi(e){return e}function Vi()', 'function Ui(e,t)')+'return {G:Bi,W:Hi}');
const stream=ctx.text(ctx.find('out/main/streamManager-'));
const api=run({},'const '+section(stream,'TERMINAL_TOOL_STATES=new Set(', 'function hasRenderableTurnContent(')+
  section(stream,'function hasAnthropicThinkingCredential(', 'function omitCompactedAnthropicThinking(')+
  section(stream,'function materializeAgentMessage(', 'async function pipeStreamLoop(')+
  'return {d:stripTransientStatusParts,c:dropEmptyContentParts,l:finalizeInterruptedParts,message:materializeAgentMessage,pipe:pipeMessageStream}');
const ui=ctx.text(asset('uiParts')),adapter=ctx.text(asset('agentMessageListAdapter'));
const {marker,hidden}=run({},section(ui,'var W=`data-knowledge-scope`','function Q(e)')+'return {marker:Z,hidden:X}');
// Replay the real addressed part-add / part-put path, its row layout and
// readMessage, stopping before connect() would attach to IPC.
const transport=ctx.text(asset('aiTransport'));
const Projection=run({},section(transport,'function f(e,t){if(t.type===`part-open`)', 'function p(e){')+
  section(transport,'function h(e,t,n){let r=new Map',',b=Object.freeze({status:')+';'+
  section(transport,'function k(e){return e.kind===','var A=new class{')+
  'return class {entries=new Map;partReferences=new WeakMap;rowReferences=new WeakMap;'+
  section(transport,'readMessage(e,t){','entry(e){let t=k(e)')+
  section(transport,'commitParts(e,t,n,r){','connect(e,t){')+
  section(transport,'connect(e,t){let i=n=>{let r=new Map',',a,o=t=>{let n=e.kind===')+';return i} key=k}');
function transportRow(){
  const service=new Projection(),target={kind:'topic',topicId:'agent-session:s'};
  const entry={revision:0,parts:new Map,rows:new Map,subscriptions:new Map,layoutObservers:new Set,pendingRows:new Set,textListeners:new Set};
  service.entries.set(service.key(target),entry);
  const update=service.connect(target,entry);
  return {reset:message=>update({messages:[message]})(),read:m=>service.readMessage(target,m),
    patch:patch=>assert(service.commitParts(target,entry,entry.revision+1,[patch]))};
}
// React elements are inert values. Use the actual adapter, hidden/marker
// checks, row-local MessageContent projection and retry leaf.
function renderer(code){
  const cs=run({Z:ai.isToolUIPart,N:()=>null,Hn:ai.getToolName,Vr:hidden},section(code,'var is=new Set([`TodoWrite`','var ls=new Set(')+'return cs');
  const project=run({w:marker,a:cs},section(adapter,'function X(e,t,n=[]){let r=e.flatMap(', 'function et(e,t,n)')+'return X');
  const display=run({cs,om:new Set,hm:new Map},section(code,'function bm(e,t){let{part:n}=e;', 'function Sm(e)')+'return xm');
  const status=run({Q:{memo:f=>f},q:()=>({t:x=>x}),$:{jsx:(tag,props)=>({tag,props}),jsxs:(tag,props)=>({tag,props})},ft:'icon',Ta:'markdown'},
    section(code,'var pp=Q.memo(({data:e','function mp({messageId:')+'return pp');
  const previews=row=>{
    if(row.message.role!=='assistant')return [];
    const entries=row.parts.map((part,index)=>({part,index,partId:row.partIds[index]}));
    const layout=display(entries,row.message,[],false);
    return (layout.cherryRetryTail??layout.entries).filter(e=>e.part.type==='data-retry').flatMap(e=>{
      const view=status({data:e.part.data,partId:e.partId});return view?[{...e,view}]:[];
    });
  };
  return {project,previews};
}
const id='reply',header={id,role:'assistant'},text=value=>({type:'text',text:value,state:'done'});
const reason=n=>({...text('note-'+n),type:'reasoning'});
const tool=n=>({type:'dynamic-tool',toolName:'mock',toolCallId:'job-'+n,input:{},state:'output-available',output:'ok'});
const source=(id,...parts)=>({id,role:'assistant',parts});
const visible=parts=>parts.filter(p=>p.type==='text'&&p.text.trim()).map(p=>p.text);
const correct=['opening','answer'],reversed=correct.toReversed();
function turn(){
  const steps=24;
  let tid=0,rid=0;
  const final=Array.from({length:steps},(_,i)=>source('step-'+i,text(' '),...(i===1?[text('opening')]:[]),
    ...Array.from({length:[2,0,1,1][i%4]},()=>reason(++rid)),...Array.from({length:1+i%3},()=>tool(++tid))));
  final.push(source('end',text('answer')));
  const live=final.map(s=>source(s.id,...s.parts.filter(p=>p.text!==' ')));
  assert.equal(tid,48);assert.equal(rid,24);assert.equal(final.flatMap(s=>s.parts).length,98);
  return {live,final};
}
function harness(){
  const main=ctx.get(mainPath),service=ctx.get(servicePath);
  let serial=0,root,stored=[],inputs=[],saved,checkpoint;
  const timeline={lastPos:1},mkId=()=>'slot-'+(++serial);
  const store={getStoredMessageParts:()=>stored,getStoredMessagePart:(sid,id,pid)=>stored.find(e=>e.partId===pid)?.payload,
    getStoredMessagePartFacts:()=>stored.map(({partId,pos,payload:p})=>({partId,pos,type:p.type,state:p.state,toolCallId:p.toolCallId,dataId:p.id??null})),
    hasSessionMessage:()=>true,saveInputTimelinePosition:()=>{const pos=timeline.lastPos+1;inputs.push(pos);return pos}};
  const context={...body,b:(_db,rows)=>rows,K:mkId,t:{removedRootSourceIds:()=>[],context:()=>({sessionId:'s',projectionState:{root}}),
    saveRootProjectionTx:(_db,_sid,cp)=>{checkpoint=cp}}};
  // Keep only the synthetic input positions, and apply the emitted predicates.
  const sql={o:{pos:'pos',sessionId:'sessionId',role:'role'},c:{id:'id',sessionId:'sessionId',projectionState:'root'},Ht:mkId,
    Q:(...f)=>row=>f.every(test=>test(row)),et:(k,v)=>row=>row[k]===v,nt:(k,v)=>row=>row[k]>v,lt:(k,v)=>row=>row[k]<v,
    at:(k,list)=>row=>list.includes(row[k]),jt:(_,field)=>field};
  const db={select:fields=>({from:table=>({where:filter=>({all(){
    if(table===sql.o&&fields.pos==='pos')return inputs.map(pos=>({sessionId:'s',role:'user',pos})).filter(filter);
    if(table===sql.c&&fields.root==='root')return [{sessionId:'s',id:'c',root:JSON.stringify(root)}].filter(filter);
    throw Error('unexpected read');
  }})})})};
  const noop=()=>{},app={n:{get:()=>({getDb:()=>db,withWriteTx:f=>f(db)})}};
  // Bypass irrelevant canonical-tool conversion and large-output hydration;
  // retain native plan detection, history, recovery and timeline sorting.
  const {mn,dt,settle,history}=run({a:sql,u:context,r:app,S:ai,h:{C:x=>!!x&&typeof x==='object'},Wr:noop,Kn:p=>p,Qi:p=>p,_a:()=> 'agent-session:s'},
    section(service,'function gt(e,t){return ht(e,t)}','function P(e,t=96)')+
    'var '+section(service,'ei=`task-plan`,ti=', 'var ji=y.object(')+
    section(service,'function qn(e,t,n){let r=!1','function Jn(e)')+
    section(service,'function $i(e,t,n,r,i){return!(0,S.isToolUIPart)', 'function ta(e,t,n)')+
    'return {mn:_t,dt:Di,settle:({'+section(service,'settleRecoveredReply(e,t,n,i){','readChildMessages(e)')+'}).settleRecoveredReply,'+
    'history:({'+section(service,'toHistoryMessages(e,t,n,r,i){','listApprovalMessages(e)')+'}).toHistoryMessages}');
  const {Root,receive,place}=run({ce:ai,U:edits,a:api,_:context,H:require('node:util'),x:{n:store,mn,dt},t:app,w:sql},
    section(main,'function p_(e){return e}',',b_=r.t.withContext(`AgentSessionRuntimeService`)')+';'+
    section(main,'function Yg(e,t){let n=e.execution;', 'function Xg(e,t)')+section(main,'function Zg(e){return e.execution.kind', 'function Hxe(e)')+
    'return {Root:Qxe,receive:({'+section(main,'deliverRuntimeChunk(e,t){let n=Qg(', 'enqueueTurnChunk(e,t){')+'}).deliverRuntimeChunk,'+
    'place(e,n){'+section(main,'if((n.input.outcome||n.input.facts.includes(`locally-handled`)', 'this.resolvePendingInput(e,n.contextId,n.input)')+'}}');
  const open=()=>new Root('c',timeline);
  const feed=(p,messages,extra={})=>p.accept({messages,live:messages.map(m=>m.id),removed:[],replaces:{},...extra},id);
  const record=p=>{
    const values=p.partBody(id),pos=values.positions(),parts=values.parts();
    stored=values.partIds().map((partId,i)=>({partId,pos:pos.get(partId),payload:parts[i]}));
    root=p.checkpoint().root;p.committedReply(id);return {root,stored};
  };
  const read=(s,overrides={},database=db,defer=true)=>{
    ({root,stored}=s);const {parts,...msg}=api.message(header,stored);
    const row={...msg,contextId:'c',sessionId:'s',status:'success',data:{parts},...overrides};
    const raw=structuredClone(row);
    const [view]=history.call({rowToEntity:r=>({...r})},database,'s',[row],defer);
    assert.deepEqual(row,raw);return view;
  };
  const recover=sources=>{
    const owner={...store,saveMessageTx:(_db,x)=>{saved=x;return x},getSessionMessage:()=>({data:{}}),publishSavedMessage:noop,
      pendingReplyInputs:()=>[{contextId:'c',inputId:'q'}],lastTimelinePosition:()=>timeline.lastPos};
    const ok=settle.call(owner,{sessionId:'s',runId:id,contextId:'c',inputIds:['q'],placedInputIds:[],timeline},'success',sources);
    if(!ok){assert.equal(ok,false);assert(!saved&&!checkpoint);return}
    assert(checkpoint);const old=new Map(stored.map(e=>[e.partId,e.pos]));
    root=checkpoint.root;
    stored=saved.partIds.map((partId,i)=>({partId,payload:saved.message.data.parts[i],pos:saved.positions.get(partId)??old.get(partId)}));
    return {root,stored};
  };
  const insert=(entry,inputId)=>{
    place.call({timelineFor:()=>timeline,currentTurn:noop,publishInputDelivery:noop},entry,{contextId:'c',input:{inputId,facts:['placed']}});
    assert.equal(timeline.lastPos,inputs.at(-1));return timeline.lastPos;
  };
  return {open,feed,record,read,recover,receive,insert,timeline};
}

const labels=rows=>visible(rows.map(e=>e.payload));
const positions=rows=>rows.map(({partId,pos})=>[partId,pos]);
function aligned(message,p){
  const rows=p.replyEntries(id);
  assert.deepEqual(message,api.message(header,rows));
  assert.equal(new Set(message.partIds).size,message.parts.length);
  const body=p.partBody(id);
  assert.deepEqual(body.parts(),message.parts);assert.deepEqual(body.partIds(),message.partIds);
  assert.deepEqual([...body.positions()],positions(rows));
}
function reproduce(fixed){
  const {live,final}=turn(),h=harness(),p=h.open(),expect=fixed?correct:reversed;
  for(const m of live)h.feed(p,[m]);
  assert.deepEqual(visible(p.parts(id)),correct);
  const initial=h.record(p);
  h.feed(p,final);
  const raw=h.record(p);
  assert.deepEqual(labels(raw.stored),expect);
  assert.deepEqual(visible(h.open().parts(id)),expect);
  assert.deepEqual(visible(h.read(raw).data.parts),expect);
  if(fixed){
    assert.deepEqual(raw.stored.map(e=>e.payload),final.flatMap(m=>m.parts));
    assert.deepEqual(positions(raw.stored.filter(e=>e.payload.text!==' ')),positions(initial.stored));
  }
  const before=api.message(header,p.replyEntries(id));
  const done=p.prepare(before,'success');
  assert.deepEqual(visible(done.parts),expect);assert.equal(done.parts.length,74);
  assert.equal(done.parts.filter(ai.isToolUIPart).length,48);
  if(fixed){aligned(done,p);assert.deepEqual(done,api.message(header,initial.stored))}
  else assert.equal(done.partIds.length,98); // native prepare drops pads only from parts
  const prepared=h.record(p);
  assert.deepEqual(visible(h.open().parts(id)),expect);
  assert.deepEqual(visible(h.read(prepared).data.parts),expect);
  // Also finalize straight from live slots, and after restoring the live
  // checkpoint, without persisting a snapshot that still contains pads.
  for(const restore of [false,true]){
    const k=harness();let q=k.open();k.feed(q,live);
    if(restore){k.record(q);q=k.open()}
    k.feed(q,final);const msg=q.prepare(api.message(header,q.replyEntries(id)),'success');
    assert.deepEqual(visible(msg.parts),expect);
    if(fixed){aligned(msg,q);assert.deepEqual(msg.parts,done.parts)}
    k.record(q);assert.deepEqual(k.open().parts(id),msg.parts);
  }
  console.log(fixed?'fixed':'stock','24 steps, 48 tools: opening > answer; reconcile, prepare, reopen and history:',expect.join(' > '),
    'parts/IDs:',done.parts.length+'/'+done.partIds.length);
  return {raw,prepared};
}
function recovery(fixed){
  const small={live:[source('a',text('opening'),tool(1)),source('b',text('answer'))],
    final:[source('a',text(' '),text('opening'),tool(1)),source('b',text('answer'))]};
  for(const pair of [turn(),small]){
    const h=harness(),p=h.open();h.feed(p,pair.live);const initial=h.record(p);
    const recovered=h.recover(pair.final);
    // With repeated reasoning parts the stock transaction returns false on a
    // leftover stored part. The minimal variant completes, but inverts text.
    if(!fixed&&pair!==small){assert.equal(recovered,undefined);continue}
    const {stored}=recovered;assert.deepEqual(labels(stored),fixed?correct:reversed);
    if(!fixed)continue;
    assert.deepEqual(stored.map(e=>e.payload),pair.final.flatMap(m=>m.parts));
    assert.deepEqual(positions(stored.filter(e=>e.payload.text!==' ')),positions(initial.stored));
    assert.equal(stored.length,new Set(stored.map(e=>e.partId)).size);
    assert.deepEqual(h.open().parts(id),stored.map(e=>e.payload));
  }
  console.log('settleRecoveredReply:',fixed?'both ordered, IDs and positions retained':'full fixture rejected; minimal fixture answer > opening');
}
function history(stock){
  const h=harness();
  for(const snapshot of [stock.raw,stock.prepared]){
    const {root,stored}=snapshot,byId=new Map(stored.map(e=>[e.partId,e]));
    const view=h.read(snapshot);
    assert.deepEqual(visible(view.data.parts),correct);assert.equal(view.data.parts.at(-1).text,'answer');
    assert.deepEqual(h.open().parts(id),view.data.parts);
    assert.equal(new Set(view.partIds).size,stored.length);
    view.partIds.forEach((id,i)=>{assert.equal(view.data.parts[i],byId.get(id).payload);assert.equal(view.partPositions[i],byId.get(id).pos)});
    for(const override of [{role:'user'},{provenance:{source:'imported'}},{status:'pending'},{contextId:'other'},{sessionId:'other'},{partPositions:[]}]){
      assert.deepEqual(visible(h.read(snapshot,override).data.parts),reversed);
    }
    for(const bad of [{...root,version:2},{...root,sources:{...root.sources,duplicate:root.sources['step-0']}},
      {...root,sources:{a:{messageId:id,partIds:['missing',stored[0].partId]}}}]){
      assert.deepEqual(visible(h.read({stored,root:bad}).data.parts),reversed);
    }
    assert.deepEqual(visible(h.read(snapshot,{},{select(){throw Error('unavailable')}}).data.parts),reversed);
    assert.deepEqual(visible(h.read(snapshot,{},undefined,false).data.parts),reversed);
  }
  console.log('PASS: legacy view only; no rewrite, imported/pending rows and ambiguous or missing evidence left alone');
}
function boundaries(project){
  for(const part of [text('input'),{type:'file',mediaType:'image/png',url:'memory:fixture'}]){
    const h=harness(),p=h.open();h.feed(p,[source('x',text('first'),tool(1))]);
    const pos=h.insert({},'next');h.feed(p,[source('y',text('second'),tool(2)),source('z',text('third'))]);
    h.feed(p,[source('x',text(' '),text('first'),tool(1)),source('y',text(' '),reason(1),text('second'),tool(2))]);
    const msg=api.message(header,p.replyEntries(id));
    const rows=project([msg,{id:'next',role:'user',timeline:{pos,replyId:id},parts:[part]}],m=>m);
    assert.deepEqual(rows.map(r=>r.message.role==='user'?['input']:visible(r.parts)),[['first'],['input'],['second','third']]);
    h.record(p);assert.deepEqual(h.open().parts(id),msg.parts);
  }
  // Never let a newly discovered prefix cross an input or a marker. A later
  // append to an earlier source is not a prefix, either.
  const marker={type:'data-compaction-anchor',id:'fold',data:{phase:'agent-session',status:'done'}};
  for(const fence of [marker,null]){
    const h=harness(),p=h.open();h.feed(p,[source('a',tool(1))]);
    if(fence)p.control(id,fence);else h.insert({},'interjection');
    h.feed(p,[source('a',text('late'),tool(1))]);
    assert.deepEqual(p.parts(id),[tool(1),...(fence?[fence]:[]),text('late')]);
    const snap=h.record(p);assert.deepEqual(h.read(snap).data.parts,p.parts(id));
  }
  const h=harness(),p=h.open();h.feed(p,[source('a',text('one')),source('b',text('two'))]);
  h.feed(p,[source('a',text('one'),text('three'))]);assert.deepEqual(visible(p.parts(id)),['one','two','three']);
  const k=harness(),q=k.open();k.feed(q,[source('a',text('same'),tool(1),text('same'),tool(2)),source('b',text('answer'))]);
  const old=positions(q.replyEntries(id));
  const changed=source('renamed',text(' '),text('same'),tool(1),text('inserted'),text('same'),tool(2));
  k.feed(q,[changed],{replaces:{a:'renamed'}});const stable=positions(q.replyEntries(id));
  k.feed(q,[changed]);assert.deepEqual(positions(q.replyEntries(id)),stable);
  assert.deepEqual(visible(q.parts(id)),['same','inserted','same','answer']);
  assert.deepEqual(stable.filter(([key])=>old.some(([prior])=>key===prior)),old);
  console.log('PASS: text/image and compaction boundaries, interleaved appends, rename, duplicates, repeated reconciliation');
}

function preview(render,mode,fixed,plus){
  const h=harness(),p=h.open(),row=transportRow();let patch,previous=[];
  const turn={runId:id,projection:p,controller:{part:x=>{patch=x;row.patch(x)}}};
  const entry={runtimeState:{execution:{kind:'turn',reply:{turn,delivery:{kind:'open'}}}}};
  const owner={currentConnection:()=>null,isTurnLive:()=>true,saveCompletedParts(){throw Error('preview persisted')},
    enqueueTurnChunk:(t,c)=>{assert.equal(t,turn);assert.equal(c.id,patch.part.id)}};
  const messages=[{id:'initial',role:'user',timeline:{pos:1,replyId:id},parts:[]},{...header,metadata:{status:'pending'}}];
  row.reset(api.message(messages[1],[]));
  const live=()=>api.message(messages[1],p.replyEntries(id));
  function rows(){
    assert.deepEqual(row.read(messages[1]),live());
    return previous=render.project(messages,row.read,previous);
  }
  function emit(state,value){
    const data=state==='retrying'?{state,modelId:'fixture',attempt:2,reason:'stream'}:state==='preview'?{state,text:value}:{state};
    const chunk=Object.freeze({type:'data-retry',id:'retry',data:Object.freeze(data)});patch=null;
    assert(h.receive.call(owner,entry,chunk));assert(patch);assert.equal(chunk.id,'retry');return patch;
  }
  function add(answer){h.feed(p,[source(answer,text(answer))]);row.reset(live())}
  function insert(inputId){
    const part=mode==='image'?{type:'file',mediaType:'image/png',url:'memory:fixture'}:text('input');
    messages.push({id:inputId,role:'user',timeline:{pos:h.insert(entry,inputId),replyId:id},parts:[part]});rows();
  }
  function settle(slot){
    const pos=h.timeline.lastPos;
    for(let i=0;i<2;i++){
      const close=emit('settled');assert.equal(close.type,'part-put');assert.equal(close.partId,slot);
      assert.equal(rows().flatMap(render.previews).length,0);assert.equal(h.timeline.lastPos,pos);
    }
  }
  function check(slot,value){
    const view=rows(),at=view.findIndex(r=>r.id===messages.at(-1).id),items=view.flatMap(render.previews);
    assert(at>=0);assert.equal(items.length,1);assert.equal(items[0].partId,slot);
    const index=view.findIndex(r=>render.previews(r).length);
    assert(fixed?index>at:index<at,'visible preview vs latest placed input');
    if(plus&&value!==undefined){
      assert.equal(items[0].view.tag,'markdown');
      assert.deepEqual(items[0].view.props.block,{id:'retry-preview-'+slot,content:value,status:'streaming'});
    }
  }
  const first=emit('preview','old');assert.equal(first.type,'part-add');settle(first.partId);add('old answer');rows();
  let last=first;
  for(let i=0;i<4;i++){
    insert('input-'+i);if(i===2)insert('extra');
    if(i===1)settle(last.partId); // old settle arriving after a placed input
    const draft=i%2?emit('retrying'):emit('preview','new');
    assert.equal(draft.type,fixed?'part-add':'part-put');assert.equal(draft.partId===last.partId,!fixed);
    check(draft.partId,i%2?undefined:'new');
    const pos=h.timeline.lastPos;
    for(let j=0;j<45;j++)assert.equal(emit('preview','update-'+j).partId,draft.partId);
    check(draft.partId,'update-44');assert.equal(h.timeline.lastPos,pos);settle(draft.partId);
    add('committed-'+i);const after=rows();
    assert(after.findIndex(r=>r.parts.some(p=>p.text==='committed-'+i))>after.findIndex(r=>r.id===messages.at(-1).id));
    last=draft;
  }
  if(!fixed)return;
  const active=emit('preview','before interruption');assert.equal(active.partId,last.partId);
  insert('late');settle(active.partId);
  const current=emit('preview','after interruption');assert.notEqual(current.partId,active.partId);
  check(current.partId,'after interruption');settle(current.partId);
  assert.equal(live().parts.filter(p=>p.type==='data-retry').length,6);
  assert.deepEqual(api.d(live().parts).map(p=>p.text),['old answer','committed-0','committed-1','committed-2','committed-3']);
  const error={type:'data-error',id:'test-error',data:{message:'fixture'}};
  const before=api.message(header,p.replyEntries(id));
  const done=p.prepare({...before,parts:[...before.parts,error,error]},'error');
  aligned(done,p);assert.deepEqual(done.parts,[...api.d(before.parts),error]);
  assert(!h.record(p).stored.some(e=>e.payload.type==='data-retry'));assert.deepEqual(h.open().parts(id),done.parts);
}
async function pipe(){
  const h=harness(),p=h.open(),snapshots=[],patches=[];
  let deliver,reconcile,finish;
  const channel={stream:new ReadableStream({start(c){finish=()=>c.close()}}),readParts:()=>p.replyEntries(id)??[],
    onPart:cb=>{deliver=cb;return {dispose(){}}},onMessageReconciled:cb=>{reconcile=cb;return {dispose(){}}}};
  const result=api.pipe(channel,new AbortController().signal,header,
    msg=>snapshots.push(visible(msg.parts)),()=>{},patch=>patches.push(patch));
  for(const value of correct){
    h.feed(p,[source(value)]);
    function send(type,props){
      const [change]=p.changePart({type:'message.text-'+type,ref:{id:value},part:0,...props});assert(change);deliver(change.patch);
    }
    send('open',{kind:'text'});for(const char of value)send('append',{text:char});send('finish',{});
    if(value==='opening')h.feed(p,[source(value,text(value),tool(1))]);
    reconcile(p.replyEntries(id));
  }
  h.feed(p,[source('opening',text(' '),reason(1),text('opening'),tool(1))]);reconcile(p.replyEntries(id));finish();
  const {threw,finalMessage}=await result;assert(!threw);assert.deepEqual(snapshots.slice(-2),[correct,correct]);
  assert.deepEqual(visible(finalMessage.parts),correct);assert.equal(patches.filter(p=>p.type==='part-append').length,13);
  assert.deepEqual(finalMessage.partIds.filter((key,i)=>visible([finalMessage.parts[i]]).length),patches.filter(p=>p.type==='part-open').map(p=>p.partId));
  for(const status of ['paused','error','success']){
    const msg=p.prepare(finalMessage,status);aligned(msg,p);assert.deepEqual(msg.parts,[reason(1),text('opening'),tool(1),text('answer')]);
  }
  console.log('PASS: stream open/append/finish, snapshots and final normalization');
}

async function check(){
  // Confirm both faults on unmodified methods. Stock understands retrying;
  // also exercise the Plus preview UI alone to isolate the cross-row bug.
  const stock=reproduce(false);recovery(false);
  const content=asset('MessageContent'),native=renderer(ctx.text(content));
  const other=require('./modules/v2210-base.cjs').open(ctx.bytes);
  require('./modules/v2210-settings.cjs').apply(other);
  const plus=renderer(other.get(content));
  for(const mode of ['text','image']){
    preview(native,mode,false,false);preview(plus,mode,false,true);
  }
  console.log('stock + UI-only: same retry slot BEFORE text/image input reproduced');
  const order=require('./modules/v2210-order.cjs');order.apply(ctx);
  assert.deepEqual([...ctx.parts.keys()],[mainPath,servicePath]);
  const unchanged=other.get(content);order.apply(other);assert(other.get(content)===unchanged);
  for(const [name,p] of ctx.parts){
    let code=ctx.text(name);
    for(const {from,to,count} of p.rules){assert.equal(code.split(from).length,count+1);code=code.split(from).join(to)}
    assert(code===ctx.get(name));assert(!code.includes('require_message.'));
    assert.deepEqual(other.parts.get(name).rules.slice(-p.rules.length),p.rules);
  }
  reproduce(true);recovery(true);history(stock);boundaries(plus.project);await pipe();
  for(const mode of ['text','image']){
    preview(native,mode,true,false);preview(plus,mode,true,true);
  }
  console.log('PASS: addressed preview follows text/image input; same-burst, late + duplicate settle, retrying, error, no persisted draft');
}
check().catch(error=>{console.error(error);process.exitCode=1});
