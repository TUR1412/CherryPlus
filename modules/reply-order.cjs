'use strict';
// Match only anonymous text and reasoning inside one native source. The runtime
// still owns tool IDs, approvals, data IDs, part edits and the session clock.
function cherryReplyTextSlots(previous,parts,readStored,describe){
  if(!previous.length)return previous;
  const textual=p=>p?.type==='text'||p?.type==='reasoning';
  if(previous.length===parts.length&&parts.every((p,i)=>!textual(p)||
    (previous[i]&&describe(previous[i]).type===p.type&&p.text?.trim())))return previous;
  const groups=new Map(),matched=[];
  const group=p=>{
    const key=p.type+(p.state==='streaming'||p.text?.trim()?':content':':blank');
    if(!groups.has(key))groups.set(key,{before:[],after:[]});
    return groups.get(key);
  };
  for(const slot of previous){
    if(!slot||!textual(describe(slot)))continue;
    const part=readStored(slot);
    if(textual(part))group(part).before.push({slot,text:part.text});
  }
  parts.forEach((p,i)=>{if(textual(p))group(p).after.push(i)});
  for(const {before,after} of groups.values()){
    if(!before.length||!after.length)continue;
    // Preserve ordinals for corrections. On insertion/deletion, keep exact
    // surviving blocks, consuming duplicate values in their original order.
    if(before.length===after.length){
      after.forEach((i,n)=>{matched[i]=before[n].slot});
      continue;
    }
    const byText=new Map();
    for(let n=before.length-1;n>=0;n--){
      const {slot,text}=before[n];
      if(!byText.has(text))byText.set(text,[]);
      byText.get(text).push(slot);
    }
    for(const i of after)matched[i]=byText.get(parts[i].text)?.pop();
  }
  return matched;
}

// Positions are immutable session-wide admission IDs, not paragraph numbers.
// Only lift a late text/reasoning part before a later sibling from its own
// source. Never concatenate whole sources or sort tools by completion time.
function cherryReplyOrder(ordered,ranges,readInputs){
  if(ordered.length<2)return ordered;
  const at=new Map(ordered.map((e,i)=>[e.partId,i]));
  if(at.size!==ordered.length)return ordered;
  const seen=new Set(),moves=[];
  for(const ids of ranges){
    if(!Array.isArray(ids))return ordered;
    let anchor=ordered.length;
    for(let j=ids.length-1;j>=0;j--){
      const id=ids[j],i=at.get(id);
      if(!id||i===undefined||seen.has(id))return ordered;
      seen.add(id);
      const type=ordered[i].payload?.type;
      if(i>anchor&&(type==='text'||type==='reasoning'))moves.push([i,anchor]);
      if(type==='text'||type==='reasoning'||type==='dynamic-tool'||type?.startsWith('tool-'))anchor=Math.min(i,anchor);
    }
  }
  if(!moves.length)return ordered;
  let lo=Infinity,hi=-Infinity,prev=-Infinity;
  for(const e of ordered){
    if(e.pos==null)continue;
    if(!Number.isSafeInteger(e.pos)||e.pos<=prev)return ordered;
    lo=Math.min(e.pos,lo);hi=prev=e.pos;
  }
  if(!(hi>lo))return ordered;
  const cuts=readInputs(lo,hi);
  if(!Array.isArray(cuts)||cuts.some(n=>!Number.isSafeInteger(n)))return ordered;
  const points=cuts.slice().sort((a,b)=>a-b),segments=[];
  let run=0,cursor=0;
  for(const {pos,payload} of ordered){
    while(cursor<points.length&&points[cursor]<pos){cursor++;run++}
    const type=payload?.type;
    if(pos==null||points[cursor]===pos||type==='data-compaction-anchor'||type==='data-conversation-reset'||type==='data-agent-session-fork'){
      segments.push(null);run++;
    }else segments.push(run);
  }
  const insert=new Map(),lifted=new Set();
  for(let j=moves.length-1;j>=0;j--){
    const [from,to]=moves[j];
    if(segments[from]==null||segments[from]!==segments[to])continue;
    if(!insert.has(to))insert.set(to,[]);
    insert.get(to).push(ordered[from]);lifted.add(from);
  }
  if(!lifted.size)return ordered;
  const result=[];
  for(let i=0;i<ordered.length;i++){
    if(lifted.has(i))continue;
    for(const e of insert.get(i)??[])result.push(e);
    result.push(ordered[i]);
  }
  return result;
}

// Check only user input positions, never user content. This read is lazy.
function cherryReplyInputs(db,sessionId,lo,hi){
  try{
    const t=require_message.agentSessionMessageTable;
    return db.select({pos:t.pos}).from(t).where(require_message.and(
      require_message.eq(t.sessionId,sessionId),require_message.eq(t.role,'user'),
      require_message.gt(t.pos,lo),require_message.lt(t.pos,hi))).all().map(row=>row.pos);
  }catch{return null}
}
function cherryLedgerOrder(ledger,ordered){
  return cherryReplyOrder(ordered,ledger.sourceSlots.values(),(lo,hi)=>{
    if(!ledger.cherrySessionId)return null;
    const saved=ledger.cherryInputRange;
    if(saved&&saved.lo<=lo&&saved.hi>=hi)return saved.cuts;
    try{
      const cuts=cherryReplyInputs(require_Application.application.get('DbService').getDb(),ledger.cherrySessionId,lo,hi);
      if(cuts)ledger.cherryInputRange={lo,hi,cuts};
      return cuts;
    }catch{return null}
  });
}

