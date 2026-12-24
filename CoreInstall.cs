using System;
using System.Collections.Generic;
using System.IO;

// Publish both modules as one immutable directory before switching the host archive.
internal sealed class CoreInstall : IDisposable {
    internal const string Version="3.6.7";
    private readonly string root,target;
    private readonly Asar.CoreResource[] files;
    private readonly List<FileStream> leases=new List<FileStream>();
    private bool createdRoot,published,accepted;
    private string staging;
    internal CoreInstall(string archive){
        root=Path.Combine(Path.GetDirectoryName(archive),"cherryplus");
        target=Path.Combine(root,Version);
        files=Asar.Sidecars();
    }
    private static void Need(bool ok){if(!ok)throw new InvalidDataException("独立核心校验失败：缺少模块或文件已变化，未覆盖未知文件。");}
    private void Validate(string dir){
        PatchEngine.CheckPath(root,true);PatchEngine.CheckPath(dir,true);
        Need(Directory.Exists(dir)&&Directory.GetFileSystemEntries(dir).Length==files.Length);
        foreach(var part in files){
            string file=Path.Combine(dir,part.Name);PatchEngine.CheckPath(file,false);
            Need(File.Exists(file)&&new FileInfo(file).Length==part.Bytes.Length&&PatchEngine.HashFile(file)==part.Digest);
        }
    }
    internal void Preflight(){
        PatchEngine.CheckPath(root,true);PatchEngine.CheckPath(target,true);
        if(Directory.Exists(target))Validate(target);
    }
    internal void Prepare(Action guard){
        guard();Preflight();
        if(!Directory.Exists(target)){
            if(!Directory.Exists(root)){Directory.CreateDirectory(root);createdRoot=true;}
            PatchEngine.CheckPath(root,true);guard();
            staging=Path.Combine(root,".stage-"+Guid.NewGuid().ToString("N"));
            Need(!Directory.Exists(staging));Directory.CreateDirectory(staging);PatchEngine.CheckPath(staging,true);
            foreach(var part in files){
                guard();string path=Path.Combine(staging,part.Name);
                using(var file=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    file.Write(part.Bytes,0,part.Bytes.Length);file.Flush(true);
                }
            }
            Validate(staging);guard();Directory.Move(staging,target);staging=null;published=true;
        }
        foreach(var part in files){string file=Path.Combine(target,part.Name);PatchEngine.CheckPath(file,false);leases.Add(File.OpenRead(file));}
        Recheck();
    }
    internal void Recheck(){Validate(target);}
    internal void Accept(){accepted=true;}
    internal static void Verify(string archive){using(var core=new CoreInstall(archive))core.Recheck();}
    private void RemoveOwn(string dir){
        if(dir==null)return;
        try{
            PatchEngine.CheckPath(root,true);PatchEngine.CheckPath(dir,true);
            if(!Directory.Exists(dir))return;
            foreach(var part in files){
                string file=Path.Combine(dir,part.Name);PatchEngine.CheckPath(file,false);
                if(File.Exists(file)&&PatchEngine.HashFile(file)==part.Digest)File.Delete(file);
            }
            if(Directory.GetFileSystemEntries(dir).Length==0)Directory.Delete(dir);
        }catch(IOException){}catch(UnauthorizedAccessException){}catch(InvalidDataException){}
    }
    public void Dispose(){
        foreach(var stream in leases)stream.Dispose();leases.Clear();
        if(accepted)return;
        RemoveOwn(staging);if(published)RemoveOwn(target);
        try{if(createdRoot&&Directory.Exists(root)){PatchEngine.CheckPath(root,true);if(Directory.GetFileSystemEntries(root).Length==0)Directory.Delete(root);}}
        catch(IOException){}catch(UnauthorizedAccessException){}catch(InvalidDataException){}
    }
}
