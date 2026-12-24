'use strict';
// The same evaluator is embedded into the renderer preview and the main process.
function cherryFacts(error) {
  // The error card may only show 500 characters. Inspect bounded provider fields before creating that preview.
  // Do not read the request, prompt, URL, key, or outgoing headers. Keep downstream quotations out of local evidence.
  const fields=[],local=[],codes=[],statuses=[],seen=new Set();
  let sharedBilling=false, keyScope=false, localSource=false;
  // These outcomes cannot be replayed safely, even with a different model or key.
  const committed=/\brequest[_ -](?:outcome[_ -]unknown|already[_ -]completed|in[_ -]progress)\b/i;
  let count=0,budget=65536,relay=false,noRetry=false,quoted=false,explicit=0,wrapperStatus=0,localStatus=0;
  const pi=/cannot be routed through the internal gateway for pi agents/i;
  function add(value,owner,code=false){
    if(typeof value!=='string'||!value||++count>100)return;
    const s=value.slice(0,code?256:16384).toLowerCase();
    if(committed.test(s))noRetry=true;
    const at=s.search(pi);
    if(at>=0)relay=true;
    if(!code&&owner){
      const prefix=/^\s*(?:(?:error|streamerror|ai_apicallerror)\s*:\s*)?(?:api error\s*\(|http\s+|status(?:code)?[ :"=]+|(?=[45]\d\d:))([45]\d\d)\b/i.exec(s);
      if(prefix)wrapperStatus ||= Number(prefix[1]);
    }
    let own=at<0?s:s.slice(0,at).replace(/(?:model\s+[^\n]{0,120}\s+on\s+)?provider\s+[^\n]{0,240}$/i,'');
    if(!code){
      const quotedAt=own.search(/\b(?:downstream|upstream|previous error|last upstream error)\b|(?:上游|下游|上次错误)/i);
      if(quotedAt>=0){quoted=true;own=own.slice(0,quotedAt)}
    }
    if(code&&owner&&/^[a-z0-9_.:-]{1,128}$/i.test(s))codes.push(s);
    if(budget>0||code){
      const limit=code?256:budget;
      fields.push(s.slice(0,limit));
      if(owner&&own)local.push(own.slice(0,limit));
      if(!code)budget-=s.length;
    }
  }
  function walk(x,depth,owner=true){
    if(!x||depth>6||count>100||seen.size>=48)return;
    if(typeof x==='string'){
      if(x.length<=32768&&/^[\s]*[{\[]/.test(x)){try{walk(JSON.parse(x),depth+1,owner);return}catch{}}
      add(x,owner);return;
    }
    if(typeof x!=='object'||seen.has(x))return;
    seen.add(x);
    if(Array.isArray(x)){for(const e of x.slice(0,6))walk(e,depth+1,owner);return}
    for(const k of ['statusCode','status','httpStatus','code'])if(/^[45]\d\d$/.test(String(x[k]))){
      const http=Number(x[k]);statuses.push(http);if(owner)localStatus ||= http;if(depth===0)explicit ||= http;
    }
    for(const key of ['scope','billing_scope','quota_scope','limit_scope','billingScope','quotaScope']){
      if(x[key]!=null){if(/^(?:api[_ -]?key|key|token|credential)$/i.test(String(x[key]).trim()))keyScope=true;else sharedBilling=true}
    }
    if(x.shouldRetry===false||x.should_retry===false||x.retry_allowed===false||x.retryable===false||x.no_retry===true||x.noRetry===true)noRetry=true;
    if(x.errorSource==='local')localSource=true;
    const headers=depth===0?x.responseHeaders:undefined;
    if(headers&&typeof headers==='object'){
      for(const k of ['x-billing-scope','x-quota-scope','x-ratelimit-scope','ratelimit-scope']){
        const scope=typeof headers.get==='function'?headers.get(k):headers[Object.keys(headers).find(n=>n.toLowerCase()===k)];
        if(scope!=null){if(/^(?:api[-_ ]?key|key|credential)$/i.test(String(scope).trim()))keyScope=true;else sharedBilling=true}
      }
      const outcome=typeof headers.get==='function'?headers.get('cherry-error-code'):headers[Object.keys(headers).find(k=>k.toLowerCase()==='cherry-error-code')];
      if(typeof outcome==='string'&&committed.test(outcome))noRetry=true;
      const flag=typeof headers.get==='function'?headers.get('x-should-retry'):headers['x-should-retry']??headers['X-Should-Retry']??headers[Object.keys(headers).find(k=>k.toLowerCase()==='x-should-retry')];
      if(String(flag).trim().toLowerCase()==='false')noRetry=true;
    }
    for(const k of ['code','type','status','error_code','errorCode','providerErrorCategory'])add(x[k],owner,true);
    for(const k of ['name','message','errorMessage','detail','reason','finish_reason','finishReason','blockReason','error_msg','msg']){
      let v=x[k];if(typeof v!=='string')continue;
      // The localized heading can speculate about access. Only peel it for a complete, identifiable Cherry error envelope.
      const wrapped=/^模型不存在[，,]\s*或你无权访问该模型\s*\(cherry-gateway\/[\w.-]+\s+(API error \(503\):\s*\{[\s\S]+\})\)\s*$/i.exec(v);
      if(wrapped&&v.length<=32768){try{const original=JSON.parse(wrapped[1].slice(wrapped[1].indexOf('{')));if(original?.error?.code==='model_not_found'&&typeof original.error.message==='string'&&/request body buffering capacity is exhausted/i.test(original.error.message))v=wrapped[1]}catch{}}
      // Peel the localised display heading only for a complete, parseable gateway envelope.
      if(owner&&v.length<=32768){
        const envelope=/^(?:[^\n]{0,256}?\()?cherry-gateway\/[\w.-]+\s+(API error \([45]\d\d\):\s*)(\{[\s\S]+\})\)?\s*$/i.exec(v);
        if(envelope){try{const inner=JSON.parse(envelope[2]);if(inner?.error){add(envelope[1],true);walk(inner,depth+1,true);continue}}catch{}}
      }
      const payload=v.replace(/^\s*(?:(?:api error\s*\([45]\d\d\)|http\s+[45]\d\d|[45]\d\d)\s*:\s*)/i,'');
      if(payload.length<=32768&&/^\s*\{/.test(payload)){
        try{const obj=JSON.parse(payload);if(payload!==v)add(v.slice(0,v.length-payload.length),owner);walk(obj,depth+1,owner);continue}catch{}
      }
      add(v,owner);
    }
    if(x.type==='response.failed'&&x.response?.error)walk(x.response.error,depth+1,owner);
    for(const k of ['error','data','details','innererror','inner_error','detail','promptFeedback','responseBody','lastError','cause']){
      if(k==='detail'&&typeof x.detail==='string')continue;
      if(k==='responseBody'&&typeof x[k]==='string'&&x[k].length>32768)continue;
      walk(x[k],depth+1,owner&&!['cause','innererror','inner_error','lastError'].includes(k));
    }
  }
  walk(error,0);
  const text=fields.join(' '),localText=local.join(' '),structured=codes.join(' ');
  const fallback=/(?:api error\s*\(|(?:http|status|statuscode)[ :"=]+)([45]\d\d)\b/i.exec(text);
  // Some gateways only preserve a rate-limit code or text on stream failure.
  const rateOnly=/\b(?:too[_ -]many[_ -]requests|rate[_ -]?limit[_ -]?(?:error|exceeded|reached)|rate_limited)\b|请求(?:频率过高|过于频繁|过多)|触发限流/.test(text);
  const status=explicit||localStatus||wrapperStatus||statuses[0]||(fallback?Number(fallback[1]):rateOnly?429:0);
  if(/\b(?:do not retry|not retryable|retry (?:is )?(?:disabled|forbidden)|retries (?:are )?(?:disabled|forbidden))\b|(?:请勿|禁止|不可|不允许)重试/i.test(text))noRetry=true;
  const nested401=explicit>=500&&statuses.slice(1).includes(401)&&statuses.every(n=>n===explicit||n===401);
  const nestedRefusal=explicit>=500&&statuses.slice(1).some(n=>[400,402,403,405,407,413,415,422,451].includes(n));
  const untrustedCause=nestedRefusal||!!(explicit&&[400,401,402,403,429].includes(explicit)&&statuses.some(s=>s!==explicit));
  const accountSpent=/\b(?:account|project|workspace|organi[sz]ation|tenant)[_ -]+(?:credit[_ -]+)?(?:balance|credits?)[_ -]+(?:is[_ -]+)?(?:insufficient|too[_ -]+low|zero|depleted|exhausted)\b|\b(?:account|project|workspace|organi[sz]ation|tenant)[_ -]+(?:billing[_ -]+)?quota[_ -]+(?:exceeded|depleted|exhausted)\b|\bquota[_ -]+(?:exceeded|depleted|exhausted)[_ -]+(?:for[_ -]+)?(?:this[_ -]+|the[_ -]+)?(?:account|project|workspace|organi[sz]ation|tenant)\b|(?:账户|账号|组织|项目).{0,12}(?:余额|总额度|总配额).{0,6}(?:耗尽|不足|用尽|为零)/.test(text);
  const windowLimit=status===429&&/(?:per[_ -](?:minute|hour|second|day)|\b(?:tpm|rpm|rpd)\b|每(?:分钟|秒|小时|日))/.test(text)&&!/(?:balance|credit|billing|spend|budget|余额|欠费)/.test(text);
  const hardQuota=accountSpent&&!windowLimit||/(?:quota[_-]exceeded[_-]for[_-]account|(?:account|project)_quota_exceeded)|\b(?:enforced_spend_limit_reached|(?:organization|project|workspace|api_key|account)_(?:usage|spend|budget|billing)_limit_(?:reached|exceeded)|billing_hard_limit_reached|insufficient_balance|insufficient_quota|billing_error|credit_balance_too_low)\b/.test(structured)||/(?:monthly|project|organization|workspace|account)[_ -]+(?:spend(?:ing)?|usage|billing|budget)[_ -]+(?:cap|limit)[_ -]+(?:exceeded|reached)|(?:月度|每月|组织|项目|账户).{0,8}(?:消费|支出|预算).{0,8}(?:已达|超出|用尽)/.test(localText);
  const denied=/\b(?:api|endpoint|service)[_ -]+(?:is[_ -]+)?(?:blocked|disabled|forbidden)\b|\b(?:permission_error|permission_denied|forbidden|access_denied|endpoint_disabled|unsupported_country_region_territory|insufficient_permissions?|invalid_scope|ip_not_allowed|invalid_organization|account_deactivated|organization_deactivated|account_suspended)\b/.test(text)||/(?:permission|access)[_ -]denied|do not have access|\bforbidden\b|(?:account|user|project|organi[sz]ation|workspace|tenant|region|country)[_ -]+(?:(?:is|has been)[_ -]+)?(?:banned|blocked|suspended|deactivated|disabled|unauthorized|forbidden|restricted)|(?:endpoint|api)[ _-]+(?:is[ _-]+)?disabled|authentication required for provider|no authentication method selected|(?:missing|no(?:[_ -]enabled)?)[_ -]api[_ -]key|api[_ -]key[_ -](?:is[_ -])?(?:missing|required|not[_ -]configured)|(?:账户|账号|用户|项目|组织|地区|接口).{0,18}(?:封禁|冻结|停用|禁用|已关闭|欠费)|无权限|没有权限|未配置.{0,8}密钥/.test(localText);
  const transport=/\b(?:model_response_failed|empty_model_stream|incomplete_tool_input|econnrefused|err_connection_refused|upstream[_ -]reset|socket hang up|socket (?:is )?closed|fetch failed|network connection (?:lost|closed)|connection (?:closed|reset by peer|terminated|lost)|unexpected (?:end of file|eof)|(?:sse|event)[_ -]stream (?:closed|interrupted|error)|terminated prematurely|temporary failure in name resolution|und_err_connect_timeout|err_timed_out|err_network_changed|err_quic_protocol_error|enetunreach|ehostunreach|disconnect\/reset before headers)\b|(?:网络|连接|传输).{0,6}(?:重置|中断|断开|超时)/i.test(text)||/upstream[_ -]?http\/?2[_ -]?stream[_ -]?(?:error|failed)|(?:upstream|response) stream (?:failed|interrupted|unexpectedly closed|ended prematurely|ended without a finish)|connection interrupted|while receiving the response|failed to process successful response|invalid json response|response processing terminated|stream prematurely closed|prematurely closed stream|failed to fetch|network ?error|unexpected end of (?:stream|response)|\b(?:err_http2_stream_error|err_http2_protocol_error|err_incomplete_chunked_encoding|und_err_socket|und_err_headers_timeout|und_err_body_timeout|err_connection_reset|err_connection_closed|err_internet_disconnected|econnreset|econnaborted|etimedout|epipe|eai_again)\b|上游.{0,10}(?:流中断|连接重置|连接中断|响应超时)/i.test(text);
  const nestedRate=status>=500&&(statuses.includes(429)||rateOnly||/\b(?:http\s+|api error\s*\()429\b/.test(text));
  // Validation responses can quote the bad field value. The quote is not billing evidence.
  const fieldError=/\b(?:validation_error|schema_validation_error|invalid_format|invalid_field|invalid_parameter|invalid_argument|invalid_request_parameter|unsupported_parameter|invalid_type|invalid_value|type_error|invalid_union)\b/.test(structured)||/\b(?:invalid (?:field|value|parameter|format)|expected (?:an? )?(?:integer|number|string|boolean)|validation failed)\b|(?:字段|参数|输入值).{0,72}(?:无效|不合法|不正确|格式错误|校验失败|类型错误)|(?:格式|类型)(?:不正确|不合法|错误)/i.test(localText);
  return {status,explicit,wrapperStatus,keyScope,nestedRate,sharedBilling,nested401,untrustedCause,transport,text,localText,structured,relay,quoted,denied,noRetry,hardQuota,localSource,fieldError};
}
function cherryRateHardLimit(f){
  return !!(f.hardQuota||f.denied||f.noRetry||f.untrustedCause||f.nested401||/(?:billing[_ -](?:error|hard|limit)|insufficient[_ -]?(?:quota|credit|balance|funds)|quota[_ -]?exhausted|payment[_ -]required|enforced_spend_limit|usage[_ -]limit[_ -](?:reached|exceeded)|spend[_ -](?:cap|limit)|消费上限|月度额度|余额不足|欠费)/i.test(f.structured+' '+f.localText));
}
// A resettable allowance and a rejected billing arrangement are different.
function cherryBillingStop(f){
  return /\b(?:enforced_spend_limit_reached|billing_hard_limit_reached|billing_(?:disabled|inactive|not_active|suspended)|payment_required|invalid_payment_method|subscription_(?:expired|cancelled)|(?:account|project|organization|workspace)_spend_limit_(?:reached|exceeded))\b|\b(?:payment required|billing (?:account )?(?:disabled|not active|suspended)|invalid payment method|subscription (?:expired|cancelled))\b|欠费|订阅已过期|账单已停用/.test(f.text);
}
// Some gateways transiently encode a temporary balance/quota response as
// billing_error / insufficient_quota. Keep explicit provider stops terminal.
function cherrySoftQuota(f){
  if(!f||![402,403,429].includes(f.status)||f.noRetry||f.denied||f.untrustedCause||f.nested401||f.relay||f.quoted||f.sharedBilling||cherryBillingStop(f))return false;
  if(/\b(?:enforced_spend_limit_reached|billing_hard_limit_reached|insufficient_balance|(?:account|project|organization|workspace)_(?:spend|budget|billing)_limit_(?:reached|exceeded)|quota_exceeded_for_(?:account|project|organization|workspace))\b/.test(f.structured+' '+f.text))return false;
  const source=f.structured+' '+f.text;
  return /\bbilling_error\b/.test(source)&&/\binsufficient_quota\b/.test(source);
}
function cherryScopedRate(f){
  return (f.status===429||f.nestedRate)&&(f.sharedBilling||/\b(?:shared|organization|project|global|workspace|tenant)\b|共享|整个项目|全局/.test(f.text));
}
// A shared scope is not itself evidence of a quota failure. Separate ordinary
// rate windows, project billing holds, and key-specific balance failures.
function cherrySharedQuota(f){
  if(!f||f.noRetry||f.denied||f.untrustedCause||f.nested401||f.relay||[401,405,407,413,415,451].includes(f.status))return false;
  if(cherryBillingStop(f))return false;
  if(f.status===429&&/\binsufficient_quota\b/.test(f.text)&&!cherryBalanceFallback(f)&&!f.quoted)return true;
  const financial=f.hardQuota||/\b(?:billing[_ -](?:budget|hard|limit)|enforced[_ -]spend|monthly[_ -]spend|account[_ -]insufficient[_ -]balance|insufficient[_ -](?:account[_ -])?(?:balance|quota|credit)|quota[_ -]exceeded)\b|共享额度不足|消费上限|账户余额不足/.test(f.text);
  if(!financial||cherryBalanceFallback(f))return false;
  if(f.quoted&&!f.sharedBilling&&!/\b(?:account|project|organization|subscription)\b/.test(f.structured))return false;
  return f.sharedBilling||/(?:^|[^a-z])(?:shared|organi[sz]ation|org|project|workspace|tenant|subscription|account|monthly|billing[_ -](?:hard|budget)|enforced[_ -]spend|spend[_ -](?:cap|limit)|budget)(?:[^a-z]|$)|共享|组织|项目|工作区|月度|全局|账户|账号|消费上限/.test(f.text);
}
// Recognise a financial refusal by its meaning, not an HTTP allowlist. Only
// response-owned fields may support an action against a saved credential.
function cherryBalanceFallback(f){
  if(!f||f.localSource||f.fieldError||f.denied||f.noRetry||f.untrustedCause||f.nested401||f.accountState||f.relay||f.quoted||f.sharedBilling||f.nestedRate||cherryBillingStop(f))return false;
  if([401,405,407,413,415,451].includes(f.status))return false;
  const all=f.text, own=f.localText, t=own.replace(/[_-]+/g,' ').replace(/\s+/g,' ');
  if(/\b(?:organi[sz]ation|org|project|workspace|tenant|team|subscription|shared|monthly|daily|global|overall|budget|spend|account (?:wide|level|billing|quota|usage|insufficient)|quota exceeded for|insufficient permissions?|payment required|billing hard limit|invalid api key|unsupported parameter|context length exceeded)\b|组织|项目|工作区|共享|全局|月度|每日|消费上限|账户级|订阅|预算|权限|被封|不允许|上下文过长|参数错误|并发|限流/.test(t))return false;
  if(/\b(?:rate limit|too many requests|per (?:second|minute|hour|day)|rpm|rpd|tpm|tpd|can (?:only )?afford|token limit|not (?:an? )?(?:insufficient|low)|no (?:balance|credit) (?:error|issue))\b|每秒|每分钟|每小时|日限额|并非余额不足|不是余额不足|不存在余额不足|余额充足|余额不足(?:的)?示例|(?:示例|引用|字段值).{0,48}(?:余额不足|额度不足|配额不足)/.test(t))return false;
  if(/\b(?:billing_hard_limit|quota_exceeded_for_account|session_turn_limit_exceeded|invalid_api_key|context_length_exceeded|invalid_request_parameter|unsupported_parameter|account_suspended|error_source_local)\b/.test(all))return false;
  if(/\b(?:insufficient_user_quota|insufficient_(?:api_key_|token_)?(?:balance|funds|credits?)|credit_balance_too_low|(?:api_key_|token_)?(?:balance|credits?)_(?:depleted|exhausted|insufficient))\b/.test(f.structured))return true;
  const money=/\b(?:(?:not enough|insufficient|inadequate) (?:available |remaining |api key |user |prepaid )?(?:balance|funds|credits?)|(?:balance|credits?|funds) (?:(?:is|are|has been|have been) )?(?:too low|insufficient|exhausted|depleted|empty|zero|not enough)|out of credits?)\b|(?:余额|可用资金|点数|剩余金额)(?:已|为|已被|已经)?(?:不足|不够|耗尽|用完|用尽|零(?![点一二三四五六七八九])|0(?:[.．]0+)?(?![\d.．,，][0-9]|\d|[eE][+-]?\d))|(?:无法|不足以)(?:预留|预扣|预付).{0,30}(?:费用|金额|额度|充值)/.test(t);
  const scoped=f.keyScope||/(?:api key|token|密钥|令牌)\s*(?:可用|剩余)?\s*(?:quota|额度|配额)/.test(t);
  const quota=/(?:quota|额度|配额)\s*(?:is |已|为|已被|已经)?(?:insufficient|exhausted|depleted|empty|zero|不足|用尽|用完|耗尽|零(?![点一二三四五六七八九])|0(?:[.．]0+)?(?![\d.．,，][0-9]|\d|[eE][+-]?\d))|insufficient quota/.test(t);
  if(!money&&!(quota&&(scoped||/充值|top up|recharge|prepaid/.test(t))))return false;
  // A request-sizing suggestion alone is not a financial failure. Unscoped
  // billing_error/insufficient_quota may be a shared, recoverable quota hold.
  if(!scoped&&/\bbilling_error\b/.test(f.structured)&&/\binsufficient_quota\b/.test(f.structured)&&!/(?:api key|密钥|令牌|预留|预扣)/.test(t))return false;
  return true;
}
function cherryToolRoute(f){
  return !!f&&[0,400,422,500,502,503].includes(f.status)&&!f.noRetry&&!f.denied&&!f.relay&&!f.untrustedCause&&!f.hardQuota&&
    /requires (?:openai )?responses(?: api)? for tool calls[;,:. ]+this account only supports chat completions/i.test(f.text);
}
// A gateway may label a capacity refusal "invalid_request_error" and "model_not_found".
// Match the explicit transient reason or a known model/channel miss, never a missing HTTP path.
function cherryGatewayEvidence(f){
  const t=f.text;
  if(f.status===404&&/route not found|not found: route|unknown endpoint|cannot (?:post|get) |invalid endpoint/.test(t))return '';
  if(f.relay||f.denied||f.noRetry||f.hardQuota||f.untrustedCause||f.nested401)return '';
  if(/\b(?:invalid (?:url|endpoint)|route not found|unknown endpoint|cannot (?:post|get) |unsupported endpoint|invalid_request_parameter|model_access_denied|access_denied|model_permission_denied|forbidden|insufficient_permissions?|permission_denied|payment_required|request_too_large|context_length_exceeded)\b|路径错误|接口地址错误|没有权限|无权访问|不支持该接口|未获授权|接口已关闭/.test(t))return '';
  if(f.status>=500&&f.status<=599&&/request body buffering capacity (?:is |has been )?exhausted\b|(?:buffer(?:ing)? capacity|queue capacity|server capacity) (?:is )?(?:exhausted|full|temporarily unavailable).{0,72}(?:retry|try again)/.test(t))return 'capacity';
  if(![0,400,404,422].includes(f.status)&&f.status<500)return '';
  if(/\b(?:model[_ -]?(?:not[_ -]?found|unavailable|not[_ -]?available|does not exist)|unknown[_ -]model|no (?:available )?(?:channel|provider|model)|could not find model)\b|\bmodel\b.{0,120}(?:not found|does not exist|unavailable|not available)|模型.{0,60}(?:不存在|未找到|不可用|无法找到|无可用|没有可用)|(?:找不到|未找到|不存在|无可用|没有可用).{0,30}(?:模型|通道|渠道|线路)/.test(t))return 'model';
  return '';
}
// CPU overload in a model error is a busy response. The label is diagnostic,
// not a reason to bypass normal PVP scheduling or credential rotation.
function cherryCpuLoad(f){
  return /\bcpu[_ -]+(?:(?:load|usage)[_ -]+)?(?:is[_ -]+)?(?:overload(?:ed)?|too[_ -]+high|above[_ -]+threshold)\b|CPU.{0,8}(?:过载|负载过高|占用过高)/i.test(f.text);
}
function cherryBusy(f){
  return cherryCpuLoad(f)||f.status===529||/\b(?:overloaded(?:_error)?|server[_ -](?:is[_ -])?(?:busy|overload(?:ed)?)|service[_ -](?:is[_ -])?(?:overloaded|busy|unavailable)|upstream[_ -](?:busy|overload(?:ed)?|unavailable|(?:request[_ -])?timeout|error|connect[_ -]error)|no healthy upstream|bad gateway|temporarily unavailable|at capacity|too many pending requests|(?:request )?queue (?:is )?(?:full|overloaded)|(?:buffering |server )?capacity (?:is )?exhausted|temporarily_unavailable|model_overloaded)\b|(?:上游|服务端|服务器|服务|模型|网关|系统).{0,12}(?:过载|繁忙|拥堵|暂不可用|超时|故障|资源不足)|(?:请求)?队列已满|暂无可用(?:渠道|通道|路由)/i.test(f.text);
}
function cherryFastTransient(f){
  if(f.status===429||f.nestedRate||f.relay||cherryRateHardLimit(f))return false;
  if(/(?:^|[^a-z])(?:quota|billing|payment|budget|spend[_ -]cap|daily[_ -]limit|monthly[_ -]limit)(?:$|[^a-z])|预算|欠费|月度上限|消费上限/.test(f.text))return false;
  if(/(?:invalid (?:url|endpoint)|unknown endpoint|route not found|invalid[_ -]parameter|未配置|接口地址错误)/.test(f.localText))return false;
  if(f.status>=500&&f.status<600||[408,425].includes(f.status))return true;
  if(f.status===409)return /(?:temporar|busy|in[_ -]progress|concurren|lock[_ -]timeout|try again|稍后重试|繁忙)/i.test(f.text);
  // A model lookup miss can be a typo; accelerate only explicit routing/capacity evidence.
  const route=/\bno (?:available )?(?:healthy )?(?:channels?|providers?|routes?)\b|(?:无可用|没有可用|暂无可用|没有可用的)(?:渠道|通道|线路|路由)/i.test(f.text);
  if(f.status)return [400,404,422].includes(f.status)&&(route||cherryBusy(f))&&cherryGatewayEvidence(f)==='model';
  return f.transport||route||cherryBusy(f)||/\b(?:timeouterror|stream (?:error|closed|interrupted)|provider returned an empty error event)\b|断流|连接中断/i.test(f.text);
}
function cherryFastMode(f,cfg){return f.status===429?cfg.local429Mode==='race'&&cherryFastEligible(f):cfg.localFast===true&&cherryFastTransient(f)}
function cherryFastEligible(f){
  if(f.status!==429||f.relay||cherryRateHardLimit(f))return false;
  if(/\b(?:daily|monthly|per day|per month|rpd|tpd|quota|budget|financial)\b|每日|每天|每月|日限额|额度不足|用尽|预算/.test(f.text))return false;
  if(f.keyScope&&!f.sharedBilling&&!cherryScopedRate(f))return true;
  return /rate[ _-]?limit|too[ _-]many[ _-]requests|temporar(?:y|ily)|overload|\bbusy\b|\b(?:rpm|tpm)\b|per[ _-](?:minute|second)|concurren(?:t|cy)|capacity|限流|资源(?:繁忙|紧张)|请求(?:过快|过多|频繁)|并发|稍后重试/.test(f.structured+' '+f.localText);
}
// Keep separate scheduling for transient failures and rate limits. A provider
// deadline is applied independently after jitter, never clipped to this cap.
function cherryFastDelay(attempt,backoff,limited){
  if(limited)return cherryRaceDelay(attempt,backoff);
  const n=Math.max(1,Number(attempt)||1);
  const base=n<=3?1000:!backoff||n<=6?2000:4000;
  return Math.min(4000,Math.round(base*(0.8+Math.random()*0.4)));
}
function cherryRaceDelay(attempt,backoff){
  const n=Math.max(1,Number(attempt)||1);
  const base=backoff?Math.min(60000,1000*2**Math.min(n-1,6)):n<=3?1000:2000;
  return Math.min(60000,Math.round(base*(0.8+Math.random()*0.4)));
}
function cherryRetryReason(facts){
  if(cherryToolRoute(facts))return 'tool-route';
  if(cherryBalanceFallback(facts))return 'balance';
  if(cherrySharedQuota(facts))return 'shared-quota';
  if(facts.status===429||facts.nestedRate)return 'limited';
  if(/\bempty_model_stream\b/.test(facts.structured))return 'empty';
  if(cherryCpuLoad(facts))return 'cpu';
  const gateway=cherryGatewayEvidence(facts);
  if(gateway)return gateway;
  if(facts.status===401)return 'auth';
  if(facts.status===408||facts.status===504||/timeout|timed out|inactivity/.test(facts.text))return 'timeout';
  if(facts.transport)return 'stream';
  if(cherryBusy(facts))return 'busy';
  if(facts.status>=500)return 'server';
  if(facts.status===404)return 'model';
  if([400,422].includes(facts.status))return 'request';
  return 'retry';
}
// Allow the native, already-enabled provider pool to try each candidate once. Never infer a bad key from a wrapper.
function cherryPool401(failure){
  const f=failure.facts;
  if(!f||f.accountState||failure.policy||f.noRetry||f.hardQuota||f.denied||f.relay||f.quoted||f.untrustedCause)return false;
  if(!(f.explicit===401||f.nested401))return false;
  return !/(?:insufficient[_ -]?(?:credit|balance|quota|funds)|billing|payment required|quota[_ -]?exhausted|余额|额度|欠费|policy[_ -]violation|region[_ -]restricted|invalid[_ -](?:request|parameter)|oauth|signature[_ -](?:error|invalid)|missing[_ -](?:credential|authentication)|(?:ip|country)[_ -](?:blocked|restricted))/.test(f.text);
}
// For new error cards, preserve source-owned evidence before the display message is shortened.
function cherryPiCategory(value,classify){
  if(!value||typeof value!=='object'||value.errorSource==='local')return;
  const f=cherryFacts(value);
  if(!f.relay||(f.explicit||f.wrapperStatus)!==400)return;
  if(/\b(?:content[_ -]?(?:policy|filter|safety)|safety|recitation|prohibited_content|misalignment_policy_violation)\b/.test(f.text))return 'content';
  const assigned=classify({text:f.structured});
  if(['auth','rate_limit','content','quota','permission'].includes(assigned))return assigned;
  const own=classify({text:f.localText,status:400});
  return ['auth','rate_limit','content','quota','permission','region'].includes(own)?own:'bad_request';
}
function cherryTextRule(rows,p,status,text){
  let retry=false;
  for(const row of (Array.isArray(rows)?rows.slice(0,60):[])){
    if(!row||row.enabled===false||(row.p&&row.p!=='*'&&row.p!==p)||typeof row.q!=='string')continue;
    const q=row.q.trim().toLowerCase();
    if(q.length<2||q.length>96||!text.includes(q))continue;
    const match=String(row.s||'*').toLowerCase();
    if(match!=='*'&&match!==String(status)&&!(match==='5xx'&&status>=500&&status<600))continue;
    if(row.a==='stop')return 'stop';
    if(row.a==='retry')retry=true;
  }
  return retry?'retry':'';
}
function cherryDecision(err,body,codes,rows,p){
  const facts=body.facts??cherryFacts(err);
  const {status,transport,text}=facts;
  const forced=cherryTextRule(rows,p,status,text);
  if(text.includes('[cherry:stop]')||/cherrynonretryablestreamerror|toolcontinuationrouteerror/.test(text))return 'stop';
  if(body.policy||/content[_ -]?(?:policy|filter|safety)|security[_ -]?policy|safety[_ -]?(?:violation|block)|policy[_ -]?(?:violation|block)|上游.{0,10}拦截|安全.{0,8}(?:拦截|审核|策略)|敏感内容/.test(text))return 'policy';
  if(['AbortError','CanceledError','CancelledError'].includes(err?.name)||['ABORT_ERR','ERR_CANCELED'].includes(err?.code))return 'abort';
  if(forced==='stop'||facts.noRetry||/retry[_ -]?(?:forbidden|disabled)|no[_ -]retry(?:[_ -]allowed)?\b/i.test(facts.structured)||/\b(?:do not retry|not retryable|retry (?:is )?(?:disabled|forbidden))\b|(?:禁止|请勿|不可)重试/.test(facts.localText))return 'stop';
  const serverAbort=status>=500&&status<600&&err?.errorSource!=='local'&&!/\b(?:cancelled|canceled|aborted) by (?:user|client)|user (?:abort|cancel)|用户(?:停止|取消)/i.test(text)&&(/(?:upstream|gateway|server|上游).{0,72}(?:abort|cancel|终止|取消)/.test(text)||['AbortError','CanceledError','CancelledError'].includes(err?.cause?.name));
  if(/用户(?:取消|停止)|\b(?:aborted|cancell?ed) by (?:user|client)/i.test(text)||(!serverAbort&&/\b(?:aborterror|cance[l]{1,2}ederror|abort_err|err_canceled)\b|request (?:was |has been )?(?:aborted|cancell?ed)/i.test(text)))return 'abort';
  if(facts.accountState||facts.denied||facts.nested401||facts.untrustedCause)return 'terminal';
  if(/received a chat completions (?:stream|response) while using the openai responses api|received (?:an? )?(?:openai )?responses (?:api )?(?:stream|response) while using (?:the )?(?:openai )?chat completions api/i.test(text))return 'path';
  if(status>=500&&/\b(?:api error\s*\(|http\s+)(?:400|401|402|403|405|413|415|422|451)\b/i.test(text))return 'terminal';
  if(cherryVerdictText(body,status))return 'terminal';
  const gateway=cherryGatewayEvidence(facts);
  if(facts.relay||/\b(?:invalid_argument|failed_precondition|permission_error|authentication_error|unauthenticated|request_too_large|invalid_parameter|context_length_exceeded|endpoint_disabled|misalignment_policy_violation|certificate_verify_failed|err_cert_authority_invalid|cert_has_expired|err_too_many_redirects)\b/.test(facts.structured)||/certificate verify failed|certificate has expired|self[- ]signed certificate|too many redirects/.test(text))return 'terminal';
  if(cherryBillingStop(facts))return 'terminal';
  if(cherrySoftQuota(facts))return 'transient';
  if(cherryToolRoute(facts))return 'tool-route';
  if(cherrySharedQuota(facts))return 'shared-quota';
  if(facts.hardQuota||cherryBalanceFallback(facts)||(status===429&&cherryRateHardLimit(facts)))return 'terminal';
  if(status===429&&/(?:per (?:minute|hour|day)|每(?:分钟|小时|日)|日限额|rate[_ -]limit[_ -]exceeded|try again in|reset at)/.test(text)&&!/(?:billing|balance|余额|欠费|account[_ -]?(?:deactivated|banned|suspended))/.test(text))return 'transient';
  if(body.permanent||[401,402,403,405,407,413,415,451].includes(status)||/invalid[_ -]api[_ -]key|insufficient[_ -](?:quota|balance)|billing_hard_limit|account[_ -]?(?:deactivated|banned|suspended)|额度不足|余额不足|无权限|账号封禁|context[_ -]length[_ -]exceeded|invalid[_ -]request[_ -]parameter/.test(text))return 'terminal';
  if(/\b(?:invalid (?:url|endpoint|api base)|route not found|unknown endpoint|unsupported endpoint|invalid base url)\b|cannot (?:post|get) \/|路径错误|接口地址错误/.test(text))return 'path';
  if(/(?:invalid (?:url|endpoint|api base)|unsupported protocol|missing api key|api key is missing|no api key|no enabled api key|api key is required|api key must be|invalid model configuration|context window exceeded|context length exceeded|model is not configured|invalid prompt|invalid argument|token limit exceeded|not authenticated|forbidden|unauthenticated|insufficient permissions?|api key not configured|未设置.{0,8}(?:密钥|api[_ -]?key)|未配置.{0,8}(?:密钥|api[_ -]?key)|请先配置|上下文过长)/.test(text))return 'terminal';
  if(/(?:model_access_denied|model_permission_denied|invalid_request_parameter|insufficient_permissions?|invalid[_ -]parameter|unsupported[_ -]parameter|无权访问|接口已关闭)/.test(facts.localText))return 'terminal';
  if(/\b(?:not implemented|unsupported http version|http version not supported|invalid api version|unknown api endpoint|invalid endpoint path)\b/.test(facts.localText))return 'path';
  if(facts.nestedRate)return 'transient';
  if([400,422].includes(status)&&!body.permanent&&!facts.quoted&&/\b(?:overloaded_error|server_busy|temporarily_unavailable)\b/.test(facts.structured)&&cherryBusy(facts))return 'transient';
  if(gateway==='capacity')return 'capacity';
  if(gateway==='model'&&(status!==404||codes.includes('404')))return 'model';
  // A concrete overload is stronger than a gateway's generic 5xx label.
  // Keep request validation, route errors, scope and explicit refusals above it.
  if(status>=500&&status<600&&cherryBusy(facts)&&!/\b(?:invalid[_ -]request[_ -](?:parameter|body)|invalid[_ -](?:argument|parameter)|unsupported[_ -](?:parameter|model)|malformed[_ -]request|bad[_ -]request)\b/.test(text))return 'transient';
  if(/\binvalid_request_error\b/.test(facts.structured))return 'terminal';
  if(forced==='retry')return 'custom';
  if([400,422].includes(status))return 'terminal';
  if(transport)return 'transport';
  if(status===404)return 'other';
  if(err?.name==='TimeoutError')return 'transport';
  // Unclassified upstream model errors default to retry; known safety, auth and quota failures returned above.
  return 'transient';
}
function cherryShouldRetry(result){return ['transport','transient','model','custom','capacity','shared-quota'].includes(result)}
function cherryRulePreview(rows,p,status,text,codes,balanceProviders){
  const sample={statusCode:status,message:String(text||''),isRetryable:[408,409,429].includes(status)||status>=500};
  const body=cherryBaseFailure(sample);
  const d=cherryDecision(sample,body,cherryRetryCodes(codes)||[],rows,p);
  const reason=cherryVerdictText(body,status);
  if(body.facts.accountState)return '停止 · 账户不可用，确认密钥归属后标红并按自动停用设置处理';
  if(d==='policy'||d==='abort')return '停止 · 安全拦截或取消';
  if(body.facts.noRetry)return '停止 · 服务商明确要求不重试';
  if(d==='stop')return '停止 · 命中停止规则';
  if(body.facts.relay&&!reason)return '停止 · 网关路由拒绝，不认定本地密钥失效';
  if(d==='tool-route')return '当前账户不支持 Responses 工具调用 · 保留协议，按顺序尝试兼容的已启用 Key，不停用密钥';
  if((cherryBalanceFallback(body.facts)||reason==='balance')&&p&&Array.isArray(balanceProviders)&&balanceProviders.includes(p))return '余额待核实 · 本服务商仅提醒，不标红、不自动停用；请求仍遵守服务商限制';
  if(cherryBalanceFallback(body.facts))return '余额/配额不足 · 标记此 Key，依次尝试同服务商其他启用 Key；自动停用开启时才停用';
  if(d==='shared-quota')return '共享额度或范围不明 · 等待至少 30 秒后自动重试，不标记密钥';
  if(cherryScopedRate(body.facts)&&cherryShouldRetry(d))return '共享限流 · 等待后重试当前密钥';
  if(body.facts.hardQuota||status===429&&cherryRateHardLimit(body.facts)&&!body.facts.denied&&!body.facts.relay)return '停止 · 账户/项目消费上限受限';
  if(body.facts.denied)return '停止 · 端点、权限或账户受限，不自动停用密钥';
  if(d==='terminal'&&body.facts.quoted)return '停止 · 上下游错误归属不明，不自动停用密钥';
  if(!reason&&cherryPool401(body))return '认证未通过 · 同服务商可用密钥最多尝试一轮，不标记失效';
  if(reason==='invalid')return '当前密钥无效 · 1 小时内 3 次独立失败才标记，可用时尝试同服务商其他已启用密钥';
  if(reason)return '单把密钥停用或额度耗尽 · 标记该密钥，可用时尝试其他已启用密钥';
  if(d==='terminal'&&/(?:不足|balance|quota|credit|billing)/i.test(text))return '停止 · 余额或额度受限，不自动停用密钥';
  if(cherryShouldRetry(d))return (status===429?'等待后轮询':'等待后重试')+' · '+({capacity:'请求缓冲区已满',transport:'传输中断',model:'模型或渠道不可用',custom:'命中自定义规则',transient:'默认重试规则'})[d];
  return '不持续重试 · '+(d==='terminal'?'权限、额度或请求受限':d==='path'?'接口路径错误或协议不匹配':'没有匹配的重试规则');
}
module.exports={...require('./auth-evidence.cjs'),cherryBillingStop,cherrySoftQuota,cherryScopedRate,cherryToolRoute,cherryFacts,cherryPiCategory,cherryRateHardLimit,cherryBalanceFallback,cherrySharedQuota,cherryGatewayEvidence,cherryCpuLoad,cherryBusy,cherryFastTransient,cherryFastMode,cherryFastEligible,cherryFastDelay,cherryRaceDelay,cherryRetryReason,cherryPool401,cherryTextRule,cherryDecision,cherryShouldRetry,cherryRulePreview};
