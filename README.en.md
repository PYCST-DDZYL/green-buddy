<h1 align="center">ATG plugin · 奥特钢</h1>

<p align="center">A little green buddy, 奥特钢 (Aotegang), who lives on your desktop and works along with your AI coding agent.<br>The green brother of the orange <a href="https://github.com/PYCST-DDZYL/DA-plugin">奥德刚 (DA plugin)</a>: you can install and run both at once.</p>

<p align="center">
  <a href="README.md"><img alt="简体中文" src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-555?style=for-the-badge"></a>
  <a href="README.en.md"><img alt="English" src="https://img.shields.io/badge/English-12946e?style=for-the-badge"></a>
  <a href="README.es.md"><img alt="Español" src="https://img.shields.io/badge/Espa%C3%B1ol-555?style=for-the-badge"></a>
</p>

<p align="center">
  <img src="docs/wobble.webp" width="220" alt="The busier the AI, the harder 奥特钢 wobbles">
  <img src="docs/knock.webp" width="220" alt="It knocks when the AI waits for you">
  <img src="docs/sleep.webp" width="220" alt="Wait too long and it falls asleep">
</p>
<p align="center"><sub>The busier the AI, the harder 奥特钢 wobbles · It knocks when the AI waits for you · Wait too long and it falls asleep</sub></p>

---

## What it does

- The busier the AI gets, the harder 奥特钢 wobbles; it celebrates when the work is done
- When the AI waits for you to allow something, 奥特钢 knocks on the screen; wait longer and it bounces, longer still and it falls asleep
- When idle it now and then looks around, winks, hums a tune, blows bubble gum or dozes off
- Click it and it reacts
- It follows only the conversation it was called from, in that app; other apps' work doesn't move it. Call it somewhere else to switch

## How to call it

| Where | Type |
| --- | --- |
| Claude Code | `/atg` |
| Codex | `$ATG` |
| DeepSeek Harness | `/atg` |
| Antigravity | `/atg`, pick atg in the menu that pops up, then Enter to send; the first time it asks to allow the command: pick "always allow" and it won't ask again |

The first call downloads about 100 MB, so give it a minute or two. It never pops up on its own: only when you call it.

## Display

Right-click → 显示方式 (Display) → 在所有软件里都显示 (show in every app):

- **On** (default): shows over every app
- **Off**: shows only while a coding agent (Claude Code, Codex, DeepSeek Harness, Antigravity) is in front

## Install (Claude Code)

Send this to Claude Code:

```
Install this Claude Code plugin for me: https://github.com/PYCST-DDZYL/green-buddy
Run in order:
claude plugin marketplace add PYCST-DDZYL/green-buddy
claude plugin install atg-plugin@atg-plugin
(If the claude command isn't found, use the program that the CLAUDE_CODE_EXECPATH environment variable points to)
```

Then start a new conversation and type `/atg` to call it.

## Install (Codex)

In the ChatGPT app switch to **Codex** (not Chat or Work) and send this:

```
Install this Codex plugin for me: https://github.com/PYCST-DDZYL/green-buddy
Run in order (if the sandbox blocks one, ask to run it outside the sandbox):
codex plugin marketplace add PYCST-DDZYL/green-buddy
codex plugin add atg-plugin@atg-plugin
Then run the plugin's codex/start.ps1 once (with powershell -ExecutionPolicy Bypass -File;
macOS / Linux: codex/start.sh), outside
the sandbox: it downloads what 奥特钢 needs (about 100 MB) and brings 奥特钢 up
When done, tell me that $ATG calls it
```

Once installed, type `$ATG` to call it. Trusting its hooks is also recommended (optional; it works without): in the Codex app open ATG plugin on the Plugins page and click "Trust all" under Hooks; in the CLI type `/hooks`.

## Install (DeepSeek Harness)

In the DeepSeek Harness desktop app, send this:

```
Install this plugin for me: https://github.com/PYCST-DDZYL/green-buddy
Use plugin_manager's install_bundle with target github:PYCST-DDZYL/green-buddy
```

Then open a new conversation and type `/atg` to call it. You can also install it yourself: Plugins → Add plugin, then enter `github:PYCST-DDZYL/green-buddy`.

## Install (Antigravity)

In Antigravity (the desktop app or the agy CLI), send this:

```
Install this Antigravity plugin for me: https://github.com/PYCST-DDZYL/green-buddy
git clone it into ~/.gemini/config/plugins/atg-plugin (on Windows %USERPROFILE%\.gemini\config\plugins\atg-plugin; if it is already there, git pull inside it)
Then run its antigravity/install.ps1 once (with powershell -ExecutionPolicy Bypass -File; macOS / Linux: sh antigravity/install.sh)
```

Then open a new conversation and type `/atg` to call it.

## More

Move: drag · Size: scroll wheel · Settings: right-click · Can't find it: call it again and it jumps to the screen your mouse is on

Tested on Windows. macOS and Linux run the same code as 奥德刚 and should work, but 奥特钢 itself has not been tried there yet.

If something goes wrong: 奥特钢 writes why it quit to `%USERPROFILE%\.atg-plugin\atg.log` (macOS / Linux: `~/.atg-plugin/atg.log`); attach it to an issue.

## Change how it looks (Live2D)

The Live2D source files are in [`live2d/`](live2d/): `aotegang.cmo3` (Cubism Editor project, textures embedded) and `aotegang.psd` (layered artwork).
Open them in Live2D Cubism Editor, edit, export as moc3 and drop the files into `app/model/`; see [live2d/README.md](live2d/README.md). Use and change them freely.

## Credits and license

- The code comes from [奥德刚 (DA plugin)](https://github.com/PYCST-DDZYL/DA-plugin), GPL-3.0.
- The rig (meshes, deformers, physics) follows Xnmk029's open-source 刚的门 model: [Xnmk029/L2D_library](https://github.com/Xnmk029/L2D_library), GPL-3.0.
- This whole repository is GPL-3.0 ([LICENSE](LICENSE)): use, change and share it freely; keep changed versions open too.
- Live2D Cubism Core is not in this repository: it is downloaded from Live2D on first run, under Live2D's own license.
