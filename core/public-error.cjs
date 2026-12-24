'use strict';
// Error strings may originate outside the app. Do not expose credentials or
// routing diagnostics even when an older event includes those fields in text.
function retryPublicText(value){
  if(typeof value!=='string')return '';
  const internal=/#\s*\d+|\b(?:key[_ -]?no|next[_ -]?no|pool[_ -]?size|total\s*[:=：]\s*\d+|pool(?:\s+size)?|key\s*(?:number|index)|credential\s*(?:number|index)|(?:from|next|current)[_-]?key|switch(?:ing)?\s*(?:path|route))\b|(?:密钥|凭证|Key)\s*(?:编号|序号|池|#)|(?:切换|轮询|恢复)路径|启用池|池大小|[\d#]\s*(?:→|->|=>)\s*#?\d/i;
  return value.slice(0,6400)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ')
    .split(/\r?\n|[|;；]|\s+[·•]\s+/).filter(part=>!internal.test(part)).join('\n')
    .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi,'[redacted]')
    .replace(/(["']?(?:api[ _-]?key|authorization|(?:access[_-]?|refresh[_-]?|id[_-]?)?token|secret|password|cookie|session[_-]?id|x-api-key|credential|密钥|令牌|凭证)["']?\s*[:=：]\s*)(?:"[^"]*"|'[^']*'|[^\s,"';}]+)/gi,'$1[redacted]')
    .replace(/\b(?:sk-|pk-|rk-|gh[pousr]_|github_pat_)[A-Za-z0-9_-]{4,}/gi,'[redacted]')
    .replace(/\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,'[redacted]')
    .replace(/\b(?=[A-Za-z0-9_+/-]{28,}={0,3}\b)(?=[A-Za-z0-9_+/-]*\d)[A-Za-z0-9_+/-]{28,}={0,3}/g,'[redacted]')
    .replace(/https?:\/\/[^\s)\]}>"']+/gi,'[redacted URL]')
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g,'[redacted email]')
    .replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim().slice(0,1600);
}
module.exports={retryPublicText};
