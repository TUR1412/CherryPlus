'use strict';
// One reproducible entry for interface inventory, build and isolated verification.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const {unpack,sha}=require('./modules/archive.cjs'),{STOCK,HOST}=require('./modules/v2211-base.cjs');
const prior=new Map([
 ['f7d9246c60d13b62bf4a6861c4db65a52051c418ee4e9952ba32e1392a5f2441','cherry-local-3.6.6'],
 ['3e3ac553eec118af044781b36c6c812da59445dd38e83202e74074aa183a7b7a','cherry-local-3.6.5'],
 ['46c59c1312b4fdf9bfdf787de7385965070a5185172defe2a219e00aeba6cb75','cherry-local-3.6.4'],
 ['88b7d80f7ba32202296d792d57ce62f83372867ba4ed9cf6afd30d08643d9d20','cherry-local-3.6.3']
]);
const contracts={
 subagents:['function backgroundRefusal(','function meteredModels(','async function spawn(context, call)'],
 runtime:['function createRetryableWrap(','function buildApiKeyFallbackModels(','function selectApiKey(','function readRetryPolicy('],
 keys:['registerDataService(`ProviderService`','resolveApiKey(','replaceApiKeys('],
 drawer:['function ProviderApiKeyListDrawer(','function ApiKeyDraftRow(','function ApiKeyDisplayRow(']
};
function inventory(archive){
 const bytes=fs.readFileSync(archive),source=unpack(bytes),files=[...source.files.keys()].filter(n=>n.startsWith('out/')&&n.endsWith('.js')||n===require('./adapters/2211-subagents.cjs').file),interfaces={};
 for(const [label,needles]of Object.entries(contracts)){
  const matches=files.filter(name=>needles.every(needle=>source.text(name).includes(needle)));
  interfaces[label]={matched:matches.length===1,count:matches.length,...matches.length===1&&{file:matches[0],sha256:sha(source.read(matches[0]))}};
 }
 return {version:source.version,stock:sha(bytes),interfaces};
}
function selectSource(archive){
 const installedHash=sha(fs.readFileSync(archive));
 if(installedHash===STOCK)return {archive,installedHash,mode:'official-stock'};
 const build=require('./build-rules.cjs'),previous=prior.get(installedHash);
 const base=path.join(process.env.LOCALAPPDATA||'','CherryRetry','originals');
 const backup=path.join(base,STOCK+'.asar'),receiptPath=path.join(base,installedHash+'.json');
 const reject=mode=>({archive,installedHash,mode});
 if(!fs.existsSync(receiptPath))return reject(previous?'missing-verified-backup':'unrecognized');
 let receipt;
 try{
  const stat=fs.lstatSync(receiptPath);
  if(!stat.isFile()||stat.size>=2048)return reject('invalid-install-receipt');
  receipt=JSON.parse(fs.readFileSync(receiptPath,'utf8'));
 }catch{return reject('invalid-install-receipt')}
 if(receipt?.patched!==installedHash||receipt?.stock!==STOCK||receipt?.version!=='2.2.11'||receipt?.revision!==(previous??build.revision))return reject('invalid-install-receipt');
 if(!fs.existsSync(backup)||!fs.lstatSync(backup).isFile()||sha(fs.readFileSync(backup))!==STOCK)return reject('missing-verified-backup');
 if(!previous){
  // The current build cannot be on its own predecessor list. Reproduce it
  // from verified stock, and check the immutable modules, not just the receipt.
  const rebuilt=build.manifest(build.compose({archive:backup}));
  if(rebuilt.target!==installedHash)return reject('unrecognized');
  const core=path.join(path.dirname(archive),'cherryplus',build.revision.slice('cherry-local-'.length));
  try{
   if(!fs.lstatSync(path.dirname(core)).isDirectory()||!fs.lstatSync(core).isDirectory()||fs.readdirSync(core).length!==rebuilt.sidecars.length)return reject('changed-current-modules');
   for(const part of rebuilt.sidecars){
    const file=path.join(core,part.name),st=fs.lstatSync(file);
    if(!st.isFile()||st.size!==Buffer.byteLength(part.content)||sha(fs.readFileSync(file))!==part.sha256)return reject('changed-current-modules');
   }
  }catch{return reject('changed-current-modules')}
 }
 return {archive:backup,installedArchive:archive,installedHash,mode:previous?'verified-enhancement-upgrade':'verified-enhancement-current',previousRevision:receipt.revision};
}
function run(){
 const raw=process.argv.slice(2),probe=raw.includes('--probe'),args=raw.filter(x=>x!=='--probe');
 assert(args.length<=2,'Usage: node adapt.cjs [official-app-directory] [output-directory] [--probe]');
 const app=path.resolve(args[0]||path.join(process.env.LOCALAPPDATA,'Programs','Cherry Studio'));
 const installedArchive=path.join(app,'resources','app.asar'),exe=path.join(app,'Cherry Studio.exe');
 const output=path.resolve(args[1]||path.join(__dirname,'local','candidate'));
 const inside=(parent,file)=>{const rel=path.relative(parent,file);return !rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep))};
 assert(path.relative(__dirname,output)!==''&&!inside(app,output),'Output must stay outside the official installation');
 const source=selectSource(installedArchive),report=inventory(source.archive);
 report.installedArchive=source.installedHash;report.sourceMode=source.mode;report.previousRevision=source.previousRevision;
 const build=require('./build-rules.cjs');
 report.host=sha(fs.readFileSync(exe));report.supported=['official-stock','verified-enhancement-upgrade','verified-enhancement-current'].includes(source.mode)&&report.stock===STOCK&&report.host===HOST;
 const checked=report.supported?build.compose({archive:source.archive}):null;
 report.capabilities=checked?.capabilities??Object.fromEntries(Object.keys(build.owners).map(key=>[key,{enabled:false,assets:[],reason:'未审核的宿主或未验证的原件，不启用增强。'}]));
 report.supported=checked?.canApply===true;
 report.coreApi=1;report.core=report.supported?build.sidecars(report.capabilities).map(({name,sha256})=>({name,sha256})):[];
 fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'compatibility.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));if(probe)return;
 assert(report.supported,'This official build or previous enhancement needs a reviewed host map or a verified backup. The installed app was not changed. See compatibility.json.');
 const env={...process.env,CHERRY_STOCK_ASAR:source.archive,CHERRYPLUS_OFFICIAL_DIR:app,CHERRYPLUS_PROVIDER_CORE:path.join(output,'main.cjs')};
 const exec=(command,argv)=>{const result=spawnSync(command,argv,{cwd:__dirname,env,encoding:'utf8',windowsHide:true,timeout:180000});if(result.stdout)process.stdout.write(result.stdout);if(result.stderr)process.stderr.write(result.stderr);assert.equal(result.status,0,result.error?.message||command+' failed')};
 exec(process.execPath,['build-rules.cjs',output]);
 const rules=JSON.parse(fs.readFileSync(path.join(output,'Rules.json'),'utf8'));assert.deepEqual(report.capabilities,rules.capabilities);assert.equal(report.stock,rules.stock);report.core=rules.sidecars.map(({name,sha256})=>({name,sha256}));report.candidateAsar=rules.target;fs.writeFileSync(path.join(output,'compatibility.json'),JSON.stringify(report,null,2)+'\n');for(const f of rules.sidecars)fs.writeFileSync(path.join(output,f.name),f.content);
 const has=name=>rules.capabilities[name]?.enabled===true;
 for(const [suite,enabled] of [['verify-core-cooldown.cjs',has('retry-engine')],['verify-core-subagents.cjs',has('subagent-recovery')],['verify-core-runtime.cjs',has('retry-engine')],['verify-core-events.cjs',has('retry-engine')&&has('retry-status-ui')],['verify-core-provider.cjs',has('key-service')],['verify-auto-pause.cjs',has('key-service')&&has('retry-engine')],['verify-core-renderer.cjs',has('key-management-ui')],['verify-core-electron.cjs',has('key-management-ui')&&has('retry-engine')]]){
  if(enabled)exec(process.execPath,[suite,output]);else console.log('SKIP inactive capability:',suite);
 }
 // The four regression files must run against the generated candidate, not a prior snapshot.
 for(const [suite,enabled] of [
  ['chat-stream',has('retry-engine')],['requests',has('retry-engine')&&has('key-service')],['children',has('subagent-recovery')],
  ['gateway',has('retry-status-ui')],['display',has('retry-status-ui')]
 ]){
  if(enabled)exec(process.execPath,['checks/'+suite+'.cjs',output]);else console.log('SKIP inactive capability:',suite);
 }
 if(Object.values(rules.capabilities).every(c=>c.enabled))exec(process.execPath,['checks/recognition.cjs',output]);
 for(const name of ['Program.cs','LauncherInstall.cs','PatchEngine.cs','Asar.cs','CoreInstall.cs','TestLauncher.cs','cherry.ico','CherryPlus.manifest','build.ps1'])fs.copyFileSync(path.join(__dirname,name),path.join(output,name));
 assert(process.platform==='win32','Launcher compilation requires Windows');
 exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(output,'build.ps1'),'-Test']);
 const previous=path.join(process.env.LOCALAPPDATA||'','CherryRetry','CherryPlus.exe');
 const launcher=fs.existsSync(previous)&&['710c3aae96ace3d33cd2ace08acfa85759f206caa8aa9f2939581c92058d0b07','eb84127c801d334246427a40f5e4b2c8df8ad247cc25c35a90e8e8361a519b08','60aed397305b304d3158702bbc17d008aff5b3f049cae1fb88b4b1e2ec45dc28','cba17b40cfb2a942c4448fef0d8a26ba70cd3c197ac563d9dcc05ed4531e25ba','541bbc373d8c5c9ac7cd457e64ad6662b53ffd80a1e7b180d232f217bf8fd4f2','b4c2c4c558c887b8041beb107fecd686338fcb0a1d8d44d77a10e6828b87a96a'].includes(sha(fs.readFileSync(previous)))?previous:
  path.join(__dirname,'local','previous','CherryPlus-3.6.2.exe');
 const upgrade=source.mode==='verified-enhancement-upgrade';
 if(upgrade&&!fs.existsSync(launcher))throw Error('No recognized predecessor launcher is available for the upgrade test.');
 const testArgs=source.mode==='official-stock'?[rules.target,app]:upgrade?[rules.target,app,'installed',launcher,source.archive]:[rules.target,app,'-','-',source.archive];
 exec(path.join(output,'TestLauncher.exe'),testArgs);
 console.log('PASS isolated candidate and enabled feature checks; installed client unchanged.');
}
if(require.main===module)try{run()}catch(error){console.error(error.message);process.exitCode=1}
module.exports={inventory,selectSource};
