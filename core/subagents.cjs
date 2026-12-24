'use strict';
// One scheduler per durable backend. A waiting entry owns no child, no ledger
// transaction and no provider request. The native transaction alone grants slots.
function createSubagents(getPreferences, clock={}){
  const queues=new Map(),shutdown=new AbortController();
  const closed=()=>shutdown.signal.aborted;
  const policy=instantiate({getPreferences});
  function enabled(){try{return policy.policy(getPreferences()).localLoop}catch{return false}}
  function start(q){
    if(q.busy||q.timer||closed())return;
    const item=q.items.values().next().value;
    if(!item||item.probing)return;
    q.busy=true;const epoch=q.epoch;
    Promise.resolve().then(()=>closed()||item.signal?.aborted?item.stop:item.tryOnce()).then(value=>{
      if(!item.isFull(value))return item.finish(value);
      if(closed()||item.signal?.aborted)return item.finish(item.stop);
      if(q.epoch!==epoch)return;
      // Commit notifications normally wake the head. The timer only covers
      // release by another handle or a missed lifecycle notification.
      q.timer=setTimeout(()=>{q.timer=null;start(q)},Math.min(12000,1500*2**Math.min(3,item.misses++)));
    }).catch(error=>item.finish(null,error)).finally(()=>{q.busy=false;start(q)});
  }
  function wake(thread){const q=queues.get(thread);if(q){q.epoch++;clearTimeout(q.timer);q.timer=null;start(q)}}
  function admit(call,tryOnce,isFull,stopped,canSteer=false){
    const {thread,key,signal}=call,stop={result:{kind:'refused',text:stopped}};
    if(closed()||signal?.aborted)return Promise.resolve(stop);
    let q=queues.get(thread);
    if(!q){q={items:new Map(),epoch:0,busy:false,timer:null};queues.set(thread,q)}
    if(q.items.has(key))return q.items.get(key).promise;
    let resolve,reject;
    const promise=new Promise((yes,no)=>{resolve=yes;reject=no});
    // Reserve FIFO order before the first asynchronous step. Only non-capacity
    // decisions (e.g. steering a live child) may commit during a queue probe.
    const item={signal,promise,tryOnce,isFull,stop,finish,misses:0,probing:canSteer&&q.items.size>0};
    const cancel=()=>{if(item.probing||q.items.keys().next().value===key&&q.busy)return;finish(stop)};
    function finish(result,error){
      if(q.items.get(key)!==item)return;
      const head=q.items.keys().next().value===key;
      q.items.delete(key);signal?.removeEventListener('abort',cancel);
      if(head){clearTimeout(q.timer);q.timer=null}
      if(!q.items.size)queues.delete(thread);
      if(error)reject(error);else resolve(result);
      if(head)start(q);
    }
    q.items.set(key,item);
    signal?.addEventListener('abort',cancel,{once:true});
    if(item.probing){
      Promise.resolve().then(()=>closed()||signal?.aborted?stop:tryOnce(true)).then(value=>{
        if(!isFull(value))return finish(value);
        if(closed()||signal?.aborted)return finish(stop);
        item.probing=false;start(q);
      }).catch(error=>finish(null,error));
    }else start(q);
    return promise;
  }
  function close(){
    if(closed())return;shutdown.abort();
    for(const q of queues.values()){
      clearTimeout(q.timer);
      for(const item of [...q.items.values()])item.finish(item.stop);
    }
  }
  async function sleep(ms,signal){
    if(clock.sleep)return clock.sleep(ms,signal);
    while(ms>0){
      signal?.throwIfAborted();shutdown.signal.throwIfAborted();
      const part=Math.min(ms,2147483647);
      await new Promise((resolve,reject)=>{
        function done(){clearTimeout(timer);signal?.removeEventListener('abort',done);shutdown.signal.removeEventListener('abort',done);
          if(signal?.aborted||closed())reject(signal?.reason??shutdown.signal.reason);else resolve()}
        const timer=setTimeout(done,part);signal?.addEventListener('abort',done,{once:true});shutdown.signal.addEventListener('abort',done,{once:true});
      });ms-=part;
    }
  }
  // Only a pre-output failure can be replayed here. Never resubmit a task,
  // call a tool again, or discard an already visible piece of an answer.
  async function forward(open,output,signal,charge,provider){
    let attempt=0;
    for(;;){
      signal?.throwIfAborted();shutdown.signal.throwIfAborted();
      let startEvent,failure,final,committed=false,thrown=false;
      const flush=()=>{if(startEvent){output.push(startEvent);startEvent=undefined}};
      try{
        const input=open();
        for await(const event of input){
          if(!committed&&event.type==='start'&&!startEvent){startEvent=event;continue}
          if(!committed&&event.type==='error'){failure=event;continue}
          committed=true;flush();if(failure){output.push(failure);failure=undefined}output.push(event);
        }
        final=await input.result();
        if(!committed&&!failure&&final?.stopReason==='error')failure={type:'error',reason:'error',error:final};
      }catch(error){if(committed)throw error;thrown=true;failure={type:'error',reason:'error',error}}
      const error=failure?.error;
      const retry=!committed&&failure&&failure.reason!=='aborted'&&final?.stopReason!=='aborted'&&!error?.content?.length&&!final?.content?.length&&enabled()&&!signal?.aborted&&!closed();
      const delay=retry?policy.childDelay(error,++attempt,provider):null;
      if(delay==null){if(thrown)throw error;flush();if(failure)output.push(failure);output.end(final);return}
      await sleep(delay,signal);signal?.throwIfAborted();shutdown.signal.throwIfAborted();
      if(!enabled()){if(thrown)throw error;flush();output.push(failure);output.end(final);return}
      const allowance=await charge();
      signal?.throwIfAborted();shutdown.signal.throwIfAborted();
      if(!allowance.ok||!allowance.child)throw Error('quota exceeded: '+(allowance.text??'child run unavailable'));
      // The switch can change while native metering is awaiting its transaction.
      // Never undo the meter or dispatch after opt-out.
      if(!enabled()){if(thrown)throw error;flush();output.push(failure);output.end(final);return}
    }
  }
  return {admit,wake,forward,close,closed,enabled,pending(){let n=0;for(const q of queues.values())n+=q.items.size;return n}};
}
module.exports={createSubagents};
