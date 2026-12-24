using System;
using System.IO;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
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
        Entry entry=null;foreach(var pair in ix.Names)if(pair.Key.StartsWith("out/main/streamManager-",StringComparison.Ordinal)){entry=pair.Value;break;}
        if(entry==null)return false;var preferences=ix.Text(entry);
        if(!preferences.Contains("chat.retry.local_continuous_v1"))return false;
        foreach(var name in new[]{"out/main/streamManager-Q-Sk1XXn.js","out/main/ModelService-B1sGmU9e.js"})
            if(ix.Names.ContainsKey(name)){string host=ix.Text(ix.Get(name));if(host.Contains("cherryplus-core-v1")||host.Contains("cherryplus-key-service-v1"))return true;}
        return false;
    }}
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
        "node_modules/@cherrystudio/agent-runtime-pi-durable/dist/index.mjs",
        "out/main/main.js", "out/main/streamManager-Q-Sk1XXn.js", "out/renderer/assets/general-tQvk8TOi.js", "out/renderer/assets/preferenceSchemas-DTSozzm9.js", "out/renderer/assets/useLanguageSync-B3RQD_e2.js", "out/main/ModelService-B1sGmU9e.js", "out/renderer/assets/ProviderSettings-pojhYSYR.js", "out/renderer/assets/MessageContent-CihkynsO.js", "out/main/AgentSessionMessageService-BQQRDs8j.js", "out/renderer/assets/uiParts-BMpMj-mj.js"
    };
    static string[] Dependencies(string name){
        if(name=="retry-engine"||name=="key-service")return new[]{"preferences"};
        if(name=="retry-status-ui"||name=="subagent-recovery")return new[]{"retry-engine"};
        if(name=="key-management-ui")return new[]{"key-service"};
        return new string[0];
    }
    static void Transform(Index ix,Map resource){
        Require(Field(resource,"version")==ix.Version && Field(resource,"stock")==PatchEngine.Stock &&
            Field(resource,"revision")==PatchEngine.Revision,"内置规则与当前版本不匹配。");
        const string pref="usePreference-Be47eRcR.js";
        var approved=new Dictionary<string,string[]>(StringComparer.Ordinal) {
            {"preferences",new[]{"out/main/streamManager-Q-Sk1XXn.js","out/renderer/assets/preferenceSchemas-DTSozzm9.js","out/renderer/assets/useLanguageSync-B3RQD_e2.js"}},
            {"retry-engine",new[]{"out/main/main.js","out/main/streamManager-Q-Sk1XXn.js","out/renderer/assets/general-tQvk8TOi.js"}},
            {"subagent-recovery",new[]{"out/main/main.js","node_modules/@cherrystudio/agent-runtime-pi-durable/dist/index.mjs"}},
            {"retry-status-ui",new[]{"out/main/AgentSessionMessageService-BQQRDs8j.js","out/renderer/assets/uiParts-BMpMj-mj.js","out/renderer/assets/MessageContent-CihkynsO.js"}},
            {"key-service",new[]{"out/main/ModelService-B1sGmU9e.js","out/main/main.js"}},
            {"key-management-ui",new[]{"out/renderer/assets/ProviderSettings-pojhYSYR.js"}}
        };
        if(resource.ContainsKey("prefName")&&Field(resource,"prefName")==pref)
            Require(ix.Names.ContainsKey("out/renderer/assets/"+pref),"偏好订阅入口已变化。");
        object capabilityObject;Require(resource.TryGetValue("capabilities",out capabilityObject),"能力清单缺失。");
        var capabilities=Obj(capabilityObject);
        Require(capabilities.Count==approved.Count,"能力清单不完整。");
        var expected=new HashSet<string>(StringComparer.Ordinal);
        foreach(var capability in approved){
            object raw;Require(capabilities.TryGetValue(capability.Key,out raw),"未知能力映射。" );
            var row=Obj(raw);object rawEnabled=null;
            Require(row.Count==3 && row.TryGetValue("enabled",out rawEnabled) && rawEnabled is bool &&
                row.ContainsKey("reason") && row["reason"] is string && row.ContainsKey("assets") && row["assets"] is System.Collections.IList,"能力状态格式错误。");
            var rawAssets=(System.Collections.IList)row["assets"];var listed=new string[rawAssets.Count];
            for(int i=0;i<listed.Length;i++)listed[i]=Convert.ToString(rawAssets[i],CultureInfo.InvariantCulture);
            var declared=(bool)rawEnabled;
            foreach(string dependency in Dependencies(capability.Key))Require(!declared||(bool)Obj(capabilities[dependency])["enabled"],"能力依赖未通过验证。");
            Require(declared?listed.Length>0:listed.Length==0,"禁用能力或资产列表不匹配。");
            if(declared){
                Require(listed.Length==capability.Value.Length && capability.Value.All(listed.Contains),"能力引用了未审核的宿主资产。");
                foreach(string file in listed)expected.Add(file);
            }
        }
        Require((bool)Obj(capabilities["preferences"])["enabled"] &&
            ((bool)Obj(capabilities["retry-engine"])["enabled"] || (bool)Obj(capabilities["key-service"])["enabled"]),
            "没有兼容的安全核心能力。");
        foreach(object part in (System.Collections.IList)resource["parts"]){
            var info=Obj(part);string name=Field(info,"name"),title=Field(info,"title");
            Require(expected.Remove(name),"规则包含未审核或重复的模块。");
            var owners=((System.Collections.IList)info["capabilities"]).Cast<object>().Select(v=>Convert.ToString(v,CultureInfo.InvariantCulture)).ToArray();
            var expectedOwners=approved.Where(item=>(bool)Obj(capabilities[item.Key])["enabled"]&&item.Value.Contains(name)).Select(item=>item.Key).OrderBy(v=>v,StringComparer.Ordinal).ToArray();
            Array.Sort(owners,StringComparer.Ordinal);Require(owners.Length==expectedOwners.Length&&owners.SequenceEqual(expectedOwners),title+"的能力归属不匹配。");
            object partCaps;Require(info.TryGetValue("capabilities",out partCaps)&&partCaps is System.Collections.IList,"模块缺少能力归属。");
            var rules=(System.Collections.IList)info["rules"];
            var e=ix.Get(name);
            Require(rules.Count>0 && e.Replacement==null && e.Meta.ContainsKey("integrity"),title+"没有校验信息。");
            var check=Obj(e.Meta["integrity"]);byte[] data=ix.Bytes(e);string hash=Hash(data);
            Require(Field(check,"algorithm")=="SHA256"&&Field(check,"hash")==hash&&Field(info,"stock")==hash,title+"模块校验失败。");
            string code=Utf8.GetString(data);
            if(name=="out/main/main.js")Require(code.Contains("maxRetries:3,onModelTransportFailure:e.agentContext?.onModelTransportFailure"),"智能体网关已变化。");
            if(name=="out/renderer/assets/general-tQvk8TOi.js")Require(code.Contains("import{n as g,t as te}from\"./"+pref+"\"")&&code.Contains("setting-general-retry-enabled"),"通用设置的偏好入口已变化。");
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
    internal sealed class CoreResource {
        internal readonly string Name, Digest;
        internal readonly byte[] Bytes;
        internal CoreResource(string name,string digest,byte[] bytes){Name=name;Digest=digest;Bytes=bytes;}
    }
    internal static CoreResource[] Sidecars(){return ParseSidecars(Rules());}
    internal static CoreResource[] ParseSidecars(Map resource){
        Require(Field(resource,"revision")==PatchEngine.Revision && Field(resource,"version")==PatchEngine.Version &&
            Field(resource,"stock")==PatchEngine.Stock,"独立核心清单与当前版本不匹配。");
        object value;var items=resource.TryGetValue("sidecars",out value)?value as System.Collections.IList:null;
        Require(items!=null && items.Count>=1 && items.Count<=2,"独立核心清单缺失或数量不符。");
        var expected=new HashSet<string>(new[]{"main.cjs","renderer.mjs"},StringComparer.Ordinal);
        var files=new List<CoreResource>();
        foreach(object item in items){
            var row=Obj(item);string name=Field(row,"name"),digest=Field(row,"sha256");
            Require(row.Count==3 && expected.Remove(name) && row.ContainsKey("content") && row["content"] is string,
                "独立核心包含未审核或重复的文件。");
            string content=(string)row["content"];
            Require(content.Length>0 && content.Length<=4194304 && digest.Length==64 && Hash(content)==digest,
                "独立核心内容校验失败。");
            files.Add(new CoreResource(name,digest,Utf8.GetBytes(content)));
        }
        NeedSidecarSelection(resource,files);
        files.Sort(delegate(CoreResource a,CoreResource b){return StringComparer.Ordinal.Compare(a.Name,b.Name);});
        return files.ToArray();
    }
    static void NeedSidecarSelection(Map resource,List<CoreResource> files){
        var enabled=Obj(resource["capabilities"]);bool wantsUi=false;
        foreach(string key in new[]{"retry-engine","retry-status-ui","key-management-ui"})if(enabled.ContainsKey(key)&&Convert.ToBoolean(Obj(enabled[key])["enabled"]))wantsUi=true;
        bool hasMain=files.Exists(f=>f.Name=="main.cjs"),hasRenderer=files.Exists(f=>f.Name=="renderer.mjs");
        Require(hasMain && hasRenderer==wantsUi,"清单中的独立模块与启用能力不匹配。");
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
