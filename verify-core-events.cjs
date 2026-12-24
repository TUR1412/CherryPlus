'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {sha}=require('./modules/v2211-base.cjs');
const {ctx,rules,lib,API,model,args,ok,cut}=require('./verify-core-runtime.cjs');
const scratch=fs.mkdtempSync(path.join(__dirname,'local','event-schema-'));
function patched(prefix){const name=ctx.find(prefix),p=rules.parts.find(x=>x.name===name);let s=ctx.text(name);assert.equal(sha(s),p.stock);for(const r of p.rules){const items=s.split(r.from);assert.equal(items.length,r.count+1);s=items.join(r.to)}assert.equal(sha(s),p.updated);return s}
function copy(name,relative){const to=path.join(scratch,relative);assert(to.startsWith(scratch+path.sep));fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,ctx.source.read(name))}
(async()=>{
 const stockMain=ctx.text(ctx.find('out/main/AgentSessionMessageService-'));
 const main=patched('out/main/AgentSessionMessageService-'),renderer=patched('out/renderer/assets/uiParts-'),hostMain=patched('out/main/main.js');
 assert(hostMain.includes('if(t.type===`data-retry`){let n=N.bt.parse(t.data);g=n.state!==`settled`,e.agentContext?.onRetryEvent?.(n);return}'));
 for(const name of ctx.source.files.keys())if(name.startsWith('node_modules/zod/')&&name.endsWith('.cjs'))copy(name,name.slice('node_modules/'.length));
 const M=require(path.join(scratch,'zod','index.cjs'));
 const stockValidate=new Function('M','return '+cut(stockMain,'M.discriminatedUnion(`state`,[M.object({state:M.literal(`retrying`)',',st=M.object('))(M);
 const validate=new Function('M','return '+cut(main,'M.discriminatedUnion(`state`,[M.object({state:M.literal(`retrying`)',',st=M.object('))(M);
 for(const file of ['schemas-Dau4du3K.js','rolldown-runtime-C6Wizep-.js'])copy('out/renderer/assets/'+file,file);
 fs.writeFileSync(path.join(scratch,'package.json'),'{"type":"module"}');
 const imports=renderer.match(/import\{[^}]+\}from"\.\/schemas-Dau4du3K.js";/)[0];
 const union=cut(renderer,'l(`state`,[e({state:t(`retrying`)',';var A=e(');
 fs.writeFileSync(path.join(scratch,'schema.mjs'),imports+'export default '+union+';');
 const ui=(await import('./local/'+path.basename(scratch)+'/schema.mjs')).default;
 let calls=0;const events=[];
 const run=lib.wrap({cpInteractive:true,cherryProvider:'synthetic',onRetryEvent:v=>events.push(v),fallbacks:[],retryPolicy:lib.read()})(model(async()=>{if(++calls<=8)throw new API(503,'Temporary outage');return ok}));
 await run.doGenerate(args());assert.equal(calls,9);assert.equal(events.length,17);
 for(const event of events)assert.deepEqual(ui.parse(validate.parse(event)),event);
 const first=events[0].cherry.history[0];assert(first.wait>0);assert(!first.startedAt);assert(events[1].cherry.history[0].startedAt>=first.at+first.wait);assert.equal(events.at(-2).cherry.history.length,6);assert.equal(events.at(-1).state,'settled');
 const tagged=structuredClone(events[0]);Object.assign(tagged.cherry.history[0],{keyNo:12,nextNo:14,total:199,credential:'synthetic'});
 assert.deepEqual(validate.parse(tagged),events[0]);assert.deepEqual(ui.parse(tagged),events[0]);
 for(const parser of [validate,ui])assert.throws(()=>parser.parse({...events[0],cherry:{firstAt:0,history:Array(7).fill(first)}}));

 // Stream preview path: exact repro of Agent text-delta >55ms under localAtomic
 const slowStream=()=>({stream:new ReadableStream({async start(c){c.enqueue({type:'text-delta',delta:'你好',id:'t1'});await new Promise(r=>setTimeout(r,80));c.enqueue({type:'finish',finishReason:{unified:'stop'}});c.close()}})});
 const streamEvents=[];let gatewayActive=false;const forwarded=[];
 const runStream=lib.wrap({cpInteractive:true,cpPreview:validate.safeParse({state:'preview',text:''}).success,cherryProvider:'synthetic',onRetryEvent:v=>{
  streamEvents.push(v);
  const parsed=validate.parse(v);
  assert.deepEqual(ui.parse(parsed),parsed);
  gatewayActive=parsed.state!=='settled';
  forwarded.push(parsed);
 },fallbacks:[],retryPolicy:lib.read()})(model(async()=>ok,'demo',async()=>slowStream()));
 const out=await runStream.doStream(args()),chunks=[];
 for await(const part of out.stream)chunks.push(part);
 assert.equal(chunks[0].delta,'你好');
 assert(streamEvents.some(e=>e.state==='preview'&&e.text==='你好'),'expected preview event on slow text stream');
 assert.equal(streamEvents.at(-1).state,'settled');
 assert.equal(gatewayActive,false);
 assert.equal(forwarded.length,streamEvents.length);

 // Degraded schema check: stock Agent schema rejects preview, so preview must stay suppressed
 assert.equal(stockValidate.safeParse({state:'preview',text:''}).success,false);
 const degradedEvents=[];
 const runDegraded=lib.wrap({cpInteractive:true,cpPreview:stockValidate.safeParse({state:'preview',text:''}).success,cherryProvider:'synthetic',onRetryEvent:v=>{
  degradedEvents.push(stockValidate.parse(v));
 },fallbacks:[],retryPolicy:lib.read()})(model(async()=>ok,'demo',async()=>slowStream()));
 const out2=await runDegraded.doStream(args());
 for await(const _ of out2.stream){}
 assert.equal(degradedEvents.some(e=>e.state==='preview'),false);

 console.log('PASS 17 retry lifecycle events, Agent streaming preview/settled schema checks and degraded-mode suppression');
})().catch(e=>{console.error(String(e.stack).slice(0,800));process.exitCode=1}).finally(()=>fs.rmSync(scratch,{recursive:true,force:true}));
