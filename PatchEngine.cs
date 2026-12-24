using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Web.Script.Serialization;

public static partial class PatchEngine {
    public const string Revision = "cherry-local-3.6.7";
    internal const string Version = "2.2.11";
    // The only supported official Windows x64 executable and ASAR pair.
    internal const string Stock = "7d51c4cab158fc070e940daad83ee45700c561b5aa23295cf99b62efc76cc347";
    const string Host = "9656592236c5c133a5544662c97f206505bef8bd090cf347331db6febf7dd854";
    // 3.6.0–3.6.2 targeted 2.2.10 and cannot be predecessors of this stock archive.
    static readonly Dictionary<string,string> LegacyRevisions = new Dictionary<string,string>(StringComparer.Ordinal) {
        {"f7d9246c60d13b62bf4a6861c4db65a52051c418ee4e9952ba32e1392a5f2441","cherry-local-3.6.6"},
        {"3e3ac553eec118af044781b36c6c812da59445dd38e83202e74074aa183a7b7a","cherry-local-3.6.5"},
        {"46c59c1312b4fdf9bfdf787de7385965070a5185172defe2a219e00aeba6cb75","cherry-local-3.6.4"},
        {"88b7d80f7ba32202296d792d57ce62f83372867ba4ed9cf6afd30d08643d9d20","cherry-local-3.6.3"}
    };
    public sealed class Receipt {
        public string stock {get;set;}
        public string patched {get;set;}
        public string version {get;set;}
        public string revision {get;set;}
    }
    public static string HashFile(string file) {
        using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read,1024*1024,FileOptions.SequentialScan))
        using(var algo=new SHA256Cng()) return BitConverter.ToString(algo.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
    }
    static bool Digest(string s) {return !String.IsNullOrEmpty(s)&&Regex.IsMatch(s,@"\A[0-9a-f]{64}\z");}
    static void Check(bool ok,string msg) { if(!ok)throw new InvalidDataException(msg); }
    internal static string Temp(string file){return Path.Combine(Path.GetDirectoryName(file),"cs-"+Guid.NewGuid().ToString("N")+".tmp");}
    internal static void Clean(string file){try{if(File.Exists(file))File.Delete(file);}catch(IOException){}catch(UnauthorizedAccessException){}}
    internal static void CheckPath(string path,bool directory) {
        FileAttributes attributes;
        try { attributes=File.GetAttributes(path); }
        catch(FileNotFoundException){return;}
        catch(DirectoryNotFoundException){return;}
        Check((attributes&FileAttributes.ReparsePoint)==0 && ((attributes&FileAttributes.Directory)!=0)==directory,
              "启动器检测到路径冲突，已停止。");
    }
    static void CheckPaths(string exe,string asar,string dir) {
        CheckPath(Path.GetDirectoryName(exe),true);CheckPath(exe,false);
        CheckPath(Path.GetDirectoryName(asar),true);CheckPath(asar,false);
        CheckPath(Path.GetDirectoryName(dir),true);CheckPath(dir,true);
        CheckPath(Path.Combine(dir,Stock+".asar"),false);
    }
    static Receipt Record(string dir,string hash) {
        Check(Digest(hash),"程序校验值异常。");
        string f=Path.Combine(dir,hash+".json");
        CheckPath(f,false);
        if(!File.Exists(f))return null;
        Receipt r=null;
        try{if(new FileInfo(f).Length<2048)r=new JavaScriptSerializer().Deserialize<Receipt>(File.ReadAllText(f));}
        catch(ArgumentException){}catch(InvalidOperationException){}
        Check(r!=null && r.patched==hash && r.stock==Stock && r.stock!=hash && r.version==Version,"备份记录无法验证。请保留现有程序，先检查备份。");
        return r;
    }
    static string Detect(string dir,string hash) {
        string backup=Path.Combine(dir,Stock+".asar");
        Receipt r=Record(dir,hash);
        string revision;
        bool legacy=LegacyRevisions.TryGetValue(hash,out revision);
        if(hash!=Stock) {
            Check(r!=null,legacy?"找不到对应的增强版备份记录。":"当前封包与目标版本不符。");
            Check(r.revision==(legacy?revision:Revision),"备份记录与增强版本不匹配。");
            Check(File.Exists(backup),"未找到这个版本对应的原始备份。");
        }
        if(File.Exists(backup)) Check(HashFile(backup)==Stock,"原始备份未通过校验。");
        if(hash==Stock)return "stock";
        if(legacy)return "old";
        Check(Asar.ExpectedHash(backup)==hash,"增强版本与备份记录不符。");
        return "current";
    }
    internal static string Inspect(string exe,string asar,string dir,string hash,bool verifyCore=true) {
        CheckPaths(exe,asar,dir);
        HostCheck(exe);
        string mode=Detect(dir,hash);
        if(verifyCore && mode=="current")CoreInstall.Verify(asar);
        return mode;
    }
    // Launch only: no files, settings or markers are changed. All modifying paths and --check
    // perform the full independent verification, including rebuilding the expected hash in memory.
    internal static bool AlreadyApplied(string exe,string dir,string hash) {
        if(hash==Stock || LegacyRevisions.ContainsKey(hash))return false;
        var r=Record(dir,hash);
        if(r==null || r.revision!=Revision || hash!=Asar.TargetHash())return false;
        string backup=Path.Combine(dir,Stock+".asar");
        CheckPath(backup,false);
        Check(File.Exists(backup)&&HashFile(backup)==Stock,"备份不可用。");
        string asar=Path.Combine(Path.GetDirectoryName(exe),"resources","app.asar");
        CheckPaths(exe,asar,dir);
        HostCheck(exe);
        CoreInstall.Verify(asar);
        return true;
    }
    static void SaveReceipt(string dir,Receipt r){
        Receipt prev=Record(dir,r.patched);
        if(prev!=null){Check(prev.stock==r.stock && prev.version==r.version && prev.revision==r.revision,"已存在另一份备份记录，避免覆盖。");return;}
        string file=Path.Combine(dir,r.patched+".json"),tmp=Temp(file);
        try{File.WriteAllText(tmp,new JavaScriptSerializer().Serialize(r),new UTF8Encoding(false));File.Move(tmp,file);}finally{Clean(tmp);}
    }
    static void SaveStock(string file,string backup,string id){
        if(!File.Exists(backup)){
            string tmp=Temp(backup);
            try{
                using(var input=File.OpenRead(file))using(var output=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None,1048576)){
                    input.CopyTo(output,1048576);output.Flush(true);
                }
                Check(HashFile(tmp)==id,"备份期间安装文件发生了变化，请在更新完成后重试。");File.Move(tmp,backup);
            }finally{Clean(tmp);}
        }
        Check(HashFile(backup)==id,"原始备份未通过校验，已保留现有文件。");
    }
    static void Commit(string temp,string path,string oldHash,string newHash,Action guard){
        Check(HashFile(temp)==newHash,"新文件校验失败。");
        Check(HashFile(path)==oldHash,"检查期间安装文件发生了变化。请等更新完成后再试。");
        guard();
        File.Replace(temp,path,null);
    }
    static void CheckHostVersion(string exe){
        var info=FileVersionInfo.GetVersionInfo(exe);
        Check(Environment.Is64BitProcess && info.ProductName=="Cherry Studio" && info.FileVersion==Version,"主程序版本未适配。");
    }
    static void HostCheck(string exe){
        CheckHostVersion(exe);
        Check(HashFile(exe)==Host,"主程序未通过 2.2.11 x64 版本校验。");
        byte[] marker=Encoding.ASCII.GetBytes("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX");
        using(var s=File.OpenRead(exe)){
            var b=new byte[1048576+64];int keep=0,n;
            while((n=s.Read(b,keep,1048576))>0){
                n+=keep;int offset=0;
                while(offset<=n-40){
                    int at=Array.IndexOf(b,marker[0],offset,n-offset);
                    if(at<0||at>n-40)break;
                    int c=1;while(c<marker.Length&&b[at+c]==marker[c])c++;
                    if(c==marker.Length){Check(b[at+32]==1&&b[at+33]>=5&&b[at+38]==48,"此版封包保护不支持本地增强，请使用官方版本。");return;}
                    offset=at+1;
                }
                keep=Math.Min(63,n);Buffer.BlockCopy(b,n-keep,b,0,keep);
            }
        }
        throw new InvalidDataException("当前桌面运行环境的封包格式尚未适配。");
    }
    internal static string Apply(string exe,string asar,string dir,string id,Action guard,LauncherInstall setup=null,Action<string> beforePublish=null) {
        guard();
        using(File.OpenRead(exe))
        using(var core=new CoreInstall(asar)) {
            string mode=Inspect(exe,asar,dir,id,false);
            core.Preflight();
            Check(HashFile(asar)==id,"检查期间版本发生了变化。");
            if(mode=="current") {
                core.Prepare(guard);
                if(beforePublish!=null)beforePublish(id);
                if(setup!=null)setup.Publish(guard);
                guard();core.Recheck();core.Accept();
                return id;
            }
            string backup=Path.Combine(dir,Stock+".asar");
            string input=mode=="old"?backup:asar;
            string tmp=Temp(asar);
            try{
                string next;
                using(File.OpenRead(input)) {
                    Check(HashFile(input)==Stock && Asar.ReadVersion(input)==Version,"安装包或原始备份不匹配。");
                    long bytes=new FileInfo(input).Length;
                    var drive=new DriveInfo(Path.GetPathRoot(asar));
                    Check(drive.AvailableFreeSpace>bytes*(File.Exists(backup)?1L:2L)+67108864L,"磁盘空间不足，请至少预留 1 GB。");
                    guard();
                    next=Asar.Build(input,tmp);
                    Check(Digest(next)&&next!=Stock&&!LegacyRevisions.ContainsKey(next)&&Asar.ReadVersion(tmp)==Version&&Asar.IsModified(tmp),"新版本未能通过完整校验，已保留现有程序。");
                    guard();
                    CheckPaths(exe,asar,dir);
                    Directory.CreateDirectory(dir);
                    SaveStock(input,backup,Stock);
                }
                guard();
                SaveReceipt(dir,new Receipt{version=Version,stock=Stock,patched=next,revision=Revision});
                using(File.OpenRead(backup))
                using(File.OpenRead(Path.Combine(dir,next+".json"))) {
                    var receipt=Record(dir,next);
                    Check(receipt!=null && receipt.revision==Revision && HashFile(backup)==Stock,"备份未通过最终复核。");
                    core.Prepare(guard);
                    if(beforePublish!=null)beforePublish(next);
                    if(setup!=null)setup.Publish(guard);
                    Commit(tmp,asar,id,next,delegate {guard();core.Recheck();});
                    core.Accept();
                }
                return next;
            }finally{Clean(tmp);}
        }
    }
    internal static string Restore(string exe,string asar,string dir,string id,Action guard,Action prepareDirect=null) {
        guard();
        using(File.OpenRead(exe)) {
            string mode=Inspect(exe,asar,dir,id,false);
            Check(mode=="old"||mode=="current","当前版本不可还原。");
            string backup=Path.Combine(dir,Stock+".asar"),tmp=Temp(asar);
            using(File.OpenRead(backup))
            try {
                Check(Asar.ReadVersion(backup)==Version && Asar.ReadVersion(asar)==Version && !Asar.IsModified(backup),"备份版本错误。");
                guard();
                File.Copy(backup,tmp,false);
                Commit(tmp,asar,id,Stock,delegate {
                    guard();
                    if(prepareDirect!=null){prepareDirect();guard();}
                });
                return Stock;
            }finally{Clean(tmp);}
        }
    }
}
