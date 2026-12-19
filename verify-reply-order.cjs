'use strict';
// Run the pinned Agent runtime, not a reimplementation of its part matching.
// All text, tool results, inputs and IDs in this fixture are synthetic.
const assert=require('node:assert/strict');
const {get,stockText}=require('./verify-emitted.cjs');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)+'\n'};
function run(env,body){return Function(...Object.keys(env),'"use strict";\n'+body)(...Object.values(env))}
const single=(s,name)=>section(s,'function '+name+'(','\n}')+'}\n';
const runtime=stockText('out/main/dist-CipB5Ihi.js');
const context=stockText('out/main/AgentSessionContextService-pNfZzHuN.js');
const sdk=stockText('node_modules/ai/dist/index.js');
const ai=run({},section(sdk,'function isDataUIPart(part) {','var getToolOrDynamicToolName =')+'return {isToolUIPart,isDataUIPart,getToolName}');
const stream=get('streamManager');
const rt=run({},single(runtime,'partEdits')+single(runtime,'applyRuntimePartEdit')+'return {partEdits,applyRuntimePartEdit}');
const streamFns=run({require_AgentSessionMessageService:{readCherryMeta:()=>null,withCherryMeta:p=>p}},
  section(stream,'var TERMINAL_TOOL_STATES =','function isToolPart(')+
  ['isToolPart','hasAnthropicThinkingCredential','stripTransientStatusParts','finalizeInterruptedParts','dropEmptyContentParts','materializeAgentMessage','pipeMessageStream'].map(n=>n==='pipeMessageStream'?'async '+single(stream,n):single(stream,n)).join('')+
  'return {stripTransientStatusParts,finalizeInterruptedParts,dropEmptyContentParts,materializeAgentMessage,pipeMessageStream}');
