'use strict';
// Only body-level rate-limit hints are sampled. HTTP response deadlines retain
// their full value. No request data, credentials or response text is retained.
function createAdaptiveCooldown(){
  const providers=new Map(),cached=new WeakMap();
  const object=value=>value!==null&&(typeof value==='object'||typeof value==='function');
  function remember(provider,error,decision){
    if(object(error)){
      let rows=cached.get(error);if(!rows){rows=new Map();cached.set(error,rows)}
      rows.set(provider,decision);
    }
    return decision;
  }
  function observe(provider,receipt,error,facts,cfg,now,timing){

    const header=Number(timing.headerFloor)||0,body=Number(timing.bodyFloor??timing.floor)||0;
    if(header>0)return remember(provider,error,{...timing,floor:header,source:'response-header'});
    const rate=facts.status===429||facts.nestedRate===true;
    const eligible=cfg.localLoop===true&&rate&&body>0&&!facts.noRetry&&!facts.denied&&!facts.untrustedCause&&!facts.relay&&!facts.quoted&&!facts.hardQuota&&!facts.sharedBilling&&!timing.shared;
    if(!eligible)return remember(provider,error,{...timing,source:body>0?'provider-advisory':'local-backoff'});
    let row=providers.get(provider);
    if(!row||now-row.at>900000)row={checks:0,at:now,body:0,until:0,confirmed:false,backoff:0};
    const elapsed=Math.max(0,now-row.at),until=now+body;
    const plausible=body<=300000&&row.body<=300000;
    const tolerance=Math.max(1500,Math.min(5000,body*0.05));
    const countdown=plausible&&row.body>0&&body<row.body&&elapsed>=1000&&Math.abs(until-row.until)<=tolerance;
    row.confirmed=countdown||(row.confirmed&&Math.abs(until-row.until)<=tolerance&&plausible);
    let floor,source;
    if(row.confirmed){floor=body;source='advisory-countdown'}
    else if(row.checks<2){floor=++row.checks===1?2500:5000;source='advisory-probe'}
    else{floor=Math.min(60000,10000*2**Math.min(3,row.backoff++));source='advisory-backoff'}
    row.at=now;row.body=body;row.until=until;
    if(providers.has(provider))providers.delete(provider);
    while(providers.size>=128)providers.delete(providers.keys().next().value);
    providers.set(provider,row);
    return remember(provider,error,{...timing,floor:Math.ceil(Math.min(body,floor)),source});
  }
  return {observe,read:(provider,receipt,error)=>object(error)?cached.get(error)?.get(provider):undefined,size:()=>providers.size};
}
module.exports={createAdaptiveCooldown};
