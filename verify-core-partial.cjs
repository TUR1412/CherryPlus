'use strict';
// Compile reduced manifests and exercise only disposable copies of the reviewed package.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const build=require('./build-rules.cjs'),base=require('./modules/v2211-base.cjs');
const root=path.join(__dirname,'local');fs.mkdirSync(root,{recursive:true});
const app=process.env.CHERRYPLUS_OFFICIAL_DIR||path.join(process.env.LOCALAPPDATA,'Programs','Cherry Studio');
const stock=base.stockFile(),before=base.sha(fs.readFileSync(path.join(app,'resources','app.asar')));
function run(file,args,cwd){const p=spawnSync(file,args,{cwd,encoding:'utf8',windowsHide:true,timeout:120000});if(p.stdout)process.stdout.write(p.stdout);assert.equal(p.status,0,p.error?.message||p.stderr||'partial verification failed')}
for(const disabled of [['subagent-recovery','retry-status-ui'],['retry-engine','key-management-ui'],['key-service']]){
 const folder=fs.mkdtempSync(path.join(root,'partial-'));
 try{
  const ctx=build.compose({forceDisable:disabled}),rules=build.manifest(ctx);
  assert(ctx.canApply&&disabled.every(n=>!rules.capabilities[n].enabled));
  const js=ctx.get('out/main/main.js');assert.equal(js.includes('cherryTasks:require('),rules.capabilities['subagent-recovery'].enabled);
  assert.equal(js.includes('cherryProviderRoutes='),rules.capabilities['key-service'].enabled);
  if(disabled.includes('retry-engine'))assert.deepEqual(rules.sidecars.map(f=>f.name),['main.cjs']);
  fs.writeFileSync(path.join(folder,'Rules.json'),JSON.stringify(rules));
  for(const file of ['Program.cs','LauncherInstall.cs','PatchEngine.cs','Asar.cs','CoreInstall.cs','TestLauncher.cs','cherry.ico','CherryPlus.manifest','build.ps1'])fs.copyFileSync(path.join(__dirname,file),path.join(folder,file));
  run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(folder,'build.ps1'),'-Test'],folder);
  run(path.join(folder,'TestLauncher.exe'),[rules.target,app,'-','-',stock,'partial'],folder);
  assert.equal(base.sha(fs.readFileSync(path.join(app,'resources','app.asar'))),before);assert.equal(base.sha(fs.readFileSync(stock)),base.STOCK);
  console.log('PASS isolated reduced profile:',disabled.join('+'),rules.parts.length,'assets;',rules.sidecars.length,'external modules');
 }finally{fs.rmSync(folder,{recursive:true,force:true})}
}
