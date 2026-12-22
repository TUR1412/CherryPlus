'use strict';
// Node is the canonical source printer for embedded function definitions.
// Run `node build-rules.cjs [destination-dir]` with the verified stock ASAR.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {open,STOCK,HOST,sha}=require('./modules/v2210-base.cjs');
const {layout,syntax}=require('./modules/archive.cjs');
const revision='cherry-local-3.6.2';
const adapters=['terminal','runtime','settings','provider','drawer','conversation','order','ui'];
function compose(){
  assert(!process.versions.bun&&process.versions.node.split('.')[0]==='22','Use Node 22 to generate this version of the rules');
  const ctx=open();
  for(const name of adapters)require('./modules/v2210-'+name+'.cjs').apply(ctx);
  return ctx;
}
function cssSyntax(style){
  assert(!/@import|url\s*\(/i.test(style));
  assert(style.includes('prefers-reduced-motion:reduce')&&style.includes('prefers-reduced-motion:no-preference'));
  const script=`const contents=await Bun.stdin.text();const result=await Bun.build({entrypoints:['cp360.css'],write:false,plugins:[{name:'isolated-style',setup(builder){builder.onResolve({filter:/cp360[.]css$/},()=>({path:'cp360.css',namespace:'memory'}));builder.onLoad({filter:/.*/,namespace:'memory'},()=>({contents,loader:'css'}))}}]});if(!result.success||result.outputs.length!==1||result.logs.some(row=>row.level==='error'))throw Error(String(result.logs))`;
  const x=spawnSync('bun',['-e',script],{cwd:__dirname,input:style,encoding:'utf8',timeout:25000,windowsHide:true});
  assert.equal(x.status,0,'CSS syntax: '+(x.error?.message||x.stderr).slice(0,320));
}
function manifest(ctx){
  const cs=fs.readFileSync(path.join(__dirname,'Asar.cs'),'utf8'),engine=fs.readFileSync(path.join(__dirname,'PatchEngine.cs'),'utf8');
  const allowed=cs.split('string[] Allowed = {')[1].split('};')[0].match(/out\/[\w./-]+\.(?:js|css)/g);
  assert.deepEqual([...ctx.parts.keys()].sort(),allowed.sort(),'C# module allow-list mismatch');
  assert([STOCK,HOST,revision].every(key=>engine.includes('"'+key+'"')));
  assert(!allowed.some(name=>/ModelList-|check-panel|KeyExport|pi-durable/i.test(name)));
  const prefName='usePreference-b8kRf4oN.js';
  assert(ctx.get('out/renderer/assets/general-cv_5-wcb.js').includes('import{n as g,t as _}from"./'+prefName+'"'));
  assert(ctx.text('out/renderer/windows/main/index.html').includes('useWebSearchFallbackNotice-W6-_gNgg.css'));
  const {source,bytes}=ctx,changes=new Map(),parts=[];
  for(const {name,code,rules,stock,title} of ctx.parts.values()){
    let replay=source.text(name);
    const item=source.files.get(name),integrity=item.entry.integrity,block=integrity.blockSize;
    assert.equal(integrity.algorithm,'SHA256');assert.equal(integrity.hash,stock);assert.equal(sha(source.read(name)),stock);
    assert(Number.isSafeInteger(block)&&block>0);
    for(let i=0;i<item.size;i+=block)assert.equal(integrity.blocks[i/block],sha(bytes.subarray(item.pos+i,item.pos+Math.min(i+block,item.size))));
    for(const rule of rules){assert(rule.from.length<=8192&&rule.count>0);const split=replay.split(rule.from);assert.equal(split.length-1,rule.count);replay=split.join(rule.to)}
    assert.equal(replay,code);assert.notEqual(sha(code),stock);
    if(name.endsWith('.js'))syntax(code,name.startsWith('out/renderer/'));
    else{assert(code.startsWith(source.text(name).trimEnd()));cssSyntax(require('./modules/v2210-ui.cjs').style)}
    const data=Buffer.from(code,'utf8'),updated=sha(data),blocks=[];
    for(let i=0;i<data.length;i+=block)blocks.push(sha(data.subarray(i,i+block)));
    changes.set(name,data);item.entry.size=data.length;Object.assign(integrity,{hash:updated,blocks});
    parts.push({name,title,stock,updated,rules});
    console.log('PASS',name,rules.length);
  }
  const plan=layout(bytes,source,changes);
  assert.notEqual(plan.hash,STOCK);
  return {revision,version:source.version,stock:STOCK,target:plan.hash,prefName,parts};
}
function build(destination){
  const resource=manifest(compose()),rules=JSON.stringify(resource),dir=path.resolve(destination||__dirname);
  assert(!/(?:[A-Z]:[\\/]+Users[\\/]+|noreply\.github\.com|gh[pousr]_[\w]{22,}|github_pat_[\w]{24,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-[a-zA-Z0-9]{24,})/i.test(rules),'Unexpected private data in rule set');
  fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'Rules.json'),tmp=file+'.'+process.pid+'.tmp';
  try{fs.writeFileSync(tmp,rules,{flag:'wx'});assert.equal(sha(fs.readFileSync(tmp)),sha(rules));fs.renameSync(tmp,file)}finally{fs.rmSync(tmp,{force:true})}
  console.log('Rules SHA256:',sha(rules),'parts:',resource.parts.length,'edits:',resource.parts.reduce((n,p)=>n+p.rules.length,0));
  console.log('Expected V3.6.2 ASAR ('+resource.version+'):',resource.target);
}
if(require.main===module)build(process.argv[2]);
module.exports={compose,manifest,build};
