'use strict';
// Static, closed CommonJS artifact; no dynamic code loading from the user's profile.
const fs=require('node:fs'),path=require('node:path');
const {createLocalHealth}=require('../modules/health.cjs');
const {cherryKeyToken,cherryDropHistory}=require('../modules/key-batch.cjs');
const {cherryIssueIndex,cherryIssueCheck}=require('../modules/key-issues.cjs');
const {cherrySwitchPlan,cherrySwitchStamp,cherrySwitchView}=require('../modules/key-switch.cjs');
function source(){
  const provider=fs.readFileSync(path.join(__dirname,'provider.cjs'),'utf8');
  const at=provider.indexOf('const installed=new WeakMap()');
  if(at<0||at!==provider.lastIndexOf('const installed=new WeakMap()'))throw Error('Missing provider factory');
  const deps=[createLocalHealth,cherryKeyToken,cherryDropHistory,cherryIssueIndex,cherryIssueCheck,cherrySwitchPlan,cherrySwitchStamp,cherrySwitchView];
  const runtime=require('./runtime.cjs');
  return ["'use strict';\nconst crypto=require('node:crypto');",...deps.map(f=>f.toString()),provider.slice(at),runtime.source(),runtime.createRuntime.toString(),require('./subagents.cjs').createSubagents.toString(),'module.exports.createSubagents=createSubagents;module.exports.createRuntime=createRuntime;\n'].join('\n').replaceAll('\r\n','\n');
}
module.exports={source};
