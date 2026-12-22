import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const run=(exe,args)=>execFileSync(exe,args,{stdio:'inherit'});
const sdk=resolve('desktop/sdk');
mkdirSync(sdk,{recursive:true});
if(!existsSync(sdk+'/lib/net462/Microsoft.Web.WebView2.Core.dll')){
 const pkg=resolve('desktop/webview2.nupkg');
 run('curl.exe',['-L','--fail','https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg','-o',pkg]);
 run('tar',['-xf',pkg,'-C',sdk]);
}
mkdirSync('desktop/dist',{recursive:true});
const net='C:/Windows/Microsoft.NET/Framework64/v4.0.30319';
const core='desktop\\sdk\\lib\\net462\\Microsoft.Web.WebView2.Core.dll';
const forms='desktop\\sdk\\lib\\net462\\Microsoft.Web.WebView2.WinForms.dll';
run(net+'/csc.exe',['/nologo','/target:winexe','/platform:x64','/optimize+',
 '/out:desktop\\dist\\Aquarium.exe','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll',
 '/reference:'+core,'/reference:'+forms,'/resource:Aquarium.html,aquarium.html',
 '/resource:'+core+',core.dll','/resource:'+forms+',forms.dll',
 '/resource:desktop\\sdk\\runtimes\\win-x64\\native\\WebView2Loader.dll,loader.dll','desktop\\Aquarium.cs']);