const MessagePartBody=run({},section(context,'var MessagePartBody = class MessagePartBody','// src/shared/ai/transport/applyApprovalDecisions.ts')+'return MessagePartBody');
const text=(text,state='done')=>({type:'text',text,state});
const thought=n=>({...text('note-'+n),type:'reasoning'});
const tool=n=>({type:'dynamic-tool',toolName:'mock',toolCallId:'job-'+n,input:{},state:'output-available',output:'ok'});
const visible=p=>p.filter(x=>x.type==='text'&&x.text.trim()).map(x=>x.text);
const update=(messages,extra={})=>({messages,live:messages.map(m=>m.id),replaces:{},removed:[],...extra});
const source=(id,...parts)=>({id,role:'assistant',parts});
const activeId='reply';
const header={id:activeId,role:'assistant'};
// Periodic synthetic fan-out, not a recorded conversation or tool trace.
const steps=24, toolCount=steps*2, partCount=steps*2+toolCount+2;
function turn(){
  let tid=0,rid=0;
  const final=Array.from({length:steps},(_,i)=>{
    const prefix=i===1?[text('opening')]:[];
    const notes=Array.from({length:[2,0,1,1][i%4]},()=>thought(++rid));
    const calls=Array.from({length:1+i%3},()=>tool(++tid));
    return source('step-'+i,text(' '),...prefix,...notes,...calls);
  });
  final.push(source('end',text('answer')));
  const live=final.map(s=>source(s.id,...s.parts.filter(p=>p.text!==' ')));
  assert.equal(tid,toolCount);assert.equal(final.flatMap(s=>s.parts).length,partCount);
  return {live,final};
}
const bundles=new Map();
function harness(patched){
  if(!bundles.has(patched)){
    const main=get('main',patched);
    bundles.set(patched,{sm:get('AgentSessionMessageService',patched),ledger:section(main,'function asAgentReplyId(id) {','// src/main/ai/agentSession/AgentSessionRuntimeService.ts')});
  }
  const {sm,ledger}=bundles.get(patched);
  let serial=0,root,stored=[],inputs=[];
  const api={getStoredMessageParts:()=>stored,getStoredMessagePart:(sid,id,pid)=>stored.find(e=>e.partId===pid)?.payload,
    getStoredMessagePartFacts:()=>stored.map(({partId,pos,payload:p})=>({partId,pos,type:p.type,state:p.state,toolCallId:p.toolCallId,dataId:p.id??null})),hasSessionMessage:()=>true};
  const svc={agentSessionMessageService:api,orderAgentTimelineParts:run({},single(sm,'orderAgentTimelineParts')+'return orderAgentTimelineParts')};
  const ctx={asMessagePartId:i=>i,newMessagePartId:()=>'slot-'+(++serial),MessagePartBody,
    agentSessionContextService:{removedRootSourceIds:()=>[],context:()=>({sessionId:'s',projectionState:{root}})}};
  const db={select:fields=>{const query={from:()=>query,where:()=>query,orderBy:()=>query,all:()=>{
    if('pos' in fields)return inputs.map(pos=>({pos}));
    if('root' in fields)return [{id:'c',root:JSON.stringify(root)}];
    if('parentId' in fields)return [];
    throw Error('unexpected read: '+Object.keys(fields));
  }};return query}};
  const no=()=>null;
  const env={ai,require_AgentSessionContextService:ctx,require_AgentSessionMessageService:svc,require_streamManager:streamFns,
    require_dist$9:rt,node_util:require('node:util'),require_Application:{application:{get:()=>({getDb:()=>db})}},
    require_message:{agentSessionMessageTable:{},agentSessionContextTable:{},eq:no,gt:no,lt:no,inArray:no,and:no,sql:no}};
  const Root=run(env,ledger+'return RootMessageProjection');
  const timeline={lastPos:0},open=()=>new Root('c',timeline);
  const record=(projection)=>{
    const body=projection.partBody(activeId);const pos=body.positions();
    stored=body.partIds().map((partId,i)=>({partId,pos:pos.get(partId),payload:body.parts()[i]}));
    root=projection.checkpoint().root;projection.committedReply(activeId);return {root,stored};
  };
  const feed=(p,m,extra)=>p.accept(update(m,extra),activeId);
  const row=()=>({...streamFns.materializeAgentMessage(header,stored),contextId:'c',sessionId:'s',status:'success'});
  const cut=()=>{inputs.push(++timeline.lastPos);return timeline.lastPos};
  return {open,feed,record,cut,db,api,env,sm,timeline,row,setHistory:(r,s)=>{root=r;stored=s},setInputs:values=>{inputs=values}};
}
function reproduce(patched){
  const h=harness(patched),p=h.open(),{live,final}=turn();
  for(const m of live)h.feed(p,[m]);
  assert.deepEqual(visible(p.parts(activeId)),['opening','answer']);
  const ids=p.replyEntries(activeId).filter(e=>visible([e.payload]).length).map(e=>e.partId);
  h.record(p);
  h.feed(p,final);
  const snapshot=h.record(p),after=visible(h.row().parts);
  const reopened=visible(h.open().parts(activeId));
  console.log(patched?'emitted':'stock','live: opening > answer, reconciled:',after.join(' > '),'reopen:',reopened.join(' > '));
  assert.deepEqual(after,patched?['opening','answer']:['answer','opening']);assert.deepEqual(reopened,after);
  if(patched){assert.deepEqual(visible(h.row().parts),['opening','answer']);assert.deepEqual(snapshot.stored.filter(e=>visible([e.payload]).length).map(e=>e.partId),ids);
    assert.equal(snapshot.stored.length,partCount);assert.deepEqual(snapshot.stored.map(e=>e.payload),final.flatMap(m=>m.parts));}
  return snapshot;
}
const stock=reproduce(false);
const fixed=reproduce(true);
function history(h,rows,db=h.db){
  const read=run({...h.env,buildAgentSessionTopicId:()=> 'test',projectMessagePartsForRenderer:(parts,_topic,_id,ids)=>{
    assert.equal(ids.length,parts.length);return parts;
  }},section(h.sm,'function cherryReplyTextSlots(','function orderAgentTimelineParts(')+
    'return ({'+section(h.sm,'toHistoryMessages(database, sessionId, storedRows, deferToolOutputs) {','\n\tlistApprovalMessages(sessionId) {')+'}).toHistoryMessages');
  return read.call({rowToEntity:r=>({...r})},db,'s',rows,true);
}
function historicalRow(snapshot){
  const h=harness(true);h.setHistory(snapshot.root,snapshot.stored);
  const {parts,...row}=h.row();return {h,raw:{...row,data:{parts}}};
}
function legacyView(){
  const {h,raw}=historicalRow(stock);const original=structuredClone(raw);
  const [view]=history(h,[raw]);assert.deepEqual(raw,original);
  assert.deepEqual(visible(view.data.parts),['opening','answer']);
  assert.deepEqual(view.data.parts,fixed.stored.map(e=>e.payload));
  assert.equal(view.data.parts.at(-1).text,'answer');
  const byId=new Map(stock.stored.map(e=>[e.partId,e]));
  assert.equal(new Set(view.partIds).size,partCount);
  view.partIds.forEach((id,i)=>{assert.equal(view.partPositions[i],byId.get(id).pos);assert.equal(view.data.parts[i],byId.get(id).payload)});
  const again=history(h,[view])[0];assert.deepEqual(again,view);
  assert.deepEqual(visible(h.open().parts(activeId)),['opening','answer']);
  for(const overrides of [{role:'user'},{provenance:{source:'imported'}},{status:'pending'},
    {contextId:'other'},{sessionId:'other'},{partPositions:[]},{partIds:[...raw.partIds.slice(1),raw.partIds[1]]}]){
    const row={...raw,...overrides};assert.equal(history(h,[row])[0].data.parts,raw.data.parts);
  }
  for(const invalid of [{version:2,sources:stock.root.sources},{...stock.root,sources:{...stock.root.sources,overlap:stock.root.sources['step-0']}},
    {...stock.root,sources:{'x':{messageId:activeId,partIds:['absent',raw.partIds[0]]}}}]){
    h.setHistory(invalid,stock.stored);assert.equal(history(h,[raw])[0].data.parts,raw.data.parts);
  }
  h.setHistory(stock.root,stock.stored);
  assert.equal(history(h,[raw],{select(){throw Error('db unavailable')}})[0].data.parts,raw.data.parts);
  console.log('PASS: old history, ID/value/position alignment, reopen, incomplete and ambiguous checkpoints');
  return view;
}
function checkRecovered(){
  const h=harness(true),p=h.open(),{live,final}=turn();
  h.feed(p,live);const {stored}=h.record(p);let saved,serial=0,checkpoint;
  h.env.require_Application.application.get=()=>({withWriteTx:f=>f(h.db)});
  h.env.require_AgentSessionContextService.agentSessionContextService.saveRootProjectionTx=(_db,_sid,cp)=>{checkpoint=cp};
  h.env.require_message.v7=()=>'recovered-'+(++serial);
  const settle=run({...h.env},section(h.sm,'function cherryReplyTextSlots(','// src/shared/types/mcpApp.ts')+
    'return ({'+section(h.sm,'settleRecoveredReply(target, status, sources, errorPart) {','\n\treadChildMessages(sessionId) {')+'}).settleRecoveredReply');
  const owner={...h.api,saveMessageTx:(_db,x)=>{saved=x;return x},getSessionMessage:()=>({data:{}}),publishSavedMessage:()=>{},
    pendingReplyInputs:()=>[{contextId:'c',inputId:'q'}],lastTimelinePosition:()=>h.timeline.lastPos};
  const ok=settle.call(owner,{sessionId:'s',runId:activeId,contextId:'c',inputIds:['q'],placedInputIds:[],timeline:h.timeline},'success',final);
  assert(ok&&checkpoint);assert.deepEqual(saved.message.data.parts,final.flatMap(m=>m.parts));
  assert.deepEqual(saved.partIds.filter(id=>!id.startsWith('recovered-')),stored.map(e=>e.partId));
  assert.equal(new Set(saved.partIds).size,partCount);
  console.log('PASS: interrupted-run recovery preserves text IDs with padding and tool outputs');
}
function edges(){
  const h=harness(true),p=h.open();
  const a=text('begin'),b=text('finish'),agent=source('early',a,tool(1));
  h.feed(p,[agent,source('late',b)]);const ids=p.replyEntries(activeId).map(x=>x.partId);
  h.record(p);
  h.feed(p,[source('saved',text(' '),thought(1),text('begin (corrected)'),tool(1))],{replaces:{early:'saved'}});
  const first=p.replyEntries(activeId);assert.equal(first[2].partId,ids[0]);assert.equal(first[3].partId,ids[1]);
  assert.deepEqual(visible(first.map(x=>x.payload)),['begin (corrected)','finish']);
  for(let i=0;i<10;i++)h.feed(p,[source('saved',text(' '),thought(1),text('begin (corrected)'),tool(1))]);
  assert.deepEqual(p.replyEntries(activeId).map(x=>x.partId),first.map(x=>x.partId));
  h.feed(p,[source('saved',text('begin (corrected)'),tool(1))]);
  assert.deepEqual(p.replyEntries(activeId).map(x=>x.partId),ids);
  const h2=harness(true),p2=h2.open();
  h2.feed(p2,[source('a',text('same'),tool(1),text('same'),tool(2)),source('b',b)]);
  const old=p2.replyEntries(activeId).map(e=>e.partId);
  h2.feed(p2,[source('a',text(' '),text('same'),tool(1),text('inserted'),text('same'),tool(2))]);
  assert.deepEqual(visible(p2.parts(activeId)),['same','inserted','same','finish']);
  assert.deepEqual(p2.replyEntries(activeId).filter(e=>old.includes(e.partId)).map(e=>e.partId),old);
  const h3=harness(true),p3=h3.open();h3.feed(p3,[source('a',tool(1),tool(2)),source('b',b)]);
  h3.feed(p3,[source('a',text('late prefix'),tool(2),tool(1))]);
  assert.deepEqual(p3.parts(activeId),[text('late prefix'),tool(1),tool(2),b]);
  // Independent sources can interleave. A late append is not a prefix.
  const h4=harness(true),p4=h4.open();h4.feed(p4,[source('a',a),source('b',b)]);
  h4.feed(p4,[source('a',a,text('append'))]);assert.deepEqual(visible(p4.parts(activeId)),['begin','finish','append']);
  const h5=harness(true),p5=h5.open();h5.feed(p5,[source('left',a),source('right',tool(1)),source('last',b)]);
  h5.feed(p5,[source('unified',text(' '),a,tool(1))],{legacy:{left:{messageId:'unified'},right:{messageId:'unified'}}});
  assert.deepEqual(p5.parts(activeId),[text(' '),a,tool(1),b]);
  for(const status of ['success','paused','error']){
    const u=harness(true),v=u.open();u.feed(v,[source('a',a,tool(1)),source('b',b)]);
    v.control(activeId,{type:'data-retry',id:'retry',data:{state:'preview',text:'withdraw'}});
    u.feed(v,[source('a',text(' '),thought(1),a,tool(1))]);
    const before=streamFns.materializeAgentMessage(header,v.replyEntries(activeId));
    const msg=v.prepare(before,status),body=v.partBody(activeId);
    assert.deepEqual(msg.parts,[thought(1),a,tool(1),b]);assert.deepEqual(msg.parts,body.parts());
    assert.deepEqual(msg.partIds,body.partIds());assert.deepEqual(msg.partPositions,body.partIds().map(k=>body.positions().get(k)));
  }
  console.log('PASS: source renames/merges, repeated corrections, duplicate text, concurrent tools, interleaved appends, success/pause/error');
}
function timeline(renderer){
  const src=get(renderer);return run({isTimelineMarkerPart:p=>p.type==='data-compaction-anchor',isHiddenPart:()=>false},
    section(src,'function projectAgentTimeline(','// src/renderer/pages/agents/messages/useAgentTimeline.ts')+'return projectAgentTimeline');
}
function boundaries(){
  for(const adapter of ['agentMessageListAdapter','selectionAgent']){
    const project=timeline(adapter);
    for(const input of [text('user'),{type:'file',mediaType:'image/png',url:'memory:image'}]){
      const h=harness(true),p=h.open();h.feed(p,[source('x',text('first'),tool(1))]);
      const cut=h.cut();h.feed(p,[source('y',text('second'),tool(2)),source('z',text('third'))]);
      h.feed(p,[source('x',text(' '),text('first'),tool(1)),source('y',text(' '),thought(1),text('second'),tool(2))]);
      const message=streamFns.materializeAgentMessage(header,p.replyEntries(activeId));
      const rows=project([message,{id:'next',role:'user',timeline:{pos:cut,replyId:activeId},parts:[input]}],m=>m);
      assert.deepEqual(rows.map(r=>r.message.role==='user'?['input']:visible(r.parts)),[['first'],['input'],['second','third']]);
      h.record(p);assert.deepEqual(h.open().parts(activeId),message.parts);
    }
  }
  const h=harness(true),p=h.open();const marker={type:'data-compaction-anchor',id:'fold',data:{phase:'agent-session',status:'done'}};
  h.feed(p,[source('e',tool(1))]);p.control(activeId,marker);h.feed(p,[source('e',thought(1),tool(1))]);
  assert.deepEqual(p.parts(activeId),[tool(1),marker,thought(1)]);
  const k=harness(true),v=k.open();k.feed(v,[source('e',tool(1))]);k.cut();k.feed(v,[source('e',text('unplaced'),tool(1))]);
  assert.deepEqual(v.parts(activeId),[tool(1),text('unplaced')]);
  console.log('PASS: text/image inputs, compaction, cross-input protection, both timeline renderers');
}
async function pipe(){
  const h=harness(true),p=h.open();const snap=[],deltas=[];
  let deliver,announce,finish;
  const channel={stream:new ReadableStream({start(c){finish=()=>c.close()}}),readParts:()=>p.replyEntries(activeId)??[],
    onPart:cb=>{deliver=cb;return {dispose(){}}},onMessageReconciled:cb=>{announce=cb;return {dispose(){}}}};
  const result=streamFns.pipeMessageStream(channel,new AbortController().signal,header,
    m=>snap.push(visible(m.parts)),()=>{},event=>deltas.push(event));
  const input=(id,value)=>{
    h.feed(p,[source(id)]);
    const emit=(type,props)=>{const [change]=p.changePart({type:'message.text-'+type,ref:{id},part:0,...props});assert(change);deliver(change.patch)};
    emit('open',{kind:'text'});for(const part of value)emit('append',{text:part});emit('finish',{});
  };
  input('early','opening');h.feed(p,[source('early',text('opening'),tool(1))]);announce(p.replyEntries(activeId));
  input('late','answer');announce(p.replyEntries(activeId));
  h.feed(p,[source('early',text(' '),thought(1),text('opening'),tool(1))]);announce(p.replyEntries(activeId));finish();
  const done=await result;assert(!done.threw);assert.deepEqual(visible(done.finalMessage.parts),['opening','answer']);
  assert.deepEqual(snap.slice(-2),[['opening','answer'],['opening','answer']]);assert.equal(deltas.filter(d=>d.type==='part-append').length,13);
  assert.deepEqual(done.finalMessage.partIds.filter((id,i)=>visible([done.finalMessage.parts[i]]).length),deltas.filter(d=>d.type==='part-open').map(d=>d.partId));
  console.log('PASS: real stream reader, open/append/finish patches, reconcile and final materialization');
}
function rendering(view){
  const {renderer,makeTransport}=require('./verify-preview-order.cjs');
  for(const mod of ['useMessageActivityState','useMessageListRenderConfig']){
    const code=get(mod),render=renderer(code);
    const row=makeTransport(code).reader.row(activeId);
    const values=new Map(view.partIds.map((id,i)=>[id,view.data.parts[i]]));
    const reader={row:id=>id===activeId?row:undefined,read:id=>values.get(id)};
    const cells=view.partIds.map((id,i)=>({id,value:values.get(id),pos:view.partPositions[i],layout:{partId:id},text:values.get(id).type==='text'}));
    row.reset(cells.slice(0,70));
    row.reset(cells);
    for(const keep of [true,false]){
      const addressed=render([],{reader,active:true,keep});
      assert.deepEqual(visible(addressed.parts),['opening','answer']);
      assert.equal(addressed.parts.at(-1).text,'answer');
      assert.equal(addressed.parts.filter(ai.isToolUIPart).length,toolCount);
    }
    for(const active of [true,false])for(const keep of [true,false]){
      const projection=render(view.data.parts,{message:{partIds:view.partIds},active,keep});
      assert.deepEqual(visible(projection.parts),['opening','answer']);assert.equal(projection.parts.at(-1).text,'answer');
      assert.equal(projection.parts.filter(ai.isToolUIPart).length,toolCount);assert.equal(new Set(projection.keys).size,projection.parts.length);
    }
  }
  console.log('PASS: both renderer bundles, live/completed, intermediate text on/off, tools retained');
}
function longHistory(){
  const h=harness(true),p=h.open();const expected=[],snapshots=[];
  for(let i=0;i<160;i++){
    const label='line-'+i,part=text(label),id='unit-'+i;
    expected.push(label);h.feed(p,[source(id,part,tool(i))]);
    snapshots.push(source(id,text(' '),thought(i),part,tool(i)));
  }
  const last=text('final-'+'x'.repeat(70000));expected.push(last.text);
  h.feed(p,[source('end',last)]);h.record(p);
  const stable=p.replyEntries(activeId).map(e=>e.partId);
  for(let i=snapshots.length;i>0;i-=16){
    h.feed(p,snapshots.slice(i-16,i));
    assert.deepEqual(visible(p.parts(activeId)),expected);
  }
  const prepared=p.prepare(streamFns.materializeAgentMessage(header,p.replyEntries(activeId)),'success');
  assert.equal(prepared.parts.length,481);assert.equal(prepared.parts.at(-1).text,last.text);
  assert.deepEqual(prepared.partIds.filter(id=>stable.includes(id)),stable);
  const saved=h.record(p);assert.equal(saved.stored.length,new Set(saved.stored.map(e=>e.partId)).size);
  assert.deepEqual(visible(h.open().parts(activeId)),expected);
  console.log('PASS: 160 steps, reverse-batch backfill, 70k final text, retained live IDs, stable reopen');
}
async function check(){
  const view=legacyView();checkRecovered();edges();boundaries();await pipe();rendering(view);longHistory();
}
check().catch(e=>{console.error(e);process.exitCode=1});
