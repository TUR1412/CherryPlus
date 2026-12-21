'use strict';

// This is the local useChatMentionedModels hook, not the model picker UI. Q is
// React and nc is the composer's stable empty array in chat-xzF9VYgq.js.
// A mounted composer is reused. An ID alone cannot reject callbacks from the
// first A after A -> B -> A. Only effects/events mutate the visit token; the
// render reads the immutable state snapshot for that visit, or nothing.
const picker = `function Gs({enabled,topicId,selectedAssistantId,runtimeModel,runtimeModelPending,
  topicLastModel,topicLastModelPending,mentionedModels,setMentionedModels,markHydrated}){
  const visit=Q.useMemo(()=>({active:false,value:nc,multi:false}),[enabled,topicId,selectedAssistantId]);
  const [selection,setSelection]=Q.useState(null),owns=selection?.visit===visit;
  const clear=Q.useEffectEvent(()=>{if(mentionedModels.length)setMentionedModels([])});
  Q.useLayoutEffect(()=>{
    visit.active=true;
    if(enabled&&!visit.explicit)clear();
    return ()=>{visit.active=false};
  },[enabled,visit]);
  const publish=Q.useCallback((value,mentions,multi,explicit=true)=>{
    if(!enabled||!visit.active)return;
    if(explicit){visit.explicit=true;markHydrated(true)}
    visit.value=value;visit.multi=multi;
    if(mentions!==undefined)setMentionedModels(mentions);
    setSelection({visit,value,multi});
  },[enabled,visit,markHydrated,setMentionedModels]);
  Q.useEffect(()=>{
    if(!enabled||!visit.active||visit.explicit||visit.history||topicLastModelPending||(!runtimeModel&&runtimeModelPending))return;
    const seed=topicLastModel??runtimeModel;
    if(owns&&!topicLastModel&&visit.seed===seed?.id)return;
    visit.history=!!topicLastModel;visit.seed=seed?.id;
    publish(seed?[seed]:[],undefined,false,false);
  },[enabled,visit,owns,topicLastModelPending,topicLastModel,runtimeModelPending,runtimeModel,publish]);
  const reset=Q.useCallback(()=>publish(runtimeModel?[runtimeModel]:[],[],false),[runtimeModel,publish]);
  return {visit,owns,
    mentionedModelSelectorValue:owns?selection.value:nc,
    mentionedModelMultiSelectMode:owns&&selection.multi,
    handleMentionedModelsSelect:Q.useCallback(models=>publish(models,models,visit.multi),[publish,visit]),
    handleMentionedModelMultiSelectModeChange:Q.useCallback(on=>{
      const value=on?visit.value:visit.value.slice(0,1);
      publish(value,on?undefined:value,on);
    },[publish,visit]),
    handleMentionedModelSelectorRestore:reset,
    restoreMentionedModelDraft:Q.useCallback((models,multi)=>{
      if(!visit.explicit)models===null?reset():publish(models,models,multi);
    },[visit,reset,publish]),
    restoreMentionedModelSelection:publish
  };
}`;

function apply(ctx){
  const chat=ctx.find('out/renderer/assets/chat-','function Gs({enabled:e,runtimeModel:t,');
  const agent=ctx.find('out/renderer/assets/useAgentConversationBootstrap-','updateAgentDefault:');
  ctx.change(chat,'话题隔离',(s,once)=>{
    const edit=(a,b,count)=>{s=once(s,a,b,count)};
    const start=s.indexOf('function Gs({enabled:e,runtimeModel:t,'),end=s.indexOf('var Ks=50,qs=',start);
    if(start<0||end<=start||end-start>2500)throw Error('Unexpected 2.2.10 chat selector');
    edit(s.slice(start,end),picker);

    // Use the topic's assistant ID even while the assistant query is cold.
    // Preserve the native draft cache and its ID lookup. A late (even invalid)
    // draft must not undo a fresh pick or be overwritten by the previous V.
    edit('{mentionedModelSelectorValue:Y,mentionedModelMultiSelectMode:X,handleMentionedModelsSelect:Yn',
         '{visit:cpVisit,owns:cpOwn,mentionedModelSelectorValue:Y,mentionedModelMultiSelectMode:X,handleMentionedModelsSelect:Yn');
    edit('topicLastModelPending:i||!!r&&Re,selectedAssistantId:Nn,topicId:e,mentionedModels:V,setMentionedModels:be,preserveExplicitSelectionOnRuntimeChange:!G&&!s,onModelSelect:Jn',
         'topicLastModelPending:i||!!r&&Re||Gt&&Yt,selectedAssistantId:s??null,topicId:e,mentionedModels:V,setMentionedModels:be,markHydrated:qt');
    edit('t.length===0?Zn():(p.mentionedModelIds.length','t.length===0?Qn(null,!1):(p.mentionedModelIds.length');
    edit('x&&Kt&&(Wt.current={mentionedModelIds:V.map','cpOwn&&x&&Kt&&(Wt.current={mentionedModelIds:V.map');
    edit('[Kt,X,V,x]);let rr=', '[cpOwn,Kt,X,V,x]);let rr=');
    edit('e=>{gr(),Yn(e)},[gr,Yn]', 'e=>{if(cpVisit.active){gr();Yn(e)}},[cpVisit,gr,Yn]');
    edit('()=>{gr(),Zn()},[gr,Zn]', '()=>{if(cpVisit.active){gr();Zn()}},[cpVisit,gr,Zn]');
    edit('Wr=(G||r||Hr)&&x?Y:V','Wr=x&&!cpOwn?nc:(G||r||Hr)&&x?Y:V');

    // 2.2.10 already dispatches an explicit turn with no assistant default.
    // Don't write that choice into the assistant at selection OR at submit.
    // vr is the stock single-choice adapter (also used by model suggestions).
    edit('Cr=G&&!G.modelId?Y[0]:void 0','Cr=!x&&G&&!G.modelId?Y[0]:void 0');
    edit('onModelSelect:Jn,onMentionedModelsSelect:_r','onModelSelect:vr,onMentionedModelsSelect:_r',3);
    edit('yr,Sr,_r,Jn,Dr,X,Y,V','yr,Sr,_r,vr,Dr,X,Y,V',2);
    edit('supportsImageInput:Fr,mentionedModels:V,','supportsImageInput:Fr,mentionedModels:cpOwn||!x?V:nc,');
    edit('Dr,X,Y,V,Wr,Fr,e]);','Dr,X,Y,V,Wr,Fr,e,x,cpOwn]);');
    edit('mentionedModelSelectorValue:O?.mentionedModelSelectorValue??(T.model?[T.model]:fl)',
         'mentionedModelSelectorValue:O?.mentionedModelSelectorValue??fl');
    return s;
  });
  // Both top-bar and composer callbacks must omit updateAgentDefault. Use the
  // existing per-session path, including its confirmation/session-ID checks.
  ctx.change(agent,'智能体会话隔离',(s,once)=>once(s,'onModelSelect:e=>Ht(e,!0)','onModelSelect:e=>Ht(e)',2));
}
module.exports={apply};
