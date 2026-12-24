'use strict';
// Version-specific bindings only. The independent module owns all key behavior.
const EXPECTED='28ba0f6c6fab20b5443e6103b2f3bdef9a9808bb9b814335aacfbdb8f3d50602';
function apply(ctx){
  const name=ctx.find('out/renderer/assets/ProviderSettings-','function ProviderApiKeyListDrawer(');
  if(ctx.sha(ctx.text(name))!==EXPECTED)throw Error('Unexpected provider renderer host');
  const anchor='function ProviderApiKeyListDrawer({providerId:e,open:t,onClose:n}){';
  const mount=`import {createKeyManager as createCherryPlusKeyManager} from '../../../../cherryplus/3.6.7/renderer.mjs';
import {n as cherryPlusUsePreference} from './usePreference-Be47eRcR.js';
const CherryPlusKeyManager=createCherryPlusKeyManager({React:Z,usePreference:cherryPlusUsePreference,useProviderApiKeys:m,useProviderMutations:h,useMutation:oe,
  Button:I,Input:_e,Switch:kt,Tooltip:J,HelpTooltip:Mt,toast:R,dataApiService:o,useTranslation:P,useCopyToClipboard:qt,
  Drawer:Bt,ScrollArea:nt,keyClasses:W,maskStoredApiKey,DraftRow:ApiKeyDraftRow,DisplayRow:ApiKeyDisplayRow,createId:()=>createEmptyDraft().id,
  icons:{Plus:We,ChevronRight:it,ChevronDown:Jt,Search:St,Copy:Ut,Check:Ht,PenLine:an,Trash2:vt}});
function ProviderApiKeyListDrawer(props){return Z.createElement(CherryPlusKeyManager,props)}
function NativeProviderApiKeyListDrawer({providerId:e,open:t,onClose:n}){`;
  ctx.change(name,'加载独立密钥管理界面',{capability:'key-management-ui'},(code,once)=>once(code,anchor,mount));
}
module.exports={apply};
