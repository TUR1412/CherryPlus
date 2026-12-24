'use strict';
const assert=require('node:assert/strict');
const build=require('./build-rules.cjs');
function has(ctx,name){return ctx.capabilities[name]?.enabled===true}
function assets(ctx){return [...ctx.parts.keys()].sort()}
const full=build.compose();assert(['preferences','retry-engine','retry-status-ui','key-service','key-management-ui','subagent-recovery'].every(n=>has(full,n)));
for(const id of ['retry-status-ui','key-management-ui']){
 const partial=build.compose({forceDisable:[id]});
 assert(!has(partial,id));assert(has(partial,'retry-engine')&&has(partial,'key-service'));
 assert.deepEqual(assets(partial).filter(n=>full.capabilities[id].assets.includes(n)),[],'failed capability leaves no partial host edits');
 console.log('PASS independent degradation:',id,'other core remains enabled');
}
{
 const partial=build.compose({forceDisable:['key-service']});assert(!has(partial,'key-service')&&!has(partial,'key-management-ui'));
 assert(has(partial,'retry-engine')&&has(partial,'retry-status-ui'));
 assert(!assets(partial).includes('out/main/ModelService-B1sGmU9e.js'));
 assert(assets(partial).includes('out/renderer/assets/MessageContent-CihkynsO.js'));
 console.log('PASS key-service degradation preserves retry and removes enhanced key route/drawer');
}
{
 const partial=build.compose({forceDisable:['retry-engine']});assert(!has(partial,'retry-engine')&&!has(partial,'retry-status-ui'));
 assert(has(partial,'key-service')&&has(partial,'key-management-ui'));
 const stream=partial.parts.get('out/main/streamManager-Q-Sk1XXn.js');
 assert.deepEqual(stream.capabilities,['preferences'],'failed retry leaves only the harmless preference defaults bootstrap');
 assert(!assets(partial).includes('out/renderer/assets/general-tQvk8TOi.js'));
 assert(assets(partial).includes('out/renderer/assets/ProviderSettings-pojhYSYR.js'));
 console.log('PASS retry degradation preserves key management and leaves the stock retry loop');
}
{
 const sub=require('./adapters/2211-subagents.cjs'),apply=sub.apply;
 let partial;
 try{
  sub.apply=ctx=>{apply(ctx);throw Error('synthetic failure after both edits')};
  partial=build.compose();
 }finally{sub.apply=apply}
 assert(!has(partial,'subagent-recovery')&&has(partial,'retry-engine')&&has(partial,'key-service'));
 assert(!partial.parts.has(sub.file));assert(!partial.get('out/main/main.js').includes('cherryTasks:require('));
 assert.deepEqual(partial.parts.get('out/main/main.js').capabilities,['key-service','retry-engine']);
 console.log('PASS post-edit subagent mismatch rolls back both assets without affecting shared file');
}
{
 const missing=build.compose({forceDisable:['preferences']});assert(!missing.canApply);assert(Object.values(missing.capabilities).every(item=>item.enabled!==true));
 console.log('PASS missing shared preference support yields no applicable enrichment candidate');
}
