using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Web.Script.Serialization;

public static partial class PatchEngine {
    public const string Revision = "cherry-local-3.6.2";
    internal const string Version = "2.2.10";
    // The only supported official Windows x64 executable and ASAR pair.
    internal const string Stock = "2eb4202e7922fc39f510ba9f9e54d360494638550dae7cfe9df027b64f85784a";
    const string Host = "3161d7395fff621cc10bb60861adbf17695e6ffd66780599ddcd2792aad06f22";
    static readonly Dictionary<string,string> LegacyRevisions = new Dictionary<string,string>(StringComparer.Ordinal) {
        {"561c09a6297c7765a48ab27ff92c9727db0fab8bb69cf1d69f65d30c5c1f888f","cherry-local-3.6.0"},
        {"8f5366822ac3b4fa6c6142eef75b13d1006a9a0342aa2063f0007ed1820170b6","cherry-local-3.6.1"}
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
    internal static string Inspect(string exe,string asar,string dir,string hash) {
        CheckPaths(exe,asar,dir);
        HostCheck(exe);
        return Detect(dir,hash);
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
        CheckHostVersion(exe);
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
    // The signed Windows helper is outside app.asar. Pin its installed bytes independently.
    internal static string ScopeFile(string asar) {
        return Path.Combine(asar+".unpacked", "resources", "binaries", "win32-x64", "terminal-scope.exe");
    }
    static void CheckScope(string asar) {
        const string expected="a85b5bd56d8eb1b68d57c3160b11be55c0a340e420424e7f56deeff8c04bccb7";
        string file=ScopeFile(asar);
        CheckPath(file,false);
        Check(File.Exists(file) && HashFile(file)==expected,"终端辅助程序未通过 2.2.10 x64 校验。");
    }
    static void CheckHostVersion(string exe){
        var info=FileVersionInfo.GetVersionInfo(exe);
        Check(Environment.Is64BitProcess && info.ProductName=="Cherry Studio" && info.FileVersion==Version,"主程序版本未适配。");
    }
    static void HostCheck(string exe){
        CheckHostVersion(exe);
        Check(HashFile(exe)==Host,"主程序未通过 2.2.10 x64 版本校验。");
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
    // The checkpoint contract is outside the patched modules. Reject a changed contract before any write.
    static void CheckScheduler(string file){
        const string hash="b763efc797f59948067c73fdfae5e594b2c049b352d164403ed5e6bd67447208";
        const string message="智能体任务调度模块已变化，需要重新验证中断恢复。";
        using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read))
        using(var reader=new BinaryReader(stream)){
            stream.Position=4;long begin=8L+reader.ReadUInt32();stream.Position=12;int count=reader.ReadInt32();
            Check(count>0 && count<80000000 && begin>=16L+count && begin<=stream.Length,message);
            string header=Encoding.UTF8.GetString(reader.ReadBytes(count));
            var index=header.IndexOf("\"hash\":\""+hash+"\"",StringComparison.Ordinal);
            Check(index>0,message);
            string local=header.Substring(Math.Max(0,index-240),Math.Min(index,240));
            var match=Regex.Match(local,@"""generation\.js"":\{""size"":62321,""offset"":""(\d+)"",\s*""integrity"":\{""algorithm"":""SHA256"",$");
            long start=0;Check(match.Success&&long.TryParse(match.Groups[1].Value,out start)&&start>=0&&start<=stream.Length-begin-62321,message);
            stream.Position=begin+start;
            using(var algo=new SHA256Cng())Check(BitConverter.ToString(algo.ComputeHash(reader.ReadBytes(62321))).Replace("-","").ToLowerInvariant()==hash,message);
        }
    }
    internal static string Apply(string exe,string asar,string dir,string id,Action guard,LauncherInstall setup=null,Action<string> beforePublish=null) {
        guard();
        using(File.OpenRead(exe)) {
            string mode=Inspect(exe,asar,dir,id);
            CheckScope(asar);
            Check(HashFile(asar)==id,"检查期间版本发生了变化。");
            if(mode=="current") {
                if(beforePublish!=null)beforePublish(id);
                if(setup!=null)setup.Publish(guard);
                return id;
            }
            string backup=Path.Combine(dir,Stock+".asar");
            string input=mode=="old"?backup:asar;
            string tmp=Temp(asar);
            try{
                string next;
                using(File.OpenRead(input)) {
                    Check(HashFile(input)==Stock && Asar.ReadVersion(input)==Version,"安装包或原始备份不匹配。");
                    CheckScheduler(input);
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
                    CheckScope(asar);
                    if(beforePublish!=null)beforePublish(next);
                    if(setup!=null)setup.Publish(guard);
                    Commit(tmp,asar,id,next,guard);
                }
                return next;
            }finally{Clean(tmp);}
        }
    }
    internal static string Restore(string exe,string asar,string dir,string id,Action guard,Action prepareDirect=null) {
        guard();
        using(File.OpenRead(exe)) {
            string mode=Inspect(exe,asar,dir,id);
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
