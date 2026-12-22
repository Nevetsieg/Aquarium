using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

class Program {
    [DllImport("kernel32", SetLastError=true)]
    static extern bool SetDllDirectory(string path);
    static string folder;
    static void Extract(string resource, string name) {
        string dest=Path.Combine(folder,name);
        using (Stream src=Assembly.GetExecutingAssembly().GetManifestResourceStream(resource)) {
            if(src==null) throw new Exception("Missing resource: "+resource);
            if(File.Exists(dest) && new FileInfo(dest).Length==src.Length) return;
            using(FileStream output=File.Create(dest)) src.CopyTo(output);
        }
    }
    [STAThread] static void Main() {
        try {
            folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Aquarium","runtime-1");
            Directory.CreateDirectory(folder);
            Extract("aquarium.html","Aquarium.html");
            Extract("core.dll","Microsoft.Web.WebView2.Core.dll");
            Extract("forms.dll","Microsoft.Web.WebView2.WinForms.dll");
            Extract("loader.dll","WebView2Loader.dll");
            SetDllDirectory(folder);
            AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs e) {
                string path=Path.Combine(folder,new AssemblyName(e.Name).Name+".dll");
                return File.Exists(path)?Assembly.LoadFrom(path):null;
            };
            RunWindow();
        } catch(Exception e) { MessageBox.Show(e.Message,"Aquarium",MessageBoxButtons.OK,MessageBoxIcon.Error); }
    }
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void RunWindow() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Form form=new Form();
        form.Text="Aquarium";
        form.WindowState=FormWindowState.Maximized;
        form.MinimumSize=new System.Drawing.Size(800,500);
        WebView2 web=new WebView2();
        web.Dock=DockStyle.Fill;
        form.Controls.Add(web);
        form.Shown += async delegate {
            try {
                await web.EnsureCoreWebView2Async();
                web.CoreWebView2.Navigate(new Uri(Path.Combine(folder,"Aquarium.html")).AbsoluteUri);
            } catch(Exception e) {
                MessageBox.Show("需要 Microsoft Edge WebView2 Runtime。\\n"+e.Message,"Aquarium");
                form.Close();
            }
        };
        Application.Run(form);
    }
}
