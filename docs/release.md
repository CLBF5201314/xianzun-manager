# 仙尊管理器发布清单

公众下载页和仓库首页使用固定的文件名。每次发版都要保留两个系统的下载入口，版本号写在 GitHub 标签、程序和更新清单中。

## 第一步 · 核对版本

- 只在本项目的源码仓库操作。确认当前分支、远端、待发布提交和仓库所有者。
- 将 `package.json` 和锁文件中的版本同步更新，填写中文发行说明。程序标识、安装 GUID、数据目录保持不变。
- 新版说明开头放 Windows 和 Mac 的直接下载链接。每条主要改动写在单独的列表项，便于软件内公告显示。
- 只提交项目源码、开源许可、文档和经过检查的示例图。真实素材、共享地址、个人配置和本地测试记录留在本机。

## 第二步 · 构建并验证

Windows 上依次执行下列命令。界面测试需要按仓库说明配置 Playwright 和 Chromium。

```powershell
npm.cmd ci
npm.cmd run build:helper
npm.cmd test
npm.cmd run test:ui
npm.cmd run test:electron
npm.cmd run dist
npm.cmd run audit:dist
```

在 GitHub 仓库的 Actions 中选择「制作并验证 Mac 通用安装包」，点击 Run workflow，选择同一提交所在的分支。该流程由维护者手动触发，只读仓库内容，生成临时构建产物。Apple 芯片和 Intel 两个测试都通过后，下载 Mac-universal 并解压，取出里面的 DMG。

如果另一种芯片的测试因排队超时，先在原记录中重试失败的任务。若需更换运行环境，重新手动运行工作流，构建顺序保持不变，填入原构建的运行编号和日志中 DMG 的 SHA-256。复验会取出原安装包，匹配校验值后再启动应用，无需重新打包。请在原产物的三天保留期内完成。Apple 芯片可用的标准环境包括 macOS 15、macOS 26 和 Xcode 27。

## 第三步 · 保存发布草稿

为这个提交创建以 v 开头的版本标签，例如 `v1.2.1`。先保存为草稿，并将下列四个文件上传到同一条 Release。

| 文件 | 用途 |
| --- | --- |
| `XianzunManager-Windows-x64.exe` | Windows 用户安装 |
| `XianzunManager-Mac.dmg` | Mac 用户安装 |
| `XianzunManager-Windows-x64.exe.blockmap` | Windows 分块校验 |
| `latest.yml` | Windows 软件内更新 |

对照本地检查四个文件的大小和 SHA-256，核对清单中的版本、文件名、文件大小和 SHA-512。选择正式发布并设为 Latest。保留旧标签及其附件，避免影响历史下载和差分更新。

## 第四步 · 核对用户实际入口

- 打开 [中文下载页](https://clbf5201314.github.io/xianzun-manager/) 和 [仓库首页](https://github.com/CLBF5201314/xianzun-manager)，分别确认两个按钮指向新版本。固定地址采用 [GitHub 最新发布附件链接](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases)。
- 从公开链接下载两个文件，核对发布包的 SHA-256。使用上一版的更新模块检查并下载，确认当前版本不会重复提示。
- Mac 通用版使用本地临时签名，安装需要用户确认替换。若日后接入 Apple 开发者 ID 和公证，需单独核验签名、公证票据和升级流程。
