<p align="center">
  <img src="docs/icon.png" width="76" height="76" alt="仙尊管理器">
</p>

<h1 align="center">仙尊管理器</h1>

<p align="center">整理图片、试听音乐、预览视频，一次拖出多份素材。</p>

<p align="center">
  <a href="https://clbf5201314.github.io/xianzun-manager/"><strong>打开中文下载页，自动推荐适合这台电脑的版本</strong></a>
</p>

<p align="center">
  <a href="https://github.com/CLBF5201314/xianzun-manager/releases/latest/download/XianzunManager-Windows-x64.exe"><img src="docs/get-windows.svg" width="268" height="78" alt="下载最新版 · Windows 10 / 11 x64"></a>
  <a href="https://github.com/CLBF5201314/xianzun-manager/releases/latest/download/XianzunManager-Mac.dmg"><img src="docs/get-mac.svg" width="268" height="78" alt="下载最新版 · Mac M 系列和 Intel 通用"></a>
</p>

<p align="center">按电脑系统点一次，只需下载一个文件。两个按钮都指向最新正式版。</p>

## 安装与更新

- **Windows 10 / 11 64 位**　[下载 EXE](https://github.com/CLBF5201314/xianzun-manager/releases/latest/download/XianzunManager-Windows-x64.exe)，双击运行。安装包尚未进行 Windows 代码签名，系统可能显示“未知发布者”。请核对下载来源。
- **苹果电脑**　[下载 Mac 通用版 DMG](https://github.com/CLBF5201314/xianzun-manager/releases/latest/download/XianzunManager-Mac.dmg)，打开后将「仙尊管理器」拖入「应用程序」。支持 macOS 13 及以上版本，M 系列与 Intel 使用同一份安装包。尚无 Apple 开发者 ID 签名和公证，首次打开可能被系统拦截。请先核对来源，再查阅 [Apple 的安全打开说明](https://support.apple.com/zh-cn/102445)。
- **正在使用 Windows 1.2.0 或更高版本**　点右上角「软件更新」→「检查更新」→「下载更新」→「重启并安装」。1.1.0 及更早版本请先退出，再手动运行一次新安装包，选择原来的安装范围和位置。
- **以后有新版本**　启动时自动检查，此后每 6 小时再检查一次。开启「更新提醒」后，发现新版会自动弹出公告。关闭或跳过只对本次运行有效，完全退出再启动会重新提醒。最小化或隐藏到托盘仍算同一次运行。
- **静默更新**　在「偏好设置 → 软件更新」中开启，后台下载并校验。Windows 等你点「重启并安装」，Mac 等你点「打开安装包」并手动替换。Mac 下载遇到临时断线会自动重试，服务器支持续传时从中断处继续。如果同时关闭后台更新和提醒，只在手动检查时连接更新服务。
- **窗口与启动**　「开机自启动」默认关闭。可以设置启动后最小化、记住主窗口位置和大小、关闭时退出或隐藏、显示托盘或菜单栏图标。
- **快速收纳**　点击左上角「仙尊管理器」右边的上箭头，窗口会收成可拖动的置顶小横条。点下箭头可回到原来的窗口，保留浏览位置和已勾选的素材。
- **接着浏览**　文件夹、全部素材、我的收藏和最近使用会分别记住停留位置。切换素材类型、清空搜索或前进后退时，也能接着看。每个窗口单独记忆，收纳或最小化时保留，关闭窗口后清空。
- **关于我**　在「偏好设置」里查看开发者信息，点击头像看大图，点击微信号即可复制。赞助完全自愿，收款码可点击放大，所有功能都可免费使用。
- **隐私**　无需登录。索引、缩略图、兼容预览和素材管理都在本机完成。检查更新会连接 GitHub，素材文件和素材库记录不会随版本检查上传。

![深色模式下的音频卡片](docs/audio-dark.png)

## 大文件夹与共享素材库

在「管理素材库」里点「全部删除」，一次移除所有勾选启用的目录记录。未勾选的目录和网站快捷入口会保留。点「保存」才生效，保存前可撤销或取消。此操作不会删除本地或共享文件夹里的文件。

选择目录后点一次「保存」即可。程序会先保存路径，随后在后台读取目录。窗口底部显示进度，首批卡片就绪后即可使用。点「停止扫描」会保留已保存的目录，随后可点「重新扫描」或按 F5。共享目录变更通知取决于服务器支持，断线重连后可手动刷新。

列表只加载视口附近的卡片，播放中的音频仍会保留。网络素材的缩略图会在滚动停留后加载，网络音频按需读取。无法直接预览的专业格式可以从菜单打开系统应用。添加共享库只读取索引，导入、重命名或删除会直接影响共享文件，请先确认权限。

## 倍速播放

在「全部、图片、音频、视频」右边点「倍速播放」，从左到右选 1 倍、1.25 倍、1.5 倍或 2 倍。选中后会收起选项并用紫色显示当前倍速。所有窗口里的音频和视频预览同步生效，图片和原文件不变。

要单独调整某个素材，在卡片右下角点「… → 单独倍速」，也可以用播放器自带的速度菜单。该素材会保留自己的倍速，其他素材继续跟随全局。选择「跟随全局」即可取消单独设置。完全退出软件后，所有倍速恢复为 1 倍。

## 从建库到拖出素材

1. 点「添加素材库」或把文件夹拖入窗口，在管理页确认后点「保存」。添加目录只建立索引，移除素材库保留磁盘文件。「素材导入」会向选定目录复制文件，重名时自动加序号。
2. 用顶部分类、搜索框或目录树缩小范围。目录栏支持顶部、左侧和右侧三种位置。支持 139 种文件扩展名，具体清单见「偏好设置」。
3. 音频可在卡片里直接试听，切换曲目会暂停上一首。拖动播放进度或音量时可以把指针滑出控制条。视频点播放键打开播放器，图片点放大按钮查看大图。
4. **只取一个文件**　单击封面或文件名复制，在目标应用按 Ctrl + V。也可以按住封面或名称直接拖出。单张常用图片同时提供文件和位图，动图需拖出原件才能保留动画。
5. **一次取多个文件**　点「批量选择」，勾选卡片左上角或点击卡片画面、名称。可跨分类、目录和搜索结果继续选择。拖动任意已选卡片或上方的「已选 N 项」，一次拖出整组。也可以点「复制所选」或按 Ctrl + C 后粘贴到目标窗口。
6. 「全选当前」只作用于当前列表，「清空」取消所有勾选，「完成」或 Esc 退出批量选择。这些操作都不会删除原件。选择仅在本窗口有效。批量复制一次最多 4,096 个文件。

![跨分类勾选和拖出素材](docs/batch.png)

目标程序需要支持文件粘贴或多文件拖放。剪辑软件可能直接引用原路径，工程仍在使用时请保留素材位置。**右键「移到回收站」会操作真实文件**，请核对确认框里的路径。清空最近记录、取消收藏和取消勾选只改变列表状态。

## 常用操作

在顶部搜索框、左侧文件夹搜索框、重命名和网址等输入框中点右键，可使用剪切、复制、粘贴、删除、全选、撤销和重做。菜单会根据当前选区启用可用操作。这里的「删除」只删除选中的文字。

Mac 上将 Ctrl 换成 ⌘，Alt 换成 ⌥。刷新还可使用 ⌘ + R。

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

配置和缓存保存在本机的应用数据目录。Windows 配置文件通常位于 `%APPDATA%\xianzun-manager\library.json`，Mac 位于用户的 `~/Library/Application Support/` 下。建议退出后备份 `library.json`，素材原件需另外备份。部分 RAW、受保护音频及专业编码可能需要外部软件打开。程序使用独立 FFmpeg 进程生成兼容预览，拖出和复制始终使用原文件。

## 开发和验证

Windows x64 上使用 Node.js 24 或 26、npm 和 .NET Framework 4.x，按锁文件安装依赖。首次安装或打包需要联网下载构建依赖。

```powershell
npm.cmd ci
npm.cmd run build:helper
npm.cmd test
npm.cmd run test:electron
npm.cmd start
```

`test:electron` 使用独立测试库、静音媒体和隐藏的 Electron 测试窗口，模拟回收站并截获拖出请求，不操作用户的素材或剪贴板。可通过 `npm.cmd run test:ui` 复核不同窗口尺寸、外观、目录布局、混选交互和 Mac 版快捷键。界面测试使用模拟的平台信息、Playwright 和本机 Chromium 浏览器，可通过 `PREVIEW_PLAYWRIGHT` 与 `PREVIEW_CHROME` 指定模块和浏览器的绝对路径。

```powershell
npm.cmd run dist
npm.cmd run audit:dist
```

Mac 构建需在装有 Xcode 命令行工具的 macOS 上执行 `npm ci`、`npm run dist:mac`、`npm run test:mac` 和 `node tools/mac/verify.cjs`。仓库的「制作并验证 Mac 通用安装包」工作流仅手动触发。先在一台 Mac 上构建和测试，再用另一种芯片验证同一份 DMG。当前采用本地临时签名。

发布方式见 [维护者发布清单](docs/release.md)。需要降级时可访问 [历史版本](https://github.com/CLBF5201314/xianzun-manager/releases)。

## 许可

由 [CLBF5201314](https://github.com/CLBF5201314) 维护。项目代码采用 [MIT 许可证](LICENSE)。第三方组件各自按原许可证提供，包括 [Lucide](src/ui/icons.LICENSE)、Electron、Chromium、更新依赖及作为独立进程运行的 FFmpeg。FFmpeg 的许可证与构建来源随安装包提供，Windows 见 `resources/media`，Mac 见应用包内的 `Contents/Resources/media`。另见 [FFmpeg 源码](https://ffmpeg.org/releases/) 和 [各平台构建来源](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1)。
