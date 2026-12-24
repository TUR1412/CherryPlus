'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{open,sha}=require('./modules/v2211-base.cjs');
const ctx=open(),lab=path.join(__dirname,'local','electron-core'),resources=path.join(lab,'resources'),out=path.join(resources,'cherryplus','3.6.7');
const built=path.resolve(process.argv[2]||'local/final364');
const rules=JSON.parse(fs.readFileSync(path.join(built,'Rules.json')));
const official=process.env.CHERRYPLUS_OFFICIAL_DIR||path.join(process.env.LOCALAPPDATA,'Programs','Cherry Studio');
const stockExe=path.join(official,'Cherry Studio.exe');
assert.equal(sha(fs.readFileSync(stockExe)),require('./modules/v2211-base.cjs').HOST);
fs.mkdirSync(resources,{recursive:true});
const runtime=fs.existsSync(path.join(official,'locales'))?official:path.join(process.env.LOCALAPPDATA,'Programs','Cherry Studio');
assert.equal(sha(fs.readFileSync(path.join(runtime,'Cherry Studio.exe'))),require('./modules/v2211-base.cjs').HOST);
if(!fs.existsSync(path.join(lab,'Cherry Studio.exe'))||!fs.existsSync(path.join(lab,'locales'))){
  for(const item of fs.readdirSync(runtime,{withFileTypes:true}))if(item.isFile()&&item.name!=='Uninstall Cherry Studio.exe')fs.copyFileSync(path.join(runtime,item.name),path.join(lab,item.name));
  fs.cpSync(path.join(runtime,'locales'),path.join(lab,'locales'),{recursive:true});
}
assert.equal(sha(fs.readFileSync(path.join(lab,'Cherry Studio.exe'))),require('./modules/v2211-base.cjs').HOST);
fs.mkdirSync(out,{recursive:true});for(const f of rules.sidecars){assert.equal(sha(f.content),f.sha256);fs.writeFileSync(path.join(out,f.name),f.content)}
const files=new Map();
for(const name of ['rolldown-runtime-C6Wizep-.js','react-bRqpr22b.js','react-dom-Cg-wwOI2.js','jsx-runtime-C3KBytXH.js'])files.set('out/renderer/assets/'+name,ctx.text('out/renderer/assets/'+name));
const chunk=ctx.text('out/renderer/assets/useWebSearchFallbackNotice-BZiU7gMD.js');
const start=chunk.indexOf('var ot=n('),end=chunk.indexOf(',ut=`10.73.0`,T=globalThis;',start);assert(start>0&&end>start);
files.set('out/renderer/assets/probe-client.mjs',`import {t as n} from './rolldown-runtime-C6Wizep-.js';import {t as r} from './react-bRqpr22b.js';import {t as i} from './react-dom-Cg-wwOI2.js';${chunk.slice(start,end)};export {lt as client};`);
const provider=ctx.text(ctx.find('out/renderer/assets/ProviderSettings-','function ProviderApiKeyListDrawer('));
const begin=provider.indexOf('function ApiKeyDraftRow('),stop=provider.indexOf('function ApiKey({',begin);assert(begin>0&&stop>begin);
const native=provider.slice(begin,stop);
const ui=String.raw`import {t as react} from './react-bRqpr22b.js';import {t as jsx} from './jsx-runtime-C3KBytXH.js';import {client} from './probe-client.mjs';
import {createKeyManager,createRetryStatus,createRetrySettings} from '../../../../cherryplus/3.6.7/renderer.mjs';
const Z=react(),$=jsx(),h=Z.createElement,errors=[];window.addEventListener('error',e=>errors.push(e.message));
const simple=tag=>function({children,...props}){for(const k of ['variant','size','onOpenChange','open','onClose','asChild'])delete props[k];return h(tag,props,children)};
const Input=simple('input'),Button=simple('button'),Tooltip=({children})=>children,HelpTooltip=({content})=>h('span',{title:content},'?');
const Switch=({onCheckedChange,checked,...props})=>h('input',{...props,size:undefined,type:'checkbox',checked,onChange:e=>onCheckedChange(e.target.checked)});
const Icon=()=>h('span',{'aria-hidden':true},'+'),P=()=>({t:key=>key}),Ee=key=>key.length<8?'••••••••':key.slice(0,2)+'****'+key.slice(-4);
const W={keyRow:'key-row',keyValue:'value'},G={},_e=Input,X=simple('div'),Y=Input,Kt=simple('div'),J=Tooltip,Ht=Icon,Ut=Icon,an=Icon,vt=Icon,kt=Switch,Ct=Icon,le=Icon,ue=Icon;
const qt=()=>[false,async()=>{}];
/*NATIVE_ROWS*/
const initial=()=>Array.from({length:200},(_,i)=>({id:String(i+1),label:'Synthetic '+(i+1),key:'dummy-key-'+String(i+1).padStart(4,'0'),isEnabled:true}));
const keys={demo:initial(),other:[{id:'other-1',label:'Other Provider',key:'other-synthetic',isEnabled:true}]};
const prefs={'chat.retry.local_continuous_v1':true,'chat.retry.local_idle_minutes_v350':5,'chat.retry.local_health_v2':[],
 'chat.retry.local_auth_notes_v1':[],'chat.retry.local_start_marks_v1':[{p:'demo',k:'150',at:1}],'chat.retry.local_balance_notices_v1':[],
 'chat.retry.local_balance_notice_only_v1':[],'chat.retry.local_auto_pause_v2':false};
let reloads=0;let notify=()=>{},current='demo',refresh=0;const writes=[];
const host={React:Z,usePreference:key=>[prefs[key],async value=>{prefs[key]=value;notify()}],useTranslation:P,
 useProviderApiKeys:p=>({data:{keys:keys[p],cherrySwitch:{providerId:p,stamp:'a'.repeat(64),restore:null}},refetch:async()=>{reloads++;keys[p]=keys[p].map(x=>prefs['chat.retry.local_health_v2'].some(r=>r.p===p&&r.k===x.id&&r.action==='paused')?{...x,isEnabled:false}:x);notify()}}),
 useProviderMutations:p=>({addApiKey:async(key,label)=>{keys[p]=[...keys[p],{id:'new-'+refresh++,key,label,isEnabled:true}];notify()},
 updateApiKey:async(id,patch)=>{keys[p]=keys[p].map(k=>k.id===id?{...k,...patch}:k);writes.push(['update',p,id]);notify()},
 deleteApiKey:async id=>{keys[p]=keys[p].filter(k=>k.id!==id);notify()}}),
 useMutation:()=>({trigger:async()=>{throw Error('Unexpected bulk write')}}),
 dataApiService:{get:async()=>{throw Error('unexpected read')},put:async()=>{throw Error('unexpected write')}},
 Button,Input,Switch,Tooltip,HelpTooltip,toast:{warning:m=>errors.push(m),error:m=>errors.push(m)},useCopyToClipboard:qt,
 Drawer:({children,footer})=>h('section',null,children,footer),ScrollArea:simple('div'),keyClasses:W,maskStoredApiKey,
 DraftRow:ApiKeyDraftRow,DisplayRow:ApiKeyDisplayRow,createId:()=> 'new-key',icons:{Plus:Icon,ChevronRight:Icon,ChevronDown:Icon,Search:Icon,Copy:Icon,Check:Icon,PenLine:Icon,Trash2:Icon}};
window.api={preference:{get:async key=>prefs[key],set:async(key,value)=>{prefs[key]=value;notify()}}};
const Manager=createKeyManager(host),Status=createRetryStatus({React:Z,useTranslation:P,Spinner:Icon}),Settings=createRetrySettings({React:Z,usePreference:host.usePreference,Row:simple('div'),Title:simple('label'),Switch,HelpTooltip});
function App(){const [,update]=Z.useState(0);notify=()=>update(v=>v+1);return h('main',null,h(Manager,{providerId:current,open:true,onClose(){}}),h(Settings,{language:'zh-CN'}),h(Status,{data:{state:'retrying',attempt:2,modelId:'synthetic',reason:'HTTP 503: CaseSensitiveFault'}}))}
const root=client().createRoot(document.getElementById('root'),{onUncaughtError:e=>errors.push(e.message)});root.render(h(App));
const wait=async()=>{await new Promise(r=>setTimeout(r,80))};
const must=(value,message)=>{if(!value)throw Error(message)};
const click=label=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.replaceAll('+','').trim()===label||x.getAttribute('aria-label')===label);must(b,'missing '+label);must(!b.disabled,'disabled '+label);b.click()};
function setSearch(value){const el=document.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}))}
try{
 await wait();must(document.querySelectorAll('.key-row').length===32,'bounded first page');
 prefs['chat.retry.local_balance_notices_v1']=[{p:'demo',k:'2',at:100,status:400}];notify();await wait();
 must(document.querySelectorAll('.key-row')[1].textContent.includes('400'),'HTTP 400 advisory visible on matching key');
 prefs['chat.retry.local_balance_notices_v1']=[];
 prefs['chat.retry.local_health_v2']=[{p:'demo',k:'1',status:400,reason:'balance',at:123,action:'paused',source:'request'}];notify();await wait();await wait();
 must(reloads===1&&keys.demo[0].isEnabled===false&&document.body.innerText.includes('199 / 200'),'background auto-pause refreshes enabled total exactly once');
 must(document.querySelector('.key-row input[type=checkbox]')?.checked===false,'native switch follows background pause');
 click('定位上次起点 #150');await wait();must(document.querySelectorAll('.key-row').length===1,'locate one key');must(document.body.textContent.includes('Synthetic 150'),'bookmark exact key');
 must(document.querySelector('[aria-label="一键启用当前服务商全部可用密钥"]'),'full enable action visible');
 must(document.querySelector('[aria-label="一键关闭当前服务商所有已启用密钥"]'),'full disable action visible');
 click('一键导入');await wait();
 must(document.querySelector('[aria-label="选择 UTF-8 TXT 密钥文件"]'),'file picker action visible');
 must(document.querySelector('[aria-label="粘贴或拖放 API 密钥"]'),'paste/drop zone visible');
 click('取消');await wait();
 click('清除筛选');await wait();click('更多管理');await wait();click('多选管理');await wait();click('选本页');await wait();must(document.body.textContent.includes('删除所选 32'),'page selection');
 current='other';notify();await wait();must(document.body.textContent.includes('Other Provider'),'provider remount');must(!document.body.textContent.includes('删除所选 32'),'no cross-provider selection');
 must(document.querySelector('[data-cherryplus=retry-status]').textContent.includes('CaseSensitiveFault'),'visible retry error');
 must(!document.body.innerText.includes('dummy-key-'),'keys remain masked');must(!errors.length,errors.join(' | '));
 window.cherryResult={ok:true,checks:11,reloads,react:Z.version,rows:document.querySelectorAll('.key-row').length,writes,errors};
}catch(error){window.cherryResult={ok:false,error:error.message,errors,visible:document.body.innerText.slice(0,900)}}`;
files.set('out/renderer/assets/probe.mjs',ui.replace('/*NATIVE_ROWS*/',()=>native));
files.set('out/renderer/windows/main/index.html','<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-eval\' \'unsafe-inline\' *; style-src \'self\' \'unsafe-inline\' *"><div id="root"></div><script type="module" src="../../assets/probe.mjs"></script>');
const main=String.raw`const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const base=path.join(process.resourcesPath,'probe-user');fs.mkdirSync(base,{recursive:true});app.setPath('userData',base);app.setPath('sessionData',base);
const output=path.join(process.resourcesPath,'core-test-result.json');let win,done=false;const finish=(data,code)=>{if(done)return;done=true;fs.writeFileSync(output,JSON.stringify(data,null,2));app.exit(code)};
setTimeout(()=>finish({ok:false,error:'test timeout'},2),17000);
app.whenReady().then(async()=>{win=new BrowserWindow({show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});const logs=[];win.webContents.on('console-message',(_event,...values)=>logs.push(values.filter(x=>typeof x==='string').join(' ').slice(0,400)));await win.loadFile(path.join(__dirname,'../renderer/windows/main/index.html'));for(let i=0;i<260;i++){const result=await win.webContents.executeJavaScript('window.cherryResult');if(result){finish({...result,logs},result.ok?0:1);return}await new Promise(r=>setTimeout(r,50))}finish({ok:false,error:'missing result',logs},3)}).catch(e=>finish({ok:false,error:e.message},4));`;
files.set('out/main/main.cjs',main);files.set('package.json',JSON.stringify({name:'cherryplus-independent-core-test',version:'0.0.0',main:'out/main/main.cjs'}));
const tree={files:{}},data=[];let offset=0;
for(const [name,text]of files){const b=Buffer.from(text),levels=name.split('/');let item=tree;for(const level of levels.slice(0,-1))item=(item.files[level]??={files:{}});item.files[levels.at(-1)]={size:b.length,offset:String(offset),integrity:{algorithm:'SHA256',hash:sha(b),blockSize:4194304,blocks:[sha(b)]}};data.push(b);offset+=b.length}
const json=Buffer.from(JSON.stringify(tree)),header=Buffer.alloc(16+Math.ceil(json.length/4)*4);header.writeUInt32LE(4);header.writeUInt32LE(header.length-8,4);header.writeUInt32LE(header.length-12,8);header.writeUInt32LE(json.length,12);json.copy(header,16);
fs.writeFileSync(path.join(resources,'app.asar'),Buffer.concat([header,...data]));const resultPath=path.join(resources,'core-test-result.json');fs.rmSync(resultPath,{force:true});
const run=require('node:child_process').spawnSync(path.join(lab,'Cherry Studio.exe'),[],{cwd:lab,windowsHide:true,encoding:'utf8',timeout:23000});
assert.equal(run.status,0,run.error?.message||'isolated Electron regression failed');
const report=JSON.parse(fs.readFileSync(resultPath));assert(report.ok,JSON.stringify(report));
assert.equal(report.checks,11);assert.equal(report.reloads,1);assert.deepEqual(report.errors,[]);assert.deepEqual(report.writes,[]);
fs.copyFileSync(resultPath,path.join(built,'electron-results.json'));
console.log('PASS eleven isolated Electron/React checks with native rows, external modules, pagination, bookmark, cross-provider selection reset, masking and live error detail');
