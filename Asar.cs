using System;
using System.IO;
using System.Collections.Generic;
using System.Globalization;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using Map = System.Collections.Generic.Dictionary<string,object>;

public static class Asar {
    static readonly UTF8Encoding Utf8=new UTF8Encoding(false,true);
    static JavaScriptSerializer Json(){return new JavaScriptSerializer{MaxJsonLength=80000000,RecursionLimit=160};}
    static void Require(bool ok,string msg){if(!ok) throw new InvalidDataException(msg);}
    static string Hash(byte[] b,int offset,int length){using(var h=new SHA256Cng())return BitConverter.ToString(h.ComputeHash(b,offset,length)).Replace("-","").ToLowerInvariant();}
    static string Hash(byte[] b){return Hash(b,0,b.Length);}
    static string Hash(string s){return Hash(Utf8.GetBytes(s));}
    static Map Obj(object value){var map=value as Map;Require(map!=null,"ASAR 目录格式无法识别。");return map;}
    static string Field(Map m,string name){return m.ContainsKey(name)?Convert.ToString(m[name],CultureInfo.InvariantCulture):"";}
    class Entry {
        public string Name;
        public Map Meta;
        public long Pos;
        public int Length;
        public byte[] Replacement;
    }
    class Index : IDisposable {
        internal Map Header;
        internal List<Entry> All = new List<Entry>();
        internal Dictionary<string,Entry> Names=new Dictionary<string,Entry>(StringComparer.Ordinal);
        internal FileStream Fs;
        internal long Start;
        internal string Version;
        internal Index(string file){
            Fs=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read,131072,FileOptions.SequentialScan);
            try{
                var r=new BinaryReader(Fs);
                Require(r.ReadInt32()==4,"ASAR 头格式不兼容。");
                Start=r.ReadUInt32()+8L;int inner=r.ReadInt32(),len=r.ReadInt32();
                Require(len>0&&len<=78000000 && Start==16L+((len+3)&~3) && inner==Start-12 && Start<=Fs.Length,"ASAR 目录长度不兼容。");
                Header=Json().Deserialize<Map>(Utf8.GetString(r.ReadBytes(len)));
                Walk(Header,"",0);
                var manifest=Json().Deserialize<Map>(Text(Get("package.json")));
                Version=Field(manifest,"version");
                Require(Field(manifest,"name")=="CherryStudio" && Field(manifest,"homepage")=="https://github.com/CherryHQ/cherry-studio" && Version==PatchEngine.Version,"该版本的 Cherry Studio 尚未适配。");
            }catch{Fs.Dispose();throw;}
        }
        internal Entry Get(string name){Entry e;Require(Names.TryGetValue(name,out e),"ASAR 模块缺失。");return e;}
        void Walk(Map dir,string path,int depth){
            Require(depth<80 && dir.ContainsKey("files"),"ASAR 目录层级异常。");
            foreach(var item in Obj(dir["files"])){
                Map meta=Obj(item.Value);string name=path+item.Key;
                if(meta.ContainsKey("files")){Walk(meta,name+"/",depth+1);continue;}
                if(meta.ContainsKey("unpacked")&&(bool)meta["unpacked"])continue;
                long off=0;int size=0;
                Require(long.TryParse(Field(meta,"offset"),NumberStyles.None,CultureInfo.InvariantCulture,out off)&&int.TryParse(Field(meta,"size"),out size)&&size>=0&&off>=0&&off<=Fs.Length-Start-size,"ASAR 文件位置无效。");
                var e=new Entry{Name=name,Meta=meta,Pos=Start+off,Length=size};All.Add(e);Names.Add(name,e);
            }
        }
        internal byte[] Bytes(Entry e){
            Require(e.Length<=80000000,"ASAR 单个模块过大。");
            Fs.Position=e.Pos;byte[] b=new byte[e.Length];int p=0;
            while(p<b.Length){int n=Fs.Read(b,p,b.Length-p);if(n<=0)throw new EndOfStreamException();p+=n;}
            return b;
        }
        internal string Text(Entry e){return Utf8.GetString(Bytes(e));}
        public void Dispose(){Fs.Dispose();}
    }
    public static string ReadVersion(string file){using(var ix=new Index(file))return ix.Version;}
    public static bool IsModified(string file){using(var ix=new Index(file)){
        var code=ix.Text(ix.Get("out/main/streamManager-CAHydPQr.js"));
        return code.Contains("function cp360Turn(") && code.Contains("chat.retry.local_continuous_v1");}}
    static string Replace(string src,string a,string b,int count,string area){
        Require(!String.IsNullOrEmpty(a)&&count>0,area+"缺少匹配条件。");
        int pos=0,n=0;
        while((pos=src.IndexOf(a,pos,StringComparison.Ordinal))>=0){n++;pos+=a.Length;if(n>count)break;}
        Require(n==count,area+"的代码位置已改变。");return src.Replace(a,b);
    }
    static void Update(Entry e,byte[] bytes){
        Map integrity=Obj(e.Meta["integrity"]);int block=Convert.ToInt32(integrity["blockSize"]);
        Require(block>0,"ASAR 分块大小无效。");var blocks=new List<string>();
        for(int pos=0;pos<bytes.Length;){int len=Math.Min(block,bytes.Length-pos);blocks.Add(Hash(bytes,pos,len));pos+=len;}
        integrity["hash"]=Hash(bytes);integrity["blocks"]=blocks.ToArray();e.Meta["size"]=bytes.Length;e.Replacement=bytes;
    }
    // A pinned build must match the exact reviewed assets, never just an asset count.
    static readonly string[] Allowed = {
        "out/main/streamManager-CAHydPQr.js", "out/main/main.js", "out/main/ModelService-B0QUlFDa.js",
        "out/main/AgentSessionMessageService-BzBf6Ku6.js",
        "out/renderer/assets/preferenceSchemas-B77M8EJ7.js", "out/renderer/assets/useLanguageSync-DoxKIyEZ.js",
        "out/renderer/assets/general-cv_5-wcb.js", "out/renderer/assets/uiParts-DcN4qoaa.js",
        "out/renderer/assets/MessageContent-qsp2b459.js", "out/renderer/assets/useProvider-Bl2CfsNf.js",
        "out/renderer/assets/ProviderSettings-By3_89ry.js", "out/renderer/assets/chat-xzF9VYgq.js",
        "out/renderer/assets/useAgentConversationBootstrap-Ug-2-bER.js",
        "out/renderer/assets/useWebSearchFallbackNotice-W6-_gNgg.css", "out/utility-process/terminal-host.js"
    };
    static void Transform(Index ix,Map resource){
        Require(Field(resource,"version")==ix.Version && Field(resource,"stock")==PatchEngine.Stock &&
            Field(resource,"revision")==PatchEngine.Revision,"内置规则与当前版本不匹配。");
        const string pref="usePreference-b8kRf4oN.js";
        Require(Field(resource,"prefName")==pref && ix.Names.ContainsKey("out/renderer/assets/"+pref),"用户偏好入口已变化。");
        var expected=new HashSet<string>(Allowed,StringComparer.Ordinal);
        foreach(object part in (System.Collections.IList)resource["parts"]){
            var info=Obj(part);string name=Field(info,"name"),title=Field(info,"title");
            Require(expected.Remove(name),"规则包含未审核或重复的模块。");
            var rules=(System.Collections.IList)info["rules"];
            var e=ix.Get(name);
            Require(rules.Count>0 && e.Replacement==null && e.Meta.ContainsKey("integrity"),title+"没有校验信息。");
            var check=Obj(e.Meta["integrity"]);byte[] data=ix.Bytes(e);string hash=Hash(data);
            Require(Field(check,"algorithm")=="SHA256"&&Field(check,"hash")==hash&&Field(info,"stock")==hash,title+"模块校验失败。");
            string code=Utf8.GetString(data);
            if(name=="out/main/main.js")Require(code.Contains("...aKe(r,o,e.timeoutMs),maxRetries:3,onModelTransportFailure:e.agentContext?.onModelTransportFailure"),"智能体网关已变化。");
            if(name=="out/renderer/assets/general-cv_5-wcb.js")Require(code.Contains("import{n as g,t as _}from\"./"+pref+"\"")&&code.Contains("setting-general-retry-enabled"),"通用设置的偏好入口已变化。");
            foreach(object x in rules){Map edit=Obj(x);
                code=Replace(code,Field(edit,"from"),Field(edit,"to"),Convert.ToInt32(edit["count"]),title);}
            byte[] output=Utf8.GetBytes(code);
            Require(Hash(output)==Field(info,"updated"),title+"生成结果不符。");
            Update(e,output);
        }
        Require(expected.Count==0,"缺少审核过的增强模块。");
    }
    static void Copy(Stream from,Stream to,long length,byte[] buffer){
        Require(length>=0,"ASAR 文件重叠。");
        while(length>0){int n=from.Read(buffer,0,(int)Math.Min(buffer.Length,length));if(n==0)throw new EndOfStreamException();to.Write(buffer,0,n);length-=n;}
    }
    static long WriteArchive(Index ix,Stream f){
        ix.All.Sort(delegate(Entry a,Entry b){int c=a.Pos.CompareTo(b.Pos);return c!=0?c:a.Length.CompareTo(b.Length);});
        long shift=0,last=ix.Start;
        foreach(var e in ix.All){
            Require(e.Pos>=last,"ASAR 偏移量不连续。");last=e.Pos+e.Length;
            e.Meta["offset"]=(e.Pos-ix.Start+shift).ToString(CultureInfo.InvariantCulture);
            if(e.Replacement!=null)shift+=e.Replacement.Length-e.Length;
        }
        byte[] bytes=Utf8.GetBytes(Json().Serialize(ix.Header));int headerSize=(bytes.Length+3)&~3;
        var w=new BinaryWriter(f);w.Write(4);w.Write(headerSize+8);w.Write(headerSize+4);w.Write(bytes.Length);w.Write(bytes);w.Write(new byte[headerSize-bytes.Length]);w.Flush();
        ix.Fs.Position=ix.Start;byte[] buf=new byte[1048576];
        foreach(var e in ix.All)if(e.Replacement!=null){
            Copy(ix.Fs,f,e.Pos-ix.Fs.Position,buf);f.Write(e.Replacement,0,e.Replacement.Length);ix.Fs.Position=e.Pos+e.Length;
        }
        Copy(ix.Fs,f,ix.Fs.Length-ix.Fs.Position,buf);
        return ix.Fs.Length-ix.Start+16+headerSize+shift;
    }
    static void Save(Index ix,string output){
        using(var f=new FileStream(output,FileMode.CreateNew,FileAccess.Write,FileShare.None,1048576)){
            long expected=WriteArchive(ix,f);f.Flush(true);
            Require(f.Length==expected,"ASAR 写入长度不符。");
        }
        using(var check=new Index(output)){
            Require(check.All.Count==ix.All.Count && check.Version==ix.Version,"ASAR 目录校验失败。");
            foreach(var e in ix.All){Entry f=check.Get(e.Name);
                Require(f.Pos-check.Start==long.Parse(Field(e.Meta,"offset")) && f.Length==Convert.ToInt32(e.Meta["size"]),"ASAR 索引校验失败。");
                if(e.Replacement!=null)Require(Hash(check.Bytes(f))==Hash(e.Replacement),"ASAR 写入校验失败。");}
        }
    }
    static Map Rules(){
        using(var reader=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("Rules.json"),Utf8))
            return Json().Deserialize<Map>(reader.ReadToEnd());
    }
    // Recreate the exact expected byte stream from the verified stock backup for read-only
    // inspection and restore. Local receipts alone cannot authorize a replacement.
    internal static string TargetHash(){return Field(Rules(),"target");}
    internal static string ExpectedHash(string stock){
        using(var index=new Index(stock))
        using(var digest=new SHA256Cng())
        using(var sink=new CryptoStream(Stream.Null,digest,CryptoStreamMode.Write)){
            Transform(index,Rules());WriteArchive(index,sink);sink.FlushFinalBlock();
            var computed=BitConverter.ToString(digest.Hash).Replace("-","").ToLowerInvariant();
            Require(computed==TargetHash(),"增强封包重建哈希不符。");return computed;
        }
    }
    public static string Build(string file,string output){
        using(var index=new Index(file)){Transform(index,Rules());Save(index,output);}
        var actual=PatchEngine.HashFile(output);
        Require(actual==TargetHash(),"增强封包生成结果与独立构建不一致。");return actual;
    }
}
