'use strict';
const file='node_modules/@cherrystudio/agent-runtime-pi-durable/dist/index.mjs';
const main='out/main/main.js';
function apply(ctx){
 if(ctx.sha(ctx.text(file))!=='827d26ca639564ca8401f937683d1131a8e7ff4a6b2ac2a9b12285b9ede5b438'||ctx.sha(ctx.text(main))!=='bc4403e3cc7f9a05ba1d9e771eea0b5f55c0aa77dccda19ce918c16d2251ea40')throw Error('Unreviewed durable child runtime');
 const capability='subagent-recovery';
 ctx.change(main,'子代理调度器入口',{capability},(s,once)=>once(s,'behavior:{host:{forThread:e=>p.forThread(e).behavior.host,',"behavior:{host:{cherryTasks:require(require('node:path').join(process.resourcesPath,'cherryplus','3.6.7','main.cjs')).createSubagents(()=>t.n.get('PreferenceService')),forThread:e=>p.forThread(e).behavior.host,"));
 ctx.change(file,'子代理排队、停止与请求恢复',{capability},(code,once)=>{
  const edit=(from,to)=>{code=once(code,from,to)};
  const spawn='step(context, call.thread, (facts) => decideSpawn(facts, inputs, call.key))';
  const message='step(context, call.thread, (facts) => decideMessage(facts, inputs, call.key, call.signal.aborted))';
  const full='x => inputs.settings.maxBackground > 0 && x.result.kind === "refused" && x.result.text === capText(inputs.settings.maxBackground)';
  const safe=spawn.replace('=> decideSpawn', '=> call.signal.aborted || context.host.cherryTasks?.closed() ? refuse({kind:"refused",text:TURN_STOPPED}) : decideSpawn');
  edit('const executed = await '+spawn+';',`const attempt = () => ${safe};\n\tconst executed = await (context.host.cherryTasks && call.args.background === true ? context.host.cherryTasks.admit(call,attempt,${full},TURN_STOPPED) : attempt());`);
  // Decide inside the original ledger transaction. A probe may steer an active
  // child or report a prior commit, but cannot reserve capacity ahead of the head.
  edit('const executed = await '+message+';',`const tasks = context.host.cherryTasks;
		const attempt = (probe = false) => step(context, call.thread, (facts) => {
			if (call.signal.aborted || tasks?.closed()) return refuse({kind:"refused",text:TURN_STOPPED});
			const next = decideMessage(facts, inputs, call.key, call.signal.aborted);
			if (probe && next.result.kind === "continued" && next.ops.some(op => op.type === "append-record" && op.record?.type === "subagent-run")) return refuse({kind:"cherry-wait"});
			return next;
		});
		const isFull = ${full};
		const executed = await (tasks ? tasks.admit(call,attempt,x => x.result.kind === "cherry-wait" || isFull(x),TURN_STOPPED,true) : attempt());`);
  edit('if (touchedChildren || touchedGoal) await emitViews(context, thread, touchedChildren, touchedGoal);','if (touchedChildren || touchedGoal) context.host.cherryTasks?.wake(thread);\n\tif (touchedChildren || touchedGoal) await emitViews(context, thread, touchedChildren, touchedGoal);');
  edit('count.count = run ? requests + 1 : 0;\n\t\t\treturn allowance;', 'count.count = run ? requests + 1 : 0;\n\t\t\treturn {...allowance,child:!!record?.owner};');
  edit('const input = models.streamSimple(model, messages, options);',`if (allowance.child && behavior.cherryTasks?.enabled()) { await behavior.cherryTasks.forward(() => models.streamSimple(model, messages, options),output,options.signal,()=>behavior.consumeRequest(thread),model.provider); return; }\n\t\t\t\tconst input = models.streamSimple(model, messages, options);`);
  edit('const { entries, ...handlers } = createBehavior(config.host);','const { entries, ...handlers } = createBehavior(config.host);\n\t\tconst cherryTasks=config.host.cherryTasks;');
  edit('...createPiDurableBehavior({\n\t\t\t\tfolds,','cherryTasks, ...createPiDurableBehavior({\n\t\t\t\tcherryTasks, folds,');
  edit('unsubscribeClose = harness.subscribeClose(() => {','unsubscribeClose = harness.subscribeClose(() => {\n\t\t\t\toptions.cherryTasks?.close();');
  edit('async close() {\n\t\t\tunsubscribe?.();','async close() {\n\t\t\toptions.cherryTasks?.close();\n\t\t\tunsubscribe?.();');
  return code;
 });
}
module.exports={apply,file};
