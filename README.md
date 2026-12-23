<p align="center">
  <img src="src/ui/icon.png" width="100" height="100" alt="仙尊管理器">
</p>

<h1 align="center">仙尊管理器</h1>

<p align="center">在本地整理、试听和预览图片、音频与视频，把选中的原文件一起带进创作工具。</p>

<p align="center">
  <a href="https://github.com/CLBF5201314/xianzun-manager/releases/download/v1.2.0/XianzunManager-Setup-1.2.0-x64.exe"><strong>下载 Windows x64 安装包</strong></a>　·　
  <a href="https://github.com/CLBF5201314/xianzun-manager/releases/latest">最新版本</a>　·　
  <a href="LICENSE">MIT 许可证</a>
</p>

![批量勾选不同类型的素材](docs/batch.png)

## 安装与更新

- **首次安装**　下载并运行 `XianzunManager-Setup-1.2.0-x64.exe`。安装包暂未进行 Windows 代码签名，系统可能显示“未知发布者”。请从本仓库的 Releases 下载安装包。
- **从旧渠道升级**　1.1.0 及更早版本需手动运行一次此安装包。先退出旧程序，选择原来的安装范围和位置。新版本沿用安装标识和数据目录，保留素材库、收藏、最近使用和偏好设置。
- **后续更新**　点右上角的「软件更新」→「检查更新」。找到新版后，可依次选择「下载更新」和「重启并安装」。默认在启动约 14 秒后及每 6 小时自动检查一次，可在设置里关闭。无需手动下载 `latest.yml` 和 `.blockmap`。
- **隐私**　无需登录。索引、缩略图、兼容预览和素材管理都在本机完成。检查更新会连接 GitHub，素材文件和素材库记录不会随版本检查上传。

## 从建库到拖出素材

1. 点「添加素材库」或把文件夹拖入窗口，在管理页确认后点「保存」。添加目录只建立索引，移除素材库保留磁盘文件。「素材导入」会向选定目录复制文件，重名时自动加序号。
2. 用顶部分类、搜索框或目录树缩小范围。目录栏支持顶部、左侧和右侧三种位置。支持 139 种文件扩展名，具体清单见「偏好设置」。
3. 音频可在卡片里直接试听，切换曲目会暂停上一首。拖动播放进度或音量时可以把指针滑出控制条。视频点播放键打开播放器，图片点放大按钮查看大图。
4. **只取一个文件**　单击封面或文件名复制，在目标应用按 Ctrl + V。也可以按住封面或名称直接拖出。单张常用图片同时提供文件和位图，动图需拖出原件才能保留动画。
5. **一次取多个文件**　点「批量选择」，勾选卡片左上角或点击卡片画面、名称。可跨分类、目录和搜索结果继续选择。拖动任意已选卡片或上方的「已选 N 项」，一次拖出整组。也可以点「复制所选」或按 Ctrl + C 后粘贴到目标窗口。
6. 「全选当前」只作用于当前列表，「清空」取消所有勾选，「完成」或 Esc 退出批量选择。这些操作都不会删除原件。选择仅在本窗口有效。批量复制一次最多 4,096 个文件。

目标程序需要支持文件粘贴或多文件拖放。剪辑软件可能直接引用原路径，工程仍在使用时请保留素材位置。**右键「移到回收站」会操作真实文件**，请核对确认框里的路径。清空最近记录、取消收藏和取消勾选只改变列表状态。

## 常用操作

| 快捷键 | 功能 |
| --- | --- |
| Ctrl + 单击、Shift + 单击 | 加选、连续选择 |
| Ctrl + A、Ctrl + C | 全选当前结果、复制已选文件 |
| 空格、← / →、Esc | 预览、切换、退出 |
| D、F、F2 | 收藏、在资源管理器定位、重命名 |
| Ctrl + Shift + C | 复制当前文件路径 |
| Ctrl + F、Ctrl + 滚轮 | 搜索、调整卡片大小 |
| F5、Ctrl + F5 | 刷新、清除预览缓存并刷新 |
| Alt + K | 快速显示或隐藏管理器 |

## 数据和兼容性

配置文件位于 `%APPDATA%\xianzun-manager\library.json`，缩略图及转码预览缓存位于同目录的 `thumbnails`。建议退出程序后再备份配置，素材原件需另外备份。部分 RAW、受保护音频及专业编码可能需要外部软件打开。程序用独立 FFmpeg 进程在本地生成兼容预览，拖出和复制始终使用原文件。

## 开发和验证

Windows x64 上使用 Node.js 24 或 26、npm 和 .NET Framework 4.x，按锁文件安装依赖。首次安装或打包需要联网下载构建依赖。

```powershell
npm.cmd ci
npm.cmd run build:helper
npm.cmd test
npm.cmd run test:electron
npm.cmd start
```

`test:electron` 使用独立测试库、静音媒体和隐藏的 Electron 测试窗口，模拟回收站并截获拖出请求，不操作用户的素材或剪贴板。可通过 `npm.cmd run test:ui` 复核不同窗口尺寸、外观、目录布局和混选交互。该测试使用 Playwright 和本机 Chromium 浏览器，可通过 `PREVIEW_PLAYWRIGHT` 与 `PREVIEW_CHROME` 指定模块和浏览器的绝对路径。

```powershell
npm.cmd run dist
npm.cmd run audit:dist
```

安装包、更新清单及对应的分块文件在 `release` 目录。正式发布请将同一构建的三个文件放到同一个 `v版本号` 的 GitHub Release 中。上传并校验完整后再发布。应用名称和 NSIS 安装 GUID 需要保持稳定。

## 许可

由 [CLBF5201314](https://github.com/CLBF5201314) 维护。项目代码采用 [MIT 许可证](LICENSE)。第三方组件各自按原许可证提供，包括 [Lucide](src/ui/icons.LICENSE)、Electron、Chromium、更新依赖及作为独立进程运行的 FFmpeg。FFmpeg 按 GPLv3 分发，安装目录 `resources/media` 包含许可、版本、构建配置与来源信息，另见 [FFmpeg 源码](https://ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz) 和 [Windows 构建来源](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1)。
