# Windows 桌面版

运行发布附件 `Aquarium-windows-x64.exe` 即可启动。需要 Windows x64 和 Microsoft Edge WebView2 Runtime。首次运行将内置页面和运行库解包到当前用户的 LocalAppData 下。

桌面版通过 WebView2 运行 Three.js，保留页面中的相机、设置、演示和交互。EXE 未进行代码签名，Windows 可能提示未知发布者。

## 构建

在 Windows 上安装 Node.js 和 .NET Framework 4.x 后，在项目根目录执行 `npm run build` 和 `node scripts/build-exe.mjs`。首次构建从 NuGet 下载 Microsoft WebView2 SDK。生成文件位于 `desktop/dist/Aquarium.exe`。
