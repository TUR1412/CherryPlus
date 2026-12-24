'use strict';
// Test existing privacy requirements using placeholders only, no real provider or user content.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {root,bundle,rules:candidate,sha,open}=require('./candidate.cjs');
const {ctx,rules,cut,model,lib,ok,args,events,env,reset,API}=require(path.join(root,'verify-core-runtime.cjs'));
const mod=rules.sidecars.find(f=>f.name==='renderer.mjs');assert.equal(sha(mod.content),mod.sha256);
const fixture=fs.readFileSync(path.join(root,'verify-core-renderer.cjs'),'utf8');
const walk=function*(t){if(Array.isArray(t)){for(const el of t)yield* walk(el)}else if(t?.props){yield t;yield* walk(t.props.children)}};
const visible=t=>Array.isArray(t)?t.map(visible).join(' '):t?.props?visible(t.props.children):typeof t==='string'?t:'';
const {hooks,createRetryStatus}=new Function('mod','suite',cut(fixture,'const code=mod.content.replaceAll(',"const payload={state:'retrying'")+';return {hooks,createRetryStatus}')(mod,{nodes:t=>[...walk(t)]});
const svc=rules.parts.find(p=>p.name.startsWith('out/main/AgentSessionMessageService-'));let service=ctx.text(svc.name);for(const edit of svc.rules)service=service.split(edit.from).join(edit.to);assert.equal(sha(service),svc.updated);
const scratch=fs.mkdtempSync(path.join(__dirname,'schema-'));
const checks=[];
(async()=>{
 for(const name of ctx.source.files.keys())if(name.startsWith('node_modules/zod/')&&name.endsWith('.cjs')){const out=path.join(scratch,name.slice('node_modules/'.length));assert(out.startsWith(scratch+path.sep));fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,ctx.source.read(name))}
 const M=require(path.join(scratch,'zod/index.cjs'));
 const schema=new Function('M','return '+cut(service,'M.discriminatedUnion(`state`,[M.object({state:M.literal(`retrying`)',',st=M.object('))(M);env.require_AgentSessionMessageService.bt=schema;
 const cases=[['bearer','Bearer DemoPlaceholder','DemoPlaceholder'],['url','https://fixture.invalid/marker','fixture.invalid'],['label','api_key=FixtureValue','FixtureValue'],['route','switching path DemoRoute','DemoRoute'],['pool','pool size 98765','98765'],['ordinal','key #77777','#77777'],['translated-label','密钥：DemoLabel','DemoLabel'],['structured-extra','temporary busy','DemoNode']];
 for(const [id,detail,marker] of cases){
  reset();let n=0;const runner=lib.wrap({cpInteractive:true,cherryProvider:'fixture',onRetryEvent:x=>events.push(x),fallbacks:[],retryPolicy:lib.read()})(model(async()=>{if(!n++)throw new API(503,'StillReadable · '+detail,{}, {error:{keyNo:72451,credential:'DemoNode'}});return ok}));
  await runner.doGenerate(args());assert.equal(n,2);const parsed=events.map(e=>schema.parse(e));const data=parsed.find(e=>e.state==='retrying');assert(data&&data.cherry.history.length>0);
  const ui=hooks(React=>createRetryStatus({React,Spinner:'Spinner',useTranslation:()=>({})}),{data});
  const small=visible(ui.render());ui.find(n=>Object.hasOwn(n.props,'data-cherryplus-retry-toggle')).props.onClick();const big=visible(ui.render());ui.dispose();assert(small.includes('StillReadable')&&big.includes('近期失败'));
  const status={eventHidden:!JSON.stringify(parsed).includes(marker),collapsedHidden:!small.includes(marker),expandedHidden:!big.includes(marker)};const pass=Object.values(status).every(Boolean);checks.push(pass);console.log((pass?'PASS ':'REPRO ')+id+' '+JSON.stringify(status));
 }
 assert.equal(checks.length,8,'incomplete display suite');console.log('SUMMARY checks='+checks.length+' repro='+checks.filter(t=>!t).length);if(checks.some(t=>!t))process.exitCode=1;
})().catch(e=>{console.error(e.stack?.slice(0,800));process.exitCode=2}).finally(()=>fs.rmSync(scratch,{recursive:true,force:true}));
