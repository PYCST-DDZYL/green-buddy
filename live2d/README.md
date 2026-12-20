# 奥特钢的 Live2D 源文件

想改奥特钢的样子或动作，就用这里的文件。随便改、随便用（GPL-3.0，见仓库根目录的 LICENSE）。

| 文件 | 是什么 |
| --- | --- |
| `aotegang.cmo3` | Live2D Cubism Editor 工程：网格、变形器、参数、物理都在里面，贴图也嵌在里面，单独打开就能用 |
| `aotegang.psd` | 分层原画（1024 × 1024），想重画哪一层就改这里，再在 Cubism 里重新导入 |

## 改完怎么放回桌宠

1. 用 Live2D Cubism Editor 5.x 打开 `aotegang.cmo3`（免费版也能打开）。
2. 改完：文件 → 导出运行时文件 → 导出为 moc3 文件；导出设置保持默认（勾上「导出物理模拟设置文件」，输出目标 1/1 (2048 px)）。
3. 把导出的文件改名后放进 `app/model/`，覆盖原来的：
   - `xxx.moc3` → `buddy.moc3`
   - `xxx.physics3.json` → `buddy.physics3.json`
   - `xxx.cdi3.json` → `buddy.cdi3.json`
   - `xxx.2048/texture_00.png` → `buddy.2048/texture_00.png`
4. 再叫一次奥特钢（`/atg`），就是新的样子了。

桌宠只直接驱动头的角度（ParamAngleX / Y / Z）、眼睛、嘴、`Param9`（汗滴）和 `Param10`（吐舌），
身体的扭动和摇摆交给模型自己的物理。改模型时这些参数的 ID 别改，桌宠就能照常驱动。

## 来源

奥特钢的骨架（网格、变形器、物理）照着 Xnmk029 开源的「刚的门」Live2D 模型做的：
https://github.com/Xnmk029/L2D_library （GPL-3.0）。贴图是在那个结构上重新画的绿色小人。

---

**English.** `aotegang.cmo3` is the Cubism Editor project (textures embedded), `aotegang.psd` the layered artwork.
Edit, export as moc3 (default settings, physics on, 2048 px), rename the files to `buddy.*` and drop them into
`app/model/`. Keep the parameter IDs the buddy drives (ParamAngleX/Y/Z, eyes, mouth, Param9 sweat, Param10 tongue).
The rig follows Xnmk029's open-source 刚的门 model (https://github.com/Xnmk029/L2D_library, GPL-3.0).
