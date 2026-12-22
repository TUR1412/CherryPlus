'use strict';
// The Windows helper ignores T once it has reported root exit. Writing it then
// can reset the control connection before empty arrives. Keep the force timer
// for remaining Job members and require the original cleanup evidence.
function apply(ctx) {
  const host = ctx.find('out/utility-process/terminal-host.js');
  if (ctx.sha(ctx.text(host)) !== '2be91a26f6a0c1b9a1640b58a73e73183e5a28c505fa9c22cc8e346e9b175191')
    throw Error('Unexpected terminal host');
  ctx.change(host, 'Windows 终端清理', (code, once) => {
    code = once(code, 'this.socket?.write(this.forceRequested?`K`:`T`)',
      '!this.empty&&(!this.rootExited||this.forceRequested)&&this.socket?.write(this.forceRequested?`K`:`T`)');
    return once(code, 'this.forceRequested=!0,this.socket?.write(`K`)',
      'this.forceRequested=!0,!this.empty&&this.socket?.write(`K`)');
  });
  ctx.change('out/main/main.js', '终端任务准入和清理确认', (code, once) => {
    const edit = (from, to) => { code = once(code, from, to) };
    // A failed admission resync never sends the start mutation. The stock
    // pre-dispatch path already rolls back the exact reservation and usage.
    edit('f.reservation=void 0,p=!0;let s=await this.command(n,a,{kind:`start`,id:u,context:e.lease.context,retention:i,launch:r})',
      'f.reservation=void 0;let s=await this.command(n,a,{kind:`start`,id:u,context:e.lease.context,retention:i,launch:r},()=>{p=!0})');
    edit('async command(e,t,n){let r=e.revision;t.pending++', 'async command(e,t,n,onDispatch){let r=e.revision;t.pending++');
    edit('command:n},o;try{o=await t.instance.request(`mutate`,a)',
      'command:n},o;if(onDispatch){t.observer.signal.throwIfAborted();onDispatch()}try{o=await t.instance.request(`mutate`,a)');
    // Backport the original Host seal from upstream 9381b66. 2.2.10 publishes
    // conversation changes and has no separate resourceStates emitter.
    edit('this.changes.fire(e.id),t.retirement=this.retire(e,t)}}async recycle(e,t)',
      'this.changes.fire(e.id),t.retirement=this.retire(e,t,true)}}async recycle(e,t)');
    edit('async retire(e,t){t.observer.abort();try{await t.instance.stop()', [
      'async cp362Recover(conversation,host){try{',
      'const states=await host.instance.request("seal",{host:host.identity,admissionRevision:conversation.revision},{signal:AbortSignal.timeout(5500)});',
      'for(const state of states){',
      'if(state.cleanup!=="confirmed"||state.host?.conversationId!==conversation.id||state.host.generation!==host.identity.generation||!host.resources.has(state.id)||!Number.isSafeInteger(state.revision)||state.revision<0)continue;',
      'const item=conversation.executions.get(state.id);',
      'if(item?.state?.cleanup!=="unconfirmed"||item.ref.host.generation!==host.identity.generation)continue;',
      'item.state={...item.state,cleanup:"confirmed",revision:Math.max(item.state.revision,state.revision)+1};this.updateUsage(item)',
      '}this.changes.fire(conversation.id)',
      '}catch{m$.warn("Terminal scope cleanup could not be confirmed before retirement")}}',
      'async retire(e,t,recover=false){t.observer.abort();if(recover&&t.resources.size)await this.cp362Recover(e,t);try{await t.instance.stop()'
    ].join(''));
    return code;
  });
}
module.exports = {apply};
