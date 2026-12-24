'use strict';
// Deterministic adapter compilation with per-feature fail-closed boundaries.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const {open,STOCK,HOST,sha}=require('./modules/v2211-base.cjs'),{layout,syntax}=require('./modules/archive.cjs');
const revision='cherry-local-3.6.7';
const owners={
 'subagent-recovery':['out/main/main.js',require('./adapters/2211-subagents.cjs').file],
 preferences:['out/main/streamManager-Q-Sk1XXn.js','out/renderer/assets/preferenceSchemas-DTSozzm9.js','out/renderer/assets/useLanguageSync-B3RQD_e2.js'],
 
 'retry-engine':['out/main/streamManager-Q-Sk1XXn.js','out/main/main.js','out/renderer/assets/general-tQvk8TOi.js'],
 'retry-status-ui':['out/main/AgentSessionMessageService-BQQRDs8j.js','out/renderer/assets/uiParts-BMpMj-mj.js','out/renderer/assets/MessageContent-CihkynsO.js'],
 'key-service':['out/main/ModelService-B1sGmU9e.js','out/main/main.js'],
 'key-management-ui':['out/renderer/assets/ProviderSettings-pojhYSYR.js']
};
const deps={'subagent-recovery':['retry-engine'],preferences:[], 'retry-engine':['preferences'], 'retry-status-ui':['retry-engine'], 'key-service':['preferences'],'key-management-ui':['key-service']};
const validAssets=new Set(Object.values(owners).flat());
function restore(ctx,snapshot){ctx.parts.clear();for(const [name,item]of snapshot)ctx.parts.set(name,item)}
function group(ctx,name,apply,forcedFailure){
 if(forcedFailure){ctx.capabilities[name]={enabled:false,reason:'隔离回归注入：'+forcedFailure,assets:[]};return}
 if(deps[name].some(required=>ctx.capabilities[required]?.enabled!==true)){ctx.capabilities[name]={enabled:false,reason:'依赖能力没有通过唯一接口检查。',assets:[]};return}
 const snapshot=new Map([...ctx.parts].map(([key,value])=>[key,structuredClone(value)]));
 try{
  apply(ctx);const changed=new Set();
  for(const [key,value]of ctx.parts){if(!snapshot.has(key)||value.code!==snapshot.get(key).code)changed.add(key)}
  assert(changed.size>0,'没有应用宿主接入点');
  const planned=owners[name];assert(changed.size===planned.length&&[...changed].every(asset=>planned.includes(asset)),'写入了该能力之外的宿主资产');
  const adapters=ctx.capabilities[name]??={enabled:false,reason:'',assets:[]};adapters.enabled=true;adapters.reason='唯一结构锚点和固定哈希全部匹配。';adapters.assets=[...changed].sort();
  for(const asset of changed){const part=ctx.parts.get(asset);part.capabilities=[...new Set([...(part.capabilities??[]),name])].sort()}
 }catch(error){restore(ctx,snapshot);ctx.capabilities[name]={enabled:false,reason:String(error?.message??error).slice(0,200),assets:[]}}
}
function compose({forceDisable=[],archive}={}){
 assert(process.versions.node.split('.')[0]==='22','Use Node 22');const ctx=open(archive?fs.readFileSync(archive):undefined);ctx.capabilities={};const settings=require('./adapters/2211-settings.cjs');
 const run=(name,fn)=>group(ctx,name,fn,forceDisable.includes(name)?'synthetic adapter mismatch':undefined);
 run('preferences',settings.applyPreferences);
 run('retry-engine',c=>{settings.applyRetrySettings(c);require('./adapters/2211-retry-engine.cjs').apply(c)});
 run('retry-status-ui',settings.applyRetryStatus);
 run('subagent-recovery',require('./adapters/2211-subagents.cjs').apply);
 run('key-service',c=>require('./adapters/2211-provider.cjs').apply(c));
 run('key-management-ui',c=>require('./adapters/2211-renderer.cjs').apply(c));
 ctx.canApply=ctx.capabilities['retry-engine']?.enabled===true||ctx.capabilities['key-service']?.enabled===true;
 for(const [name,record]of Object.entries(ctx.capabilities))console.log(record.enabled?'PASS capability':'DEGRADED capability',name,record.reason,record.assets.join(','));
 return ctx;
}
function sidecars(capabilities){const hasRenderer=['retry-engine','retry-status-ui','key-management-ui'].some(name=>capabilities?.[name]?.enabled===true);return ['main.cjs',...(hasRenderer?['renderer.mjs']:[])].map(name=>{
 const content=require('./core/build-'+name.split('.')[0]+'.cjs').source().replaceAll('\r\n','\n');
 const parsed=spawnSync(process.execPath,['--input-type='+(name.endsWith('.mjs')?'module':'commonjs'),'--check'],{input:content,encoding:'utf8',windowsHide:true});assert.equal(parsed.status,0,parsed.stderr);
 assert(!/require\(['"]\.{1,2}\//.test(content));assert(!/\b(?:eval|Function)\s*\(/.test(content));assert(!/\b(?:ProviderSettings|streamManager|ModelService|usePreference)-[\w-]{8}\.js/.test(content));
 return {name,content,sha256:sha(content)}
})}
function manifest(ctx){
 assert(ctx.canApply,'没有可安全接入的重试或密钥核心能力；不会生成应用补丁。');
 const csharp=fs.readFileSync(path.join(__dirname,'Asar.cs'),'utf8'),expected=csharp.split('string[] Allowed = {')[1].split('};')[0].match(/(?:out|node_modules)\/[\w@./-]+\.(?:m?js|css)/g);
 const enabled=new Map();for(const [capability,record]of Object.entries(ctx.capabilities))if(record.enabled)for(const asset of record.assets){assert(validAssets.has(asset));enabled.set(asset,[...(enabled.get(asset)??[]),capability].sort())}
 assert.deepEqual([...ctx.parts.keys()].sort(),[...enabled.keys()].sort());const {source,bytes}=ctx,changes=new Map(),parts=[];
 for(const [name,p]of ctx.parts){assert(expected.includes(name)&&p.capabilities.join(',')===enabled.get(name).join(','));let replay=source.text(name);
  const item=source.files.get(name),integrity=item.entry.integrity,block=integrity.blockSize;assert.equal(integrity.algorithm,'SHA256');assert.equal(integrity.hash,p.stock);
  for(let i=0;i<item.size;i+=block){const length=Math.min(block,item.size-i);assert.equal(integrity.blocks[i/block],sha(bytes.subarray(item.pos+i,item.pos+i+length)));}
  for(const rule of p.rules){const split=replay.split(rule.from);assert.equal(split.length-1,rule.count);replay=split.join(rule.to)}assert.equal(replay,p.code);syntax(p.code,name.startsWith('out/renderer/'));
  const data=Buffer.from(p.code),blocks=[];for(let i=0;i<data.length;i+=block)blocks.push(sha(data.subarray(i,i+block)));
  changes.set(name,data);item.entry.size=data.length;Object.assign(integrity,{hash:sha(data),blocks});parts.push({name,title:p.title,stock:p.stock,updated:sha(data),rules:p.rules,capabilities:p.capabilities});
 }
 const final=layout(bytes,source,changes);return {revision,version:source.version,stock:STOCK,target:final.hash,prefName:'usePreference-Be47eRcR.js',capabilities:ctx.capabilities,parts,sidecars:sidecars(ctx.capabilities)};
}
function build(output){const resource=manifest(compose()),rules=JSON.stringify(resource),dir=path.resolve(output??__dirname);assert(!/(?:[A-Z]:[\\/]+Users[\\/]+|gh[pousr]_[\w]{22,}|github_pat_[\w]{24,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-[a-zA-Z0-9]{24,})/i.test(rules));fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'Rules.json'),tmp=file+'.'+process.pid+'.tmp';try{fs.writeFileSync(tmp,rules,{flag:'wx'});assert.equal(sha(fs.readFileSync(tmp)),sha(rules));fs.renameSync(tmp,file)}finally{fs.rmSync(tmp,{force:true})}console.log('Rules SHA256:',sha(rules),'parts:',resource.parts.length,'edits:',resource.parts.reduce((n,p)=>n+p.rules.length,0));console.log('Expected V3.6.7 ASAR:',resource.target);return resource}
if(require.main===module)try{build(process.argv[2])}catch(error){console.error(error.stack||error);process.exitCode=1}
module.exports={compose,manifest,build,sidecars,owners,deps,revision};
