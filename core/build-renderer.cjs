'use strict';
const fs=require('node:fs'),path=require('node:path');
function source(){
  const controls=Object.values(require('../modules/key-controls.cjs'));
  const {cherryKeyToken,cherryImportPlan,CherryImportKeys}=require('../modules/key-batch.cjs');
  const {useCherryKeyDrawer}=require('../modules/key-drawer-core.cjs');
  const functions=[cherryKeyToken,cherryImportPlan,CherryImportKeys,...controls,useCherryKeyDrawer];
  const names=new Set();for(const f of functions){if(typeof f!=='function'||names.has(f.name))throw Error('Duplicate renderer helper');names.add(f.name)}
  const template=fs.readFileSync(path.join(__dirname,'renderer.template.mjs'),'utf8');
  const code=template.replace('  /* CHERRY_SHARED_KEY_FUNCTIONS */',()=>functions.map(f=>f.toString()).join('\n'));
  if(code===template)throw Error('Missing independent renderer slot');
  return (code+'\n'+require('./public-error.cjs').retryPublicText.toString()+'\n'+fs.readFileSync(path.join(__dirname,'retry-ui.mjs'),'utf8')).replaceAll('\r\n','\n');
}
module.exports={source};
