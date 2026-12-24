'use strict';
const assert=require('node:assert/strict');
const {createAdaptiveCooldown}=require('./core/cooldown.cjs');
const {cherryRetryTiming}=require('./modules/timing.cjs');
const policy={localLoop:true};
const facts={status:429,text:'rate limit',localText:'rate limit'};
const time=1700000000000;
const provider='synthetic-provider';
function sample(planner,after,now=time,extra={}){return planner.observe(provider,undefined,{sample:true},{...facts,...extra},policy,now,{floor:after,headerFloor:0,bodyFloor:after,keyOnly:false,shared:false})}
let count=0;
function test(name,run){run();count++;console.log('PASS',name)}
test('first body-only cooldown allows one paced check without accepting a century-long template',()=>{
 const planner=createAdaptiveCooldown();const decision=sample(planner,100*365*86400000);
 assert.equal(decision.floor,2500);assert.equal(decision.source,'advisory-probe');
});
test('repeated fixed countdowns exhaust the two checks and move to bounded exponential waiting',()=>{
 const planner=createAdaptiveCooldown();let now=time;const result=[];
 for(let n=0;n<9;n++){const decision=sample(planner,3153600000000,now);result.push(decision.floor);now+=decision.floor}
 assert.deepEqual(result.slice(0,3),[2500,5000,10000]);assert.equal(result.at(-1),60000);assert(result.every(x=>x<=60000));
});
test('a decreasing plausible countdown retains its original deadline',()=>{
 const planner=createAdaptiveCooldown();assert.equal(sample(planner,60000).floor,2500);
 const decision=sample(planner,57500,time+2500);assert.equal(decision.floor,57500);assert.equal(decision.source,'advisory-countdown');
});
test('protocol Retry-After keeps its full deadline even for a template message',()=>{
 const planner=createAdaptiveCooldown(),error={responseHeaders:{'Retry-After':'125'},data:{error:{retry_after:600}}};
 const timing=cherryRetryTiming(error,facts,time);assert.equal(timing.headerFloor,125000);assert.equal(timing.bodyFloor,600000);
 const decision=planner.observe(provider,undefined,error,facts,policy,time,timing);assert.equal(decision.floor,125000);assert.equal(decision.source,'response-header');
});
test('scope reset headers and Headers objects remain authoritative',()=>{
 const timing=cherryRetryTiming({responseHeaders:new Headers({'x-ratelimit-reset-requests':String((time+80000)/1000),'x-ratelimit-remaining-requests':'0','x-ratelimit-scope':'api-key'})},facts,time);
 assert.equal(timing.headerFloor,80000);assert.equal(timing.bodyFloor,0);assert.equal(timing.keyOnly,true);
});
test('no automatic probing for explicit stops, financial quota, disabled recovery or non-rate errors',()=>{
 for(const extra of [{noRetry:true},{denied:true},{hardQuota:true},{untrustedCause:true},{sharedBilling:true},{status:503}]){
  const planner=createAdaptiveCooldown();assert.equal(sample(planner,600000,time,extra).floor,600000)
 }
 const decision=createAdaptiveCooldown().observe(provider,undefined,{},facts,{localLoop:false},time,{floor:600000,headerFloor:0,bodyFloor:600000});assert.equal(decision.floor,600000);
});
test('provider bursts share an allowance and independent providers retain their own paced checks',()=>{
 const planner=createAdaptiveCooldown();sample(planner,60000);assert.equal(sample(planner,60000,time+2500).floor,5000);
 const other=planner.observe('another-provider',undefined,{},facts,policy,time+7500,{floor:60000,headerFloor:0,bodyFloor:60000});assert.equal(other.floor,2500);
});
test('sampling storage stays bounded and cached decisions contain no request or credential data',()=>{
 const planner=createAdaptiveCooldown();for(let n=0;n<400;n++)planner.observe('provider-'+n,undefined,{},facts,policy,time,{floor:60000,headerFloor:0,bodyFloor:60000});
 assert(planner.size()<=128);
 const error={requestBodyValues:{prompt:'secret'},requestHeaders:{authorization:'synthetic-secret'}};const decision=planner.observe(provider,undefined,error,facts,policy,time,{floor:60000,headerFloor:0,bodyFloor:60000});
 assert.doesNotMatch(JSON.stringify(decision),/secret|authorization|prompt/);assert.strictEqual(planner.read(provider,undefined,error),decision);
});
console.log('PASS',count,'adaptive cooldown cases');
