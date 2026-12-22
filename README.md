# 潮汐 · Three.js 海水缸

实时渲染的珊瑚礁水族缸，可以观察水母、鱼群和随水流摆动的海葵，也可以投喂、跟拍和导出演示。

## 下载

- **Windows x64** · 在发布页下载 `Aquarium-windows-x64.exe` 并双击运行，需要 WebView2 Runtime。[Windows 发布页](https://github.com/Nevetsieg/Aquarium/releases/tag/v1.0.0-windows)
- **离线网页版** · 下载仓库 ZIP，解压后用 Chrome 或 Edge 打开 `Aquarium.html`，需要 WebGL 2。[下载源码 ZIP](https://github.com/Nevetsieg/Aquarium/archive/refs/heads/main.zip)

私有仓库的下载入口需要登录有访问权限的 GitHub 账号。

## 操作

- 左键拖动旋转，中键拖动平移，滚轮缩放。
- 单击设置焦点或惊扰生物，双击跟拍，右键投喂。
- 右下角可切换灯光、播放演示、导出 MP4 和调整画质。

## 开发

运行 `npm ci` 安装依赖，使用 `npm run build` 生成离线 HTML。项目另附独立 GLB 模型和 Windows 打包脚本。

[模型目录](models/) · [Windows 构建说明](desktop/README.md)
