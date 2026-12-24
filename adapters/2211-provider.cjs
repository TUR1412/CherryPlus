'use strict';
const SERVICE='239189d86122cc50c362b4613774fca9d7a44cf599ec34cb051c4b9793927163';
const MAIN='bc4403e3cc7f9a05ba1d9e771eea0b5f55c0aa77dccda19ce918c16d2251ea40';
function apply(ctx){
 const name=ctx.find('out/main/ModelService-','registerDataService(`ProviderService`,Z);');
 if(ctx.sha(ctx.text(name))!==SERVICE||ctx.sha(ctx.text('out/main/main.js'))!==MAIN)throw Error('Unexpected key-service host');
 ctx.change(name,'独立密钥服务bootstrap',{capability:'key-service'},(code,once)=>once(code,
  'registerDataService(`ProviderService`,Z);',
  "/*cherryplus-core-v1*//*cherryplus-key-service-v1*/require(require('node:path').join(process.resourcesPath,'cherryplus','3.6.7','main.cjs')).installProvider({service:Z,preferences:()=>i.n.get('PreferenceService'),uuid:()=>a.t(),assertManagedMutation:assertManagedCherryProviderMutationAllowed,rotation:{set:(p,k)=>i.n.get('CacheService').set(rotationCacheKey(p),k)}});registerDataService(`ProviderService`,Z);"));
 ctx.change('out/main/main.js','独立密钥路由bootstrap',{capability:'key-service'},(code,once)=>once(code,
  '},ko=[`assistant`,`agent`',
  '},cherryProviderRoutes=u.n.cherryCore.wrapRoutes(Oo),ko=[`assistant`,`agent`'));
}
module.exports={apply};
