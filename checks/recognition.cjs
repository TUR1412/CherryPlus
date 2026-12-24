'use strict';
// Rebuild the package bytes in a private lab. Never create or edit a real receipt.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {root,rules,sha,open}=require('./candidate.cjs');
const {STOCK,HOST,stockFile}=require('../modules/v2211-base.cjs');
const {layout}=require('../modules/archive.cjs');
const {selectSource}=require('../adapt.cjs');
const base=stockFile(),prev=process.env.LOCALAPPDATA;
const official=process.env.CHERRYPLUS_OFFICIAL_DIR||path.join(prev,'Programs','Cherry Studio');
const exe=path.join(official,'Cherry Studio.exe');assert.equal(sha(fs.readFileSync(exe)),HOST);
const lab=fs.mkdtempSync(path.join(root,'local','check-recognition-'));
const app=path.join(lab,'app'),res=path.join(app,'resources'),file=path.join(res,'app.asar');
const core=path.join(res,'cherryplus',rules.revision.slice('cherry-local-'.length));
const save=path.join(lab,'CherryRetry','originals'),backup=path.join(save,STOCK+'.asar');
const receipt=path.join(save,rules.target+'.json');
const proof={version:rules.version,revision:rules.revision,stock:STOCK,patched:rules.target};
function assemble(){
 const {bytes,source}=open(fs.readFileSync(backup)),edits=new Map();
 for(const part of rules.parts){
  const item=source.files.get(part.name),integrity=item.entry.integrity;
  let code=source.text(part.name);assert.equal(sha(code),part.stock);
  for(const rule of part.rules){const chunks=code.split(rule.from);assert.equal(chunks.length,rule.count+1);code=chunks.join(rule.to)}
  const data=Buffer.from(code);assert.equal(sha(data),part.updated);item.entry.size=data.length;
  integrity.hash=part.updated;integrity.blocks=[];
  for(let i=0;i<data.length;i+=integrity.blockSize)integrity.blocks.push(sha(data.subarray(i,i+integrity.blockSize)));
  edits.set(part.name,data);
 }
 const built=layout(bytes,source,edits);assert.equal(built.hash,rules.target);
 fs.writeFileSync(file,Buffer.concat(built.parts),{flag:'wx'});
 for(const part of rules.sidecars)fs.writeFileSync(path.join(core,part.name),part.content,{flag:'wx'});
}
function expectMode(name,mode,archive=file){
 const result=selectSource(archive);assert.equal(result.mode,mode,name);
 if(mode.startsWith('verified-'))assert.equal(result.archive,backup);
 else assert.equal(result.archive,archive);
 console.log('PASS recognition:',name,mode);
}
try{
 fs.mkdirSync(core,{recursive:true});fs.mkdirSync(save,{recursive:true});
 fs.copyFileSync(base,backup);fs.copyFileSync(exe,path.join(app,'Cherry Studio.exe'));
 process.env.LOCALAPPDATA=lab;
 expectMode('verified stock','official-stock',backup);
 assemble();expectMode('absent receipt','unrecognized');
 fs.writeFileSync(receipt,JSON.stringify({...proof,revision:'cherry-local-3.6.6'}));
 expectMode('wrong revision','invalid-install-receipt');
 fs.writeFileSync(receipt,JSON.stringify(proof));
 const reportDir=path.join(lab,'probe');
 const result=spawnSync(process.execPath,['adapt.cjs',app,reportDir,'--probe'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:80000});
 assert.equal(result.status,0,result.stderr?.slice(-450)||'probe failed');
 const report=JSON.parse(fs.readFileSync(path.join(reportDir,'compatibility.json'),'utf8'));
 assert.equal(report.sourceMode,'verified-enhancement-current');assert.equal(report.supported,true);
 assert.equal(report.host,HOST);assert.equal(report.stock,STOCK);assert.equal(report.installedArchive,rules.target);
 assert.equal(report.previousRevision,rules.revision);assert.deepEqual(report.core,rules.sidecars.map(({name,sha256})=>({name,sha256})));
 console.log('PASS recognition: same revision CLI probe, verified-enhancement-current');
 const main=path.join(core,'main.cjs');const source=fs.readFileSync(main),changed=Buffer.from(source);changed[0]^=1;
 fs.writeFileSync(main,changed);expectMode('altered module','changed-current-modules');assert.equal(sha(fs.readFileSync(main)),sha(changed));fs.writeFileSync(main,source);
 const unknown=path.join(res,'unrecognized.asar');fs.writeFileSync(unknown,'synthetic-unrecognized-host');
 const digest=sha(fs.readFileSync(unknown));fs.writeFileSync(path.join(save,digest+'.json'),JSON.stringify({...proof,patched:digest}));
 expectMode('unrecognized bytes despite receipt','unrecognized',unknown);
 fs.appendFileSync(backup,'x');expectMode('changed backup','missing-verified-backup');
 assert.equal(sha(fs.readFileSync(file)),rules.target);assert.equal(sha(fs.readFileSync(base)),STOCK);
 console.log('PASS recognition: source and staged host unchanged');
}finally{
 if(prev===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=prev;
 fs.rmSync(lab,{recursive:true,force:true});
}
