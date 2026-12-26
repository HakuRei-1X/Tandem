// Compile the exact desktop sources with a test entry point. No installed app, account or service.
import {spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,copyFileSync} from 'node:fs';
import path from 'node:path';
const root=path.dirname(import.meta.dirname);
const folder=path.join(import.meta.dirname,'runs');
mkdirSync(folder,{recursive:true});
const run=mkdtempSync(path.join(folder,'mini-')),exe=path.join(run,'MiniTest.exe');
function launch(command,args){
  const result=spawnSync(command,args,{cwd:root,encoding:'utf8',windowsHide:true,timeout:60000});
  if(result.stdout)process.stdout.write(result.stdout);
  if(result.status!==0){
    console.error('FAIL Windows layout test',result.error?.message||result.stderr||result.status);
    process.exit(1);
  }
}
const compiler=path.join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe');
const web=['Microsoft.Web.WebView2.WinForms.dll','Microsoft.Web.WebView2.Core.dll'];
for(const f of web)copyFileSync(path.join(root,f),path.join(run,f));
const refs=['System.Web.Extensions.dll','WPF/UIAutomationClient.dll','WPF/UIAutomationTypes.dll','WPF/WindowsBase.dll','System.Windows.Forms.dll','System.Drawing.dll',...web];
launch(compiler,['/nologo','/codepage:65001','/target:exe','/platform:x64','/main:MiniUiTest','/out:'+exe,
  ...refs.map(f=>'/r:'+path.normalize(f)),'AgentBoard.cs','Notice.cs','Quiet.cs','PageView.cs','Wallpaper.cs','Workshop.cs','FrameSurface.cs','SceneWindow.cs','ComputerControl.cs','PopOut.cs',path.join('tests','MiniUiTest.cs')]);
launch(exe,[run]);
