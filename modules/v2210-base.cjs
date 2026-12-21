'use strict';
// Pinned, unmodified Windows build. Never load a running user's settings or execute the archive.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const STOCK='2eb4202e7922fc39f510ba9f9e54d360494638550dae7cfe9df027b64f85784a';
const HOST='3161d7395fff621cc10bb60861adbf17695e6ffd66780599ddcd2792aad06f22';
function stockFile(explicit){
  const file=explicit||process.env.CHERRY_STOCK_ASAR;
  const list=file?[file]:[path.join(process.env.LOCALAPPDATA||'.','CherryRetry','originals',STOCK+'.asar'),path.join(process.env.LOCALAPPDATA||'.','Programs','Cherry Studio','resources','app.asar')];
  for(const candidate of list)if(fs.existsSync(candidate)&&sha(fs.readFileSync(candidate))===STOCK)return path.resolve(candidate);
  throw Error('Expected verified official Cherry Studio 2.2.10 Windows x64 app.asar');
}
function open(buffer){
  const bytes=buffer||fs.readFileSync(stockFile());if(sha(bytes)!==STOCK)throw Error('Unexpected stock ASAR');
  const {unpack}=require('./archive.cjs'); const source=unpack(bytes);
  if(source.version!=='2.2.10')throw Error('Wrong app version');
  const names=[...source.files.keys()].filter(n=>n.startsWith('out/')&&(n.endsWith('.js')||n==='out/renderer/assets/useWebSearchFallbackNotice-W6-_gNgg.css'));
  const parts=new Map();
  const ctx={source,names,bytes,parts,sha,
    find(pattern,needle){const h=names.filter(n=>(typeof pattern==='string'?n.startsWith(pattern):pattern.test(n))&&(!needle||source.text(n).includes(needle)));if(h.length!==1)throw Error('Expected exactly one '+pattern+' (found '+h.length+')');return h[0]},
    text(name){return source.text(name)},
    get(name){return parts.get(name)?.code??source.text(name)},
    change(name,title,transform){
      const input=source.text(name);
      if(!names.includes(name)||source.files.get(name).entry.integrity?.hash!==sha(input))throw Error('Unexpected asset '+name);
      const p=parts.get(name)||{name,title,code:input,stock:sha(input),rules:[]};
      const start=p.code;
      const once=(s,from,to,count=1)=>{
        if(s!==p.code||typeof from!=='string'||!from||typeof to!=='string'||from===to||!Number.isInteger(count)||count<1||s.split(from).length!==count+1)throw Error('Edit not unique or out of sequence in '+name+': '+String(from).slice(0,80));
        p.rules.push({from,to,count});p.code=s.split(from).join(to);return p.code;
      };
      const result=transform(start,once);
      if(result!==p.code||start===p.code)throw Error('Untracked or missing change: '+name);
      if(!p.title.includes(title))p.title+=' / '+title;
      parts.set(name,p);return p.code;
    }
  };return ctx;
}
module.exports={open,STOCK,HOST,stockFile,sha};
