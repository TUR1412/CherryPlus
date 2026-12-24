'use strict';
// Pinned, unmodified Windows build. Never load a running user's settings or execute the archive.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const STOCK='7d51c4cab158fc070e940daad83ee45700c561b5aa23295cf99b62efc76cc347';
const HOST='9656592236c5c133a5544662c97f206505bef8bd090cf347331db6febf7dd854';
function stockFile(explicit){
  const file=explicit||process.env.CHERRY_STOCK_ASAR;
  const list=file?[file]:[path.join(process.env.LOCALAPPDATA||'.','CherryRetry','originals',STOCK+'.asar'),path.join(process.env.LOCALAPPDATA||'.','Programs','Cherry Studio','resources','app.asar')];
  for(const candidate of list)if(fs.existsSync(candidate)&&sha(fs.readFileSync(candidate))===STOCK)return path.resolve(candidate);
  throw Error('Expected verified official Cherry Studio 2.2.11 Windows x64 app.asar');
}
function open(buffer){
  const bytes=buffer||fs.readFileSync(stockFile());if(sha(bytes)!==STOCK)throw Error('Unexpected stock ASAR');
  const {unpack}=require('./archive.cjs'); const source=unpack(bytes);
  if(source.version!=='2.2.11')throw Error('Wrong app version');
  const names=[...source.files.keys()].filter(n=>n==='node_modules/@cherrystudio/agent-runtime-pi-durable/dist/index.mjs'||n.startsWith('out/')&&(n.endsWith('.js')||n==='out/renderer/assets/useWebSearchFallbackNotice-W6-_gNgg.css'));
  const parts=new Map();
  const ctx={source,names,bytes,parts,sha,
    find(pattern,needle){const h=names.filter(n=>(typeof pattern==='string'?n.startsWith(pattern):pattern.test(n))&&(!needle||source.text(n).includes(needle)));if(h.length!==1)throw Error('Expected exactly one '+pattern+' (found '+h.length+')');return h[0]},
    text(name){return source.text(name)},
    get(name){return parts.get(name)?.code??source.text(name)},
    change(name,title,options,transform){
      if(typeof options==='function'){transform=options;options={}}
      const capability=options?.capability;
      if(capability&&typeof capability!=='string')throw Error('Invalid capability label');
      const input=source.text(name);
      if(!names.includes(name)||source.files.get(name).entry.integrity?.hash!==sha(input))throw Error('Unexpected asset '+name);
      const p=parts.get(name)||{name,title,code:input,stock:sha(input),rules:[],capabilities:[]};
      const start=p.code;
      const once=(s,from,to,count=1)=>{
        if(s!==p.code||typeof from!=='string'||!from||typeof to!=='string'||from===to||!Number.isInteger(count)||count<1||s.split(from).length!==count+1)throw Error('Edit not unique or out of sequence in '+name+': '+String(from).slice(0,80));
        p.rules.push({from,to,count});p.code=s.split(from).join(to);return p.code;
      };
      if(typeof transform!=='function')throw Error('Missing transformation for '+name);
      const result=transform(start,once);
      if(result!==p.code||start===p.code)throw Error('Untracked or missing change: '+name);
      if(capability&&!p.capabilities.includes(capability))p.capabilities.push(capability);
      if(!p.title.includes(title))p.title+=' / '+title;
      parts.set(name,p);return p.code;
    }
  };return ctx;
}
module.exports={open,STOCK,HOST,stockFile,sha};
