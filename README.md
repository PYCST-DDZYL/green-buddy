<h1 align="center">ATG plugin · 奥特钢</h1>

<p align="center">住在桌面上的绿色小人「奥特钢」，陪你的 AI 编程助手一起干活。<br>它是橙色桌宠<a href="https://github.com/PYCST-DDZYL/DA-plugin">奥德刚（DA plugin）</a>的绿色兄弟，两个可以同时装、同时开。</p>

<p align="center">
  <a href="README.md"><img alt="简体中文" src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-12946e?style=for-the-badge"></a>
  <a href="README.en.md"><img alt="English" src="https://img.shields.io/badge/English-555?style=for-the-badge"></a>
  <a href="README.es.md"><img alt="Español" src="https://img.shields.io/badge/Espa%C3%B1ol-555?style=for-the-badge"></a>
</p>

<p align="center">
  <img src="docs/wobble.webp" width="220" alt="AI 越忙，奥特钢晃得越猛">
  <img src="docs/knock.webp" width="220" alt="AI 等你点允许时，它敲屏幕">
  <img src="docs/sleep.webp" width="220" alt="等太久，它就睡着了">
</p>
<p align="center"><sub>AI 越忙，奥特钢晃得越猛 · AI 等你点允许时，它敲屏幕 · 等太久，它就睡着了</sub></p>

---

## 它会干嘛

- AI 越忙，它晃得越厉害（闲着、慢晃、中晃、快晃、狂晃五档）；做完了会庆祝
- AI 等你点允许时，它敲屏幕；等久了原地弹跳，再久就睡着
- 闲着时偶尔东张西望、眨眼、哼小曲、吹泡泡糖、打个盹
- 点它一下，它会有反应
- 在哪个软件里叫它，它就只跟哪个软件的那个对话，别的软件干活它不动；想换就在别处再叫它一次

## 怎么叫它出来

| 在哪里 | 输入 |
| --- | --- |
| Claude Code | `/atg` |
| Codex | `$ATG` |
| DeepSeek Harness | `/atg` |
| Antigravity | `/atg`，在弹出的菜单里选 atg，再回车发送；第一次会问要不要允许，选「总是允许」以后就不问了 |

第一次叫要下载约 100 MB，等一两分钟。不叫它，它不会自己冒出来。

## 显示方式

右键 →「显示方式」→「在所有软件里都显示」：

- **开着**（默认）：在任何软件界面都显示
- **关着**：只在编程智能体（Claude Code、Codex、DeepSeek Harness、Antigravity）在最前面时出现

## 安装（Claude Code）

把这段话发给 Claude Code：

```
帮我安装这个 Claude Code 插件：https://github.com/PYCST-DDZYL/green-buddy
依次运行：
claude plugin marketplace add PYCST-DDZYL/green-buddy
claude plugin install atg-plugin@atg-plugin
（找不到 claude 命令就用环境变量 CLAUDE_CODE_EXECPATH 指向的程序代替）
```

装完开一个新对话，输入 `/atg` 叫它出来。

## 安装（Codex）

在 ChatGPT 应用里切到 **Codex**（不是聊天或 Work），把这段话发过去：

```
帮我安装这个 Codex 插件：https://github.com/PYCST-DDZYL/green-buddy
依次运行（被沙盒拦住就申请在沙盒外运行）：
codex plugin marketplace add PYCST-DDZYL/green-buddy
codex plugin add atg-plugin@atg-plugin
最后在沙盒外运行一次插件里的 codex/start.ps1（用 powershell -ExecutionPolicy Bypass -File 运行；
macOS / Linux 是 codex/start.sh），
它会下载奥特钢需要的东西（约 100 MB）并把奥特钢叫出来
全部做完后告诉我：以后输入 $ATG 就能叫它
```

装好后输入 `$ATG` 叫它出来。建议再信任一下它的 hooks（不信任也能用）：桌面版在插件页面打开 ATG plugin，Hooks 一栏点「全部信任」；命令行版输入 `/hooks`。

## 安装（DeepSeek Harness）

在 DeepSeek Harness 桌面版里把这段话发过去：

```
帮我安装这个插件：https://github.com/PYCST-DDZYL/green-buddy
用 plugin_manager 的 install_bundle，target 填 github:PYCST-DDZYL/green-buddy
```

装好后开一个新对话，输入 `/atg` 叫它出来。也可以在「插件」→「添加插件」里填 `github:PYCST-DDZYL/green-buddy` 自己装。

## 安装（Antigravity）

在 Antigravity（桌面版或 agy 命令行）里把这段话发过去：

```
帮我安装这个 Antigravity 插件：https://github.com/PYCST-DDZYL/green-buddy
用 git clone 把它下载到 ~/.gemini/config/plugins/atg-plugin（Windows 是 %USERPROFILE%\.gemini\config\plugins\atg-plugin；已经有了就在里面 git pull）
然后运行一次它里面的 antigravity/install.ps1（用 powershell -ExecutionPolicy Bypass -File 运行；macOS / Linux 是 sh antigravity/install.sh）
```

装好后开一个新对话，输入 `/atg` 叫它出来。

## 其他

拖动：按住拖 · 大小：滚轮 · 设置：右键 · 找不到它：再叫一次，它会跳到鼠标所在的屏幕

Windows 上实测过；macOS / Linux 用的是和奥德刚同一套代码，应该能用，但奥特钢本身还没在那两个系统上试过。

出问题时：奥特钢每次退出的原因记在 `%USERPROFILE%\.atg-plugin\atg.log`（macOS / Linux 是 `~/.atg-plugin/atg.log`），提 issue 时附上它。

## 想改它的样子（Live2D）

奥特钢的 Live2D 工程原件都在 [`live2d/`](live2d/)：`aotegang.cmo3`（Cubism Editor 工程，贴图嵌在里面）和 `aotegang.psd`（分层原画）。
用 Live2D Cubism Editor 打开就能改，改完导出 moc3 放回 `app/model/`，步骤见 [live2d/README.md](live2d/README.md)。随便改、随便用。

## 来源与许可

- 代码来自 [奥德刚（DA plugin）](https://github.com/PYCST-DDZYL/DA-plugin)，GPL-3.0。
- 模型骨架（网格、变形器、物理）照着 Xnmk029 开源的「刚的门」做：[Xnmk029/L2D_library](https://github.com/Xnmk029/L2D_library)，GPL-3.0。
- 整个仓库按 GPL-3.0 开源（见 [LICENSE](LICENSE)）：可以自由使用、修改、再分发，改过再发布时也请保持开源。
- Live2D Cubism Core 不在仓库里，第一次运行时从 Live2D 官网下载，受 Live2D 自己的许可约束。

