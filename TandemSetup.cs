using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

// One source, two programs: TandemSetup.exe (payload.zip embedded) installs or updates; Uninstall.exe (no payload,
// shipped inside the app folder) is what Settings > Apps > Installed apps runs.
// Flags: --silent (no prompts, no launch), --update (agreed in Tandem: no questions, opens Tandem again), --dir <folder> (install location), --uninstall [--delete-data], --verify (build check),
// --links <folder> (tests: shortcuts go there and Installed apps is left alone), --port <number> (tests).
class Setup {
 const string Key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Tandem", OldKey=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Orbitry";
 const string Manifest="install-files.txt";
 static string log;
 static bool silent, agreed; // agreed: the user chose Update inside Tandem
 static void Record(string message) {
  try { File.AppendAllText(log, DateTime.Now.ToString("s")+" "+message+Environment.NewLine); }
  catch { /* Diagnostics must never block setup. */ }
 }
 // The last button is the main one: Enter and a silent run take it. Escape and the close button take the first one.
 static string Ask(string message,params string[] buttons) {
  if(silent) return buttons[buttons.Length-1];
  return buttons[Notice.Choose(null,"Tandem Setup",message,buttons,buttons.Length-1,0,buttons.Length-1)];
 }
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 static string Arg(string[] args,string name){ int i=Array.IndexOf(args,name); return i>=0&&i+1<args.Length?args[i+1]:null; }
 static string Norm(string p){ return Path.GetFullPath(p).TrimEnd('\\')+"\\"; }