// Read-only correction for previous installations. Match by immutable part ID,
// not text, timestamp, language or length. Never write back into old sessions.
function cherryReplyHistory(db,sessionId,rows){
  const candidates=rows.filter(r=>r.role==='assistant'&&r.status!=='pending'&&!r.provenance&&r.contextId&&
    r.sessionId===sessionId&&Array.isArray(r.partIds)&&r.partIds.length>1&&r.partIds.length===r.partPositions?.length&&
    r.partIds.length===r.data?.parts?.length&&r.data.parts.some((p,i)=>i>0&&(p?.type==='text'||p?.type==='reasoning')));
  if(!candidates.length)return rows;
  try{
    const ids=[...new Set(candidates.map(r=>r.contextId))];
    const wanted=new Map(candidates.map(r=>[r.id,r.contextId])),ranges=new Map();
    const t=require_message.agentSessionContextTable;
    for(let i=0;i<ids.length;i+=200){
      const contexts=db.select({id:t.id,root:require_message.sql`json_extract(${t.projectionState}, '$.root')`}).from(t).where(require_message.and(
        require_message.eq(t.sessionId,sessionId),require_message.inArray(t.id,ids.slice(i,i+200)))).all();
      for(const c of contexts){
        const root=typeof c.root==='string'?JSON.parse(c.root):c.root;
        if(root?.version!==3||!root.sources)continue;
        for(const source of Object.values(root.sources)){
          if(!source||wanted.get(source.messageId)!==c.id)continue;
          if(!ranges.has(source.messageId))ranges.set(source.messageId,[]);
          ranges.get(source.messageId).push(source.partIds);
        }
      }
    }
    if(!ranges.size)return rows;
    let cuts;
    const inputs=()=>{
      if(cuts)return cuts;
      let lo=Infinity,hi=-Infinity;
      for(const r of candidates)for(const pos of r.partPositions)if(Number.isSafeInteger(pos)){
        lo=Math.min(lo,pos);hi=Math.max(hi,pos);
      }
      return cuts=cherryReplyInputs(db,sessionId,lo,hi);
    };
    return rows.map(row=>{
      const groups=ranges.get(row.id);
      if(!groups)return row;
      const original=row.partIds.map((partId,i)=>({partId,pos:row.partPositions[i],payload:row.data.parts[i]}));
      const next=cherryReplyOrder(original,groups,inputs);
      if(next===original)return row;
      return {...row,partIds:next.map(e=>e.partId),partPositions:next.map(e=>e.pos),data:{...row.data,parts:next.map(e=>e.payload)}};
    });
  }catch{return rows}
}

function changeReplyOrder(code,once){
  const edit=(a,b)=>{code=once(code,a,b)};
  const head='var ReplyLedger = class ReplyLedger {';
  edit(head,[cherryReplyTextSlots,cherryReplyOrder,cherryReplyInputs,cherryLedgerOrder].map(f=>f.toString()).join('\n')+'\n'+head);
  const slots='const nextSlots = parts.map((part, index) => {';
  edit(slots,'const cherryTextSlots=cherryReplyTextSlots(previousSlots,parts,readStored,sourcePartFacts);\n\t\t'+slots);
  edit('const before = previousSlots[index];','const before = (part.type==="text"||part.type==="reasoning"?cherryTextSlots:previousSlots)[index];');
  for(const line of ['const ledger = new ReplyLedger(messageId, this.timeline, this.committedValues);',
    'const ledger = ReplyLedger.restore(messageId, storedFacts, archivedSources, this.deferredApprovals, this.timeline, this.committedValues);']){
    edit(line,line+'\n\t\tledger.cherrySessionId=this.sessionId;');
  }
  edit('return require_AgentSessionMessageService.orderAgentTimelineParts(combined, readFacts);',
    'return cherryLedgerOrder(this,require_AgentSessionMessageService.orderAgentTimelineParts(combined, readFacts));');
  edit('return {\n\t\t\t...message,\n\t\t\tparts: this.entries(readStored, readFacts).map((entry) => entry.payload)\n\t\t};',
    `const ordered=this.entries(readStored,readFacts);
    return {...message,parts:ordered.map(e=>e.payload),
      ...message.partIds&&{partIds:ordered.map(e=>e.partId)},
      ...message.partPositions&&{partPositions:ordered.map(e=>e.pos??null)}};`);
  return code;
}
function changeReplyHistory(code,once){
  const anchor='function orderAgentTimelineParts(parts, readStored) {';
  code=once(code,anchor,[cherryReplyTextSlots,cherryReplyOrder,cherryReplyInputs,cherryReplyHistory].map(f=>f.toString()).join('\n')+'\n'+anchor);
  const history='toHistoryMessages(database, sessionId, storedRows, deferToolOutputs) {';
  code=once(code,history,history+'\n\t\tif(deferToolOutputs)storedRows=cherryReplyHistory(database,sessionId,storedRows);');
  const step='const partIds = [];\n\t\t\t\tfor (const [index, part] of source.parts.entries()) {';
  code=once(code,step,'const textSlots=previousParts&&cherryReplyTextSlots(previousParts,source.parts,p=>p.payload,p=>p.payload);\n\t\t\t\t'+step);
  code=once(code,'knownTools.get(part.toolCallId) : hasSourceMapping ? previousParts?.[index] : stored[offset + index];',
    'knownTools.get(part.toolCallId) : hasSourceMapping ? (part.type==="text"||part.type==="reasoning"?textSlots:previousParts)?.[index] : stored[offset + index];');
  return once(code,'const ordered = orderAgentTimelineParts(entries, () => stored);',
    'const ordered=cherryReplyOrder(orderAgentTimelineParts(entries,()=>stored),sources.map(s=>ranges[s.id]?.partIds),(lo,hi)=>cherryReplyInputs(tx,sessionId,lo,hi));');
}
module.exports={changeReplyOrder,changeReplyHistory};
