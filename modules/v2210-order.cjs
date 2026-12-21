'use strict';
// The 2.2.10 ledger still reconciles anonymous parts by array index, then
// sorts by admission position. Share the original source-local matching and
// boundary checks, not the old (unminified) replacement rules.
const fs=require('node:fs');
const legacy=['reply-order','input-preview'].map(name=>
  fs.readFileSync(require.resolve('./'+name+'.cjs'),'utf8').replace(/\r\n/g,'\n')).join('\n');
function helpers(message,...names){
  // message-BYLg2Ir1.js is w in main, a in AgentSessionMessageService.
  // Resolve inside each helper, outside the minifier's method-local shadows.
  const symbols={agentSessionMessageTable:'o',agentSessionContextTable:'c',and:'Q',eq:'et',gt:'nt',lt:'lt',sql:'jt',inArray:'at'};
  const source=['cherryReplyTextSlots','cherryReplyOrder','cherryReplyInputs',...names].map(name=>{
    const matches=legacy.match(new RegExp('^function '+name+'\\([\\s\\S]*?^\\}','gm'));
    if(matches?.length!==1)throw Error('Missing or ambiguous order helper: '+name);
    return matches[0];
  }).join('\n');
  return source.replace(/\brequire_message\.(\w+)/g,(_,key)=>{
    if(!Object.hasOwn(symbols,key))throw Error('Unknown order binding: '+key);
    return message+'.'+symbols[key];
  }).replaceAll('require_Application.application','t.n')+'\n';
}
function cp2210PreparedReply(message,entries){
  // Blank padding and transient controls were just removed by prepare().
  // Materialize all parallel arrays from the same entries, keeping native pos.
  return {...message,parts:entries.map(e=>e.payload),
    ...message.partIds&&{partIds:entries.map(e=>e.partId)},
    ...message.partPositions&&{partPositions:entries.map(e=>e.pos??null)}};
}
function ledger(s,once){
  const edit=(a,b)=>{s=once(s,a,b)};
  const head='var Zxe=class e{messageId;timeline;committedValues;';
  edit(head,helpers('w','cherryLedgerOrder','cherryPlacedInput','cherryInputPreview')+cp2210PreparedReply.toString()+'\n'+head);
  const reconcile='reconcileSlots(e,t,n,r){';
  edit(reconcile,reconcile+'const cpSlots=cherryReplyTextSlots(t,n,r,v_);');
  edit('let e=t[u],r=e&&v_(e);','let e=(n.type===`text`||n.type===`reasoning`?cpSlots:t)[u],r=e&&v_(e);');
  const fresh='let e=new Zxe(t,this.timeline,this.committedValues);';
  const restore='a=Zxe.restore(t,r,i,this.deferredApprovals,this.timeline,this.committedValues);';
  edit(fresh,fresh+'e.cherrySessionId=this.sessionId;');
  edit(restore,restore+'a.cherrySessionId=this.sessionId;');
  edit('a.push(...this.pendingEntries(a,e)),x.mn(a,t)',
    'a.push(...this.pendingEntries(a,e)),cherryLedgerOrder(this,x.mn(a,t))');
  edit('{...e,parts:this.entries(n,r).map(e=>e.payload)}','cp2210PreparedReply(e,this.entries(n,r))');

  // MessageContent already puts previews at the tail *within one slice*.
  // Change the transient data ID upstream only when a new burst starts after
  // a placed input. The ledger and the stream must receive the same chunk.
  edit('i!==void 0&&(t.lastPos=i)}this.resolvePendingInput(e,n.contextId,n.input)',
    'i!==void 0&&(t.lastPos=i,cherryPlacedInput(e,i))}this.resolvePendingInput(e,n.contextId,n.input)');
  const deliver='deliverRuntimeChunk(e,t){let n=Qg(e.runtimeState);if(!n)return!1;';
  edit(deliver,deliver+'if(t.type===`data-retry`)t=cherryInputPreview(e,n,t);');
  return s;
}
function history(s,once){
  const edit=(a,b)=>{s=once(s,a,b)};
  const head='function _t(e,t){if(e.every(e=>e.pos!==null))';
  edit(head,helpers('a','cherryReplyHistory')+head);
  const read='toHistoryMessages(e,t,n,r,i){';
  edit(read,read+'if(r)n=cherryReplyHistory(e,t,n);');
  const step='i=[];for(let[n,a]of e.parts.entries()){let e=(0,S.isToolUIPart)(a)?ee.get(a.toolCallId):w?r?.[n]:_[t+n];';
  edit(step,'i=[],cpSlots=r&&cherryReplyTextSlots(r,e.parts,p=>p.payload,p=>p.payload);'+
    'for(let[n,a]of e.parts.entries()){let e=(0,S.isToolUIPart)(a)?ee.get(a.toolCallId):w?(a.type===`text`||a.type===`reasoning`?cpSlots:r)?.[n]:_[t+n];');
  edit('let D=_t(y,()=>_),ne=this.saveMessageTx(r,',
    'let D=cherryReplyOrder(_t(y,()=>_),n.map(e=>C[e.id]?.partIds),(lo,hi)=>cherryReplyInputs(r,o,lo,hi)),ne=this.saveMessageTx(r,');
  return s;
}
function apply(ctx){
  ctx.change('out/main/main.js','回复顺序与插话预览',ledger);
  ctx.change(ctx.find('out/main/AgentSessionMessageService-','settleRecoveredReply(e,t,n,i){'),'恢复与历史回复顺序',history);
}
module.exports={apply};