 // Shortcuts are made through Windows itself (IShellLink), because some PCs block Windows Script Host.
 // Replace links to this install, the previous registered Tandem, or a missing program.
 [ComImport,Guid("00021401-0000-0000-C000-000000000046")] class LinkObject {}
 [ComImport,InterfaceType(ComInterfaceType.InterfaceIsIUnknown),Guid("000214F9-0000-0000-C000-000000000046")] interface IShellLinkW {
  void GetPath([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder file,int max,IntPtr data,uint flags);
  void GetIDList(out IntPtr id); void SetIDList(IntPtr id);
  void GetDescription([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder name,int max); void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string name);
  void GetWorkingDirectory([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder dir,int max); void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string dir);
  void GetArguments([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder args,int max); void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string args);
  void GetHotkey(out short key); void SetHotkey(short key); void GetShowCmd(out int show); void SetShowCmd(int show);
  void GetIconLocation([Out,MarshalAs(UnmanagedType.LPWStr)] StringBuilder icon,int max,out int index); void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string icon,int index);
  void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path,uint reserved); void Resolve(IntPtr window,uint flags); void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
 }
 static string TargetOf(string link){
  var o=new LinkObject(); try { ((IPersistFile)o).Load(link,0); var s=new StringBuilder(1024); ((IShellLinkW)o).GetPath(s,s.Capacity,IntPtr.Zero,4); return s.ToString(); } finally { Marshal.FinalReleaseComObject(o); }
 }
 static bool Ours(string link,string dir){
  try { return File.Exists(link)&&Norm(Real(Path.GetDirectoryName(TargetOf(link)))).Equals(Norm(Real(dir)),StringComparison.OrdinalIgnoreCase); } catch { return false; }
 }
 static bool Dead(string link){ try { string t=TargetOf(link); return (Path.GetFileName(t).Equals("Tandem.exe",StringComparison.OrdinalIgnoreCase)||Path.GetFileName(t).Equals("Orbitry.exe",StringComparison.OrdinalIgnoreCase))&&!File.Exists(t); } catch { return false; } }
 static bool Previous(string link,string previous){
  return previous!=null&&Ours(link,previous)&&Path.GetFileName(TargetOf(link)).Equals("Tandem.exe",StringComparison.OrdinalIgnoreCase);
 }
 static void Shortcut(string dir,string folder,string previous=null) {
  Directory.CreateDirectory(folder);
  string link=Path.Combine(folder,"Tandem.lnk"),exe=Path.Combine(dir,"Tandem.exe");
  if(File.Exists(link)&&!Ours(link,dir)&&!Dead(link)&&!Previous(link,previous)) throw new IOException("Kept existing shortcut "+link);
  var o=new LinkObject();
  try { var s=(IShellLinkW)o; s.SetPath(exe); s.SetWorkingDirectory(dir); s.SetIconLocation(exe,0); s.SetDescription("Tandem"); ((IPersistFile)o).Save(link,true); }
  finally { Marshal.FinalReleaseComObject(o); }
  if(!File.Exists(link)) throw new IOException("Windows did not keep the shortcut.");
  Record("Shortcut "+link);
 }
 static string linksIn; // Test installs put their shortcuts here instead.
 static string Place(string name,Environment.SpecialFolder real){ return Path.Combine(linksIn==null?Environment.GetFolderPath(real):Path.Combine(linksIn,name),"Tandem.lnk"); }
 // Orbitry shortcuts go only after their replacements are in place.
 static string OldName(string link){ return Path.Combine(Path.GetDirectoryName(link),"Orbitry.lnk"); }
 static string StartLink(){ return Place("Start",Environment.SpecialFolder.Programs); }
 static string DeskLink(){ return Place("Desktop",Environment.SpecialFolder.DesktopDirectory); }
 static string[] Links(){ return new[]{ StartLink(), DeskLink() }; }
 // A virus scanner can hold a new file for a moment. Try for ten seconds before giving up.
 static void Patient(Action a){ for(int i=0;;i++) try { a(); return; } catch(Exception ex){ if(i>=25||!(ex is IOException||ex is UnauthorizedAccessException)) throw; System.Threading.Thread.Sleep(400); } }
 static bool IsLink(string p){ return (File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0; }
 // Deletes what is in this folder. A link to another folder only goes away itself: the files behind it are not Tandem's.
 static void Clear(string dir,string keep){
  foreach(var f in Directory.GetFiles(dir)) if(!f.Equals(keep,StringComparison.OrdinalIgnoreCase)) try { if(!IsLink(f)) File.SetAttributes(f,FileAttributes.Normal); File.Delete(f); } catch {}
  foreach(var d in Directory.GetDirectories(dir)) try { if(!IsLink(d)) Clear(d,keep); Directory.Delete(d); } catch {}
 }
 // What Tandem itself keeps inside board, besides the folders it brings. Any other folder there is yours.
 static readonly string[] Data={"attachment-cache","canvas","chats","checkpoints","display-profile","edge-profile","fonts","harness","icon","kept-pictures","local-chats","memory","omp-versions","rooms","skills","speech","wall-cache","webview-data"};
 static readonly string[] Own={"",".json",".jsonl",".txt",".log",".tmp",".bak",".mjs",".cjs",".js",".css",".html",".ps1",".cfg",".dat",".old",".lock"};
 // board and core: everything but folders that Tandem did not bring or make. true: such a folder is there.
 static bool ClearOurs(string dir,string keep,System.Collections.Generic.HashSet<string> ours){
  bool yours=false;
  foreach(var d in Directory.GetDirectories(dir)){
   if(!ours.Contains(Path.GetFileName(dir)+"\\"+Path.GetFileName(d))&&!IsLink(d)&&Directory.EnumerateFiles(d,"*",SearchOption.AllDirectories).Any()){ yours=true; continue; }
   try { if(!IsLink(d)) Clear(d,keep); Directory.Delete(d); } catch {}
  }
  foreach(var f in Directory.GetFiles(dir)) if(!f.Equals(keep,StringComparison.OrdinalIgnoreCase)){
   // A document somebody saved here is not Tandem's: Tandem keeps its own things in the kinds of files below.
   if(!ours.Contains(Path.GetFileName(dir)+"\\"+Path.GetFileName(f))&&!Own.Contains(Path.GetExtension(f).ToLowerInvariant())){ yours=true; continue; }
   try { if(!IsLink(f)) File.SetAttributes(f,FileAttributes.Normal); File.Delete(f); } catch {}
  }
  return yours;
 }
 // Folders left empty, deepest first, never through a link.
 static void Tidy(string dir){ foreach(var d in Directory.GetDirectories(dir)) try { if(IsLink(d)) continue; Tidy(d); if(!Directory.EnumerateFileSystemEntries(d).Any()) Directory.Delete(d); } catch {} }
 // One step failing must not take the others with it.
 static bool Try(string what,Action a){ try { a(); return true; } catch(Exception ex){ Record(what+" failed: "+ex.Message); return false; } }

 // Everything running from this folder. Its local model lives elsewhere, but closes with Tandem.exe (AgentBoard.StartBackend).
 // Never look for llama-server by name: it may belong to another copy of Tandem.
 // The folder can have a second name (a link such as D:\Tandem), so both sides are compared by where they really are.
 [System.Runtime.InteropServices.DllImport("kernel32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode,SetLastError=true)] static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFile(string name,uint access,uint share,IntPtr security,uint how,uint flags,IntPtr like);
 [System.Runtime.InteropServices.DllImport("kernel32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode,SetLastError=true)] static extern uint GetFinalPathNameByHandle(Microsoft.Win32.SafeHandles.SafeFileHandle h,System.Text.StringBuilder to,uint size,uint flags);
 static string Real(string p){
  try { using(var h=CreateFile(p,0,7,IntPtr.Zero,3,0x02000000,IntPtr.Zero)){
   if(h.IsInvalid) return p; var b=new System.Text.StringBuilder(2048); uint n=GetFinalPathNameByHandle(h,b,2048,0); if(n==0||n>=2048) return p;
   string r=b.ToString(); return r.StartsWith(@"\\?\UNC\")?@"\\"+r.Substring(8):r.StartsWith(@"\\?\")?r.Substring(4):r; } } catch { return p; }
 }
 static Process[] Running(string dir){
  string self=Process.GetCurrentProcess().Id.ToString(), root=Norm(dir), real=Norm(Real(dir));
  return Process.GetProcesses().Where(p=>{
   try { if(p.Id.ToString()==self) return false; string f=p.MainModule.FileName;
    return f.StartsWith(root,StringComparison.OrdinalIgnoreCase)||Real(f).StartsWith(real,StringComparison.OrdinalIgnoreCase); }
   catch { return false; }
  }).ToArray();
 }
 static void Stop(Process[] list){
  foreach(var p in list){ try { p.Kill(); p.WaitForExit(5000); } catch {} }
  if(list.Length>0) System.Threading.Thread.Sleep(500);
 }
 static long SizeKb(string dir){ try { return new DirectoryInfo(dir).EnumerateFiles("*",SearchOption.AllDirectories).Sum(f=>f.Length)/1024; } catch { return 0; } }

 // Versions 1.5.0 through 1.6.2 shipped Orbitry filenames. Keep chats and settings.
 static readonly string[] OldFiles={ "Orbitry.exe",@"board\orbitry-tools.mjs",@"board\icon\orbitry.ico",@"board\icon\orbitry.png",@"board\icon\orbitry.svg",@"core\target\release\orbitry-core.exe","orbitry-scene.dll",@"orbitry-sync\sync.mjs" };
 static void RemoveOld(string dir){
  foreach(var f in OldFiles){ string p=Path.Combine(dir,f); if(File.Exists(p)) Try("Old file "+f,()=>File.Delete(p)); }
  string sync=Path.Combine(dir,"orbitry-sync"); if(Directory.Exists(sync)&&!Directory.EnumerateFileSystemEntries(sync).Any()) Try("Old folder",()=>Directory.Delete(sync));
 }
 // A pin on the taskbar keeps working: it now opens the new program.
 static void Pins(string dir,string previous){
  string at=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),@"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"), exe=Path.Combine(dir,"Tandem.exe");
  if(!Directory.Exists(at)) return;
  foreach(var l in Directory.GetFiles(at,"*.lnk")) if(Previous(l,previous)||(Ours(l,dir)&&Path.GetFileName(TargetOf(l)).Equals("Orbitry.exe",StringComparison.OrdinalIgnoreCase))) Try("Taskbar pin",()=>Point(l,dir,exe));
 }
 static void Point(string link,string dir,string exe){
  var o=new LinkObject(); try { ((IPersistFile)o).Load(link,2); var s=(IShellLinkW)o; s.SetPath(exe); s.SetWorkingDirectory(dir); s.SetDescription("Tandem"); s.SetIconLocation(exe,0); ((IPersistFile)o).Save(link,true); } finally { Marshal.FinalReleaseComObject(o); }
 }
 static bool Has(string dir){ return File.Exists(Path.Combine(dir,"Tandem.exe"))||File.Exists(Path.Combine(dir,"Orbitry.exe")); }
 static string Registered(string key){
  try { using(var r=Registry.CurrentUser.OpenSubKey(key)){ string d=r==null?null:r.GetValue("InstallLocation") as string; if(!string.IsNullOrEmpty(d)&&Path.IsPathRooted(d)&&Has(d)) return Path.GetFullPath(d).TrimEnd('\\'); } } catch {}
  return null;
 }
 // Orbitry can leave a pre-1.5 Tandem registration behind. Conversion removes the Orbitry key.
 static string Home(){
  string installed=Registered(OldKey)??Registered(Key);
  if(installed!=null) return installed;
  string programs=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs"),old=Path.Combine(programs,"Orbitry"),now=Path.Combine(programs,"Tandem");
  return Has(old)||(!Has(now)&&Directory.Exists(Path.Combine(old,@"board\chats")))?old:now;
 }
 static void DropOldKey(string dir){
  string d=Registered(OldKey);
  if(d==null||Norm(Real(d)).Equals(Norm(Real(dir)),StringComparison.OrdinalIgnoreCase)) Registry.CurrentUser.DeleteSubKeyTree(OldKey,false);
 }

 static void Register(string dir){
  string exe=Path.Combine(dir,"Tandem.exe");
  using(var k=Registry.CurrentUser.CreateSubKey(Key)){
   k.SetValue("DisplayName","Tandem");
   k.SetValue("DisplayIcon",exe+",0");
   k.SetValue("DisplayVersion",FileVersionInfo.GetVersionInfo(exe).FileVersion??"1.0");
   k.SetValue("Publisher","Tandem");
   k.SetValue("InstallLocation",dir);
   k.SetValue("InstallDate",DateTime.Now.ToString("yyyyMMdd"));
   k.SetValue("UninstallString","\""+Path.Combine(dir,"Uninstall.exe")+"\" --uninstall");
   k.SetValue("QuietUninstallString","\""+Path.Combine(dir,"Uninstall.exe")+"\" --uninstall --silent");
   k.SetValue("EstimatedSize",(int)Math.Min(int.MaxValue,SizeKb(dir)),RegistryValueKind.DWord);
   k.SetValue("NoModify",1,RegistryValueKind.DWord);
   k.SetValue("NoRepair",1,RegistryValueKind.DWord);
  }
 }

 // Tandem answers on this PC whether an AI is working. Versions before 1.7.12 do not say.
 static string port="47821";
 static bool Busy(string dir){
  // A PC under load can take a moment. No answer three times: nobody is there.
  for(int go=0;go<3;go++) try{
   var ask=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:"+port+"/ping");ask.Timeout=ask.ReadWriteTimeout=3000;ask.Proxy=null;
   using(var r=ask.GetResponse())using(var s=new StreamReader(r.GetResponseStream())){
    return s.ReadToEnd().Contains("\"busy\":true")&&(port!="47821"||Running(dir).Length>0); // The Tandem in this folder, not another one.
   }
  }catch(System.Net.WebException ex){ if(ex.Status!=System.Net.WebExceptionStatus.Timeout) return false; }catch{ return false; }
  return false;
 }
 // True when Tandem can be closed. While an AI is working the user chooses: wait, or cancel. A silent run never cuts it off.
 static bool Free(string dir){
  if(!Busy(dir)) return true;
  if(silent) return false;
  if(!agreed&&Ask("An AI is working in Tandem.\n\nThe update can wait and start by itself when it finishes. Keep using Tandem until then.","Cancel","Wait and update")=="Cancel") return false;
  Record("Waiting for working AIs");
  for(int calm=0;calm<4;calm=Busy(dir)?0:calm+1) System.Threading.Thread.Sleep(1000);
  return true;
 }
 static int Install(string dir,bool test,string here){
  string exe=Path.Combine(dir,"Tandem.exe");
  bool update=Directory.Exists(dir);
  if(update&&test){ Record("Existing folder preserved"); return 2; }
  if(update){
   var r=agreed&&Has(dir)?"Update":Ask(Has(dir)
     ?"Tandem is already installed. Update it to this version?\n\nYour chats and settings are kept. Tandem closes if it is open.\n\n"+dir
     :"Install Tandem into this folder? Chats and settings already there are kept.\n\n"+dir,
     File.Exists(exe)?new[]{"Cancel","Open without updating","Update"}:Has(dir)?new[]{"Cancel","Update"}:new[]{"Cancel","Install"});
   if(r=="Open without updating") return Launch(dir,exe);
   if(r=="Cancel"){ Record("Cancelled"); return 1; }
   if(!Free(dir)){ Record("An AI is working"); return 3; }
   if(Has(dir)) Stop(Running(dir)); // In a folder without Tandem the programs that run are somebody else's.
  }else if(!test&&Ask("Install Tandem for this Windows account?\n\n"+dir+"\n\nAdds Tandem to the Start menu, the desktop and Installed apps. Requires Windows 10 or 11 (x64) and Microsoft Edge WebView2.","Cancel","Install")=="Cancel"){ Record("Cancelled"); return 1; }

  Record("Extracting Tandem");
  using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
  using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
   var files=zip.Entries.Where(e=>e.Name.Length>0).Select(e=>e.FullName.Replace('/','\\')).ToList();
   if(update){
    // Replaces program files only; everything else in the folder (chats, settings, profiles) stays.
    // All of it is unpacked first, so a full disk is noticed before anything changes. A file that cannot be replaced puts the old ones back.
    string root=Norm(dir), stage=Path.Combine(dir,".tandem-update-"+Guid.NewGuid().ToString("N").Substring(0,8)), fresh=Path.Combine(stage,"new"), old=Path.Combine(stage,"old");
    bool known=Has(dir)||File.Exists(Path.Combine(dir,Manifest));
    foreach(var rel in files) if(!Path.GetFullPath(Path.Combine(dir,rel)).StartsWith(root,StringComparison.OrdinalIgnoreCase)) throw new IOException("Bad payload path "+rel);
    var done=new System.Collections.Generic.List<string>(); bool whole=false;
    try{
     zip.ExtractToDirectory(fresh);
     foreach(var rel in files){
      string target=Path.Combine(dir,rel), kept=Path.Combine(old,rel);
      Directory.CreateDirectory(Path.GetDirectoryName(target)); Directory.CreateDirectory(Path.GetDirectoryName(kept));
      if(File.Exists(target)) Patient(()=>File.Move(target,kept));
      done.Add(rel); Patient(()=>File.Move(Path.Combine(fresh,rel),target));
     }
     whole=true;
    }catch{
     for(int i=done.Count-1;i>=0;i--){ string target=Path.Combine(dir,done[i]), kept=Path.Combine(old,done[i]);
      Try("Putting back "+done[i],()=>{ Patient(()=>{ if(File.Exists(target)) File.Delete(target); }); if(File.Exists(kept)) Patient(()=>File.Move(kept,target)); }); }
     throw;
    }finally{
     // Files that were in the way in a folder without Tandem are yours, so they are kept.
     bool yours=whole&&!known&&Directory.Exists(old)&&Directory.EnumerateFiles(old,"*",SearchOption.AllDirectories).Any();
     bool safe=!yours||Try("Keeping your files",()=>Patient(()=>Directory.Move(old,Path.Combine(dir,"files-before-tandem-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")))));
     if(!safe) Record("Your files from before are in "+old);
     if(safe&&Directory.Exists(stage)&&(!Directory.Exists(old)||whole||!Directory.EnumerateFiles(old,"*",SearchOption.AllDirectories).Any())) try { Clear(stage,""); Directory.Delete(stage); } catch {}
    }
   }else{
    string temp=dir+".install-"+Guid.NewGuid().ToString("N");
    try{
     zip.ExtractToDirectory(temp);
     Directory.CreateDirectory(Path.GetDirectoryName(dir));
     Patient(()=>Directory.Move(temp,dir));
    }catch{ try { if(Directory.Exists(temp)){ Clear(temp,""); Directory.Delete(temp); } } catch {} throw; } // A full disk is not left even fuller.
   }
   if(!test) Try("File list",()=>File.WriteAllLines(Path.Combine(dir,Manifest),files));
  }
  Record("Installed");
  string warning="";
  if(test) Shortcut(dir,here);
  else{
   string previous=linksIn==null?Registered(Key):null;
   if(previous!=null&&Norm(previous).Equals(Norm(dir),StringComparison.OrdinalIgnoreCase)) previous=null;
   bool start=Try("Start menu",()=>Shortcut(dir,Path.GetDirectoryName(StartLink()),previous)),desk=Try("Desktop shortcut",()=>Shortcut(dir,Path.GetDirectoryName(DeskLink()),previous));
   foreach(var l in Links()) if((l==StartLink()?start:desk)&&Ours(l,dir)&&(Ours(OldName(l),dir)||Dead(OldName(l)))) Try("Old shortcut",()=>File.Delete(OldName(l)));
   else if(Ours(OldName(l),dir)) Try("Old shortcut",()=>Point(OldName(l),dir,exe)); // Another program owns the name Tandem there: the old shortcut stays and opens the new program.
   if(linksIn==null) Try("Taskbar pins",()=>Pins(dir,previous));
   RemoveOld(dir);
   if(linksIn==null) Try("Installed apps",()=>{ Register(dir); DropOldKey(dir); });
   if(!start||!desk) warning="\nWindows did not allow "+(start?"the desktop shortcut":desk?"the Start menu entry":"the Start menu entry and the desktop shortcut")+". You can open Tandem.exe from the folder above.\n";
   else warning="\nFind it in the Start menu under All apps, or on your desktop.\n";
  }
  if(test||silent) return 0;
  if(!agreed&&Ask("Tandem "+(update?"updated":"installed")+" successfully.\n\n"+dir+"\n"+warning+"\nOpen Tandem now?","Close","Open Tandem")=="Close") return 0;
  return Launch(dir,exe);
 }

 static int Launch(string dir,string exe){
  Record("Opening Tandem");
  using(var app=Process.Start(new ProcessStartInfo(exe){WorkingDirectory=dir,UseShellExecute=false})){
   if(app.WaitForExit(3500)){
    Record("Launcher exited with code "+app.ExitCode);
    if(app.ExitCode!=0) throw new Exception("Tandem closed during startup. Exit code "+app.ExitCode);
   }else Record("Tandem running after launch");
  }
  return 0;
 }

 static int Uninstall(string dir,bool deleteData){
  if(!File.Exists(Path.Combine(dir,"Tandem.exe"))&&!File.Exists(Path.Combine(dir,Manifest))) throw new IOException("Tandem is not installed in "+dir);
  if(!silent){
   var r=Ask("Remove Tandem?\n\nIf you keep your chats and settings, a later install picks them up. \"Remove everything\" deletes the settings for good. Your chats and backups in Documents, your projects and downloaded local models stay.\n\n"+dir,"Cancel","Remove everything","Remove, keep my chats");
   if(r=="Cancel"){ Record("Uninstall cancelled"); return 1; }
   deleteData=r=="Remove everything";
  }
  Stop(Running(dir));
  foreach(var l in Links().Concat(Links().Select(OldName))) if(Ours(l,dir)) try { File.Delete(l); } catch {}
  if(linksIn==null) try { Registry.CurrentUser.DeleteSubKeyTree(Key,false); } catch {}
  string self=Process.GetCurrentProcess().MainModule.FileName, root=Norm(dir);
  bool left=false; // Files that are not Tandem's.
  if(deleteData){
   // Only what Tandem brought or made. Before 1.8.9 a first chat could work in this folder, so there may be projects of yours.
   string listed=Path.Combine(dir,Manifest);
   var mine=new System.Collections.Generic.HashSet<string>(new[]{"board","core","tandem-sync","orbitry-sync","board.cfg","session.txt","codex-thread.txt","commands.log","notes.txt","status.txt",Manifest,"Tandem.exe","Orbitry.exe","node.exe","orbitry-scene.dll"},StringComparer.OrdinalIgnoreCase);
   // The names count only in the folder they belong to: a project of yours in core\memory is not board\memory.
   var inside=new System.Collections.Generic.HashSet<string>(Data.Select(x=>"board\\"+x),StringComparer.OrdinalIgnoreCase);
   if(File.Exists(listed)) foreach(var rel in File.ReadAllLines(listed)){ var p=rel.Split('\\'); mine.Add(p[0]); if(p.Length>1) inside.Add(p[0]+"\\"+p[1]); }
   foreach(var d in Directory.GetDirectories(dir)) if(mine.Contains(Path.GetFileName(d))) try { if(!IsLink(d)&&ClearOurs(d,self,inside)){ left=true; continue; } Directory.Delete(d); } catch {}
   foreach(var f in Directory.GetFiles(dir)) if(mine.Contains(Path.GetFileName(f))&&!f.Equals(self,StringComparison.OrdinalIgnoreCase)) try { if(!IsLink(f)) File.SetAttributes(f,FileAttributes.Normal); File.Delete(f); } catch {}
   left|=Directory.EnumerateFileSystemEntries(dir).Any(x=>!x.Equals(self,StringComparison.OrdinalIgnoreCase)&&!mine.Contains(Path.GetFileName(x)));
   // Local agent settings live beside the models folder (server.mjs); the models themselves stay.
   if(linksIn==null) foreach(var name in new[]{"Tandem","Orbitry"}){ string shared=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),name);
    if(Directory.Exists(shared)) foreach(var f in Directory.GetFiles(shared,"local-agent-*.json")) try { File.Delete(f); } catch {}
   }
  }else{
   string list=Path.Combine(dir,Manifest);
   var files=File.Exists(list)?File.ReadAllLines(list):new string[0];
   foreach(var rel in files){
    string f=Path.GetFullPath(Path.Combine(dir,rel));
    if(f.StartsWith(root,StringComparison.OrdinalIgnoreCase)&&!f.Equals(self,StringComparison.OrdinalIgnoreCase)) try { File.Delete(f); } catch {}
   }
   try { File.Delete(list); } catch {}
  }
  if(!deleteData) Tidy(dir);
  Record("Uninstalled"+(deleteData?" with data":", data kept"));
  // This program cannot delete itself while running: a hidden cmd finishes after it exits.
  string selfIn=self.StartsWith(root,StringComparison.OrdinalIgnoreCase)?"del /f /q \""+self+"\" & ":"";
  if(!silent) Ask("Tandem was removed."+(deleteData?left?"\n\nFiles that are not Tandem's are still in\n"+dir:"":"\n\nYour settings are still in\n"+dir+"\n\nYour chats are in Documents, in the folder \"Tandem chats\"."),"OK");
  Process.Start(new ProcessStartInfo("cmd.exe","/c ping -n 3 127.0.0.1 >nul & "+selfIn+"rmdir \""+dir.TrimEnd('\\')+"\" 2>nul"){CreateNoWindow=true,UseShellExecute=false,WindowStyle=ProcessWindowStyle.Hidden});
  return 0;
 }

 [STAThread] static int Main(string[] args) {
  SetProcessDPIAware(); Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
  bool test=args.Contains("--verify"), remove=args.Contains("--uninstall");
  silent=args.Contains("--silent"); agreed=args.Contains("--update"); linksIn=Arg(args,"--links"); port=Arg(args,"--port")??port;
  string stage=remove?"Uninstalling":"Starting setup";
  try {
   string here=AppDomain.CurrentDomain.BaseDirectory;
   log=Path.Combine(test?here:Path.GetTempPath(),"TandemSetup.log");
   Record(stage);
   string dir=Arg(args,"--dir");
   if(dir!=null) dir=Path.GetFullPath(dir).TrimEnd('\\');
   else if(test) dir=Path.Combine(here,"Verify");
   else if(remove&&Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")==null) dir=here.TrimEnd('\\');
   else dir=Home();
   if(remove) return Uninstall(dir,args.Contains("--delete-data"));
   if(Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")==null) throw new IOException("This is the uninstaller. Run TandemSetup.exe to install.");
   return Install(dir,test,here);
  }catch(Exception ex){
   Record(stage+" failed: "+ex.Message);
   if(!test) Ask(stage+" failed.\n\n"+ex.Message+"\n\nSetup log: "+log,"OK");
   return 2;
  }
 }
}
