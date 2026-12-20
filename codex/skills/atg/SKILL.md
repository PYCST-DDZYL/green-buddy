---
name: ATG
description: 'Bring ATG, the desktop buddy from the ATG plugin, onto the screen. Use when the user types $ATG or /ATG, or asks to show, call or bring back ATG. No need to open this file. If an ATG plugin note in this turn says ATG has been brought onto the screen, just say so in one line. Otherwise first run the check script inside the sandbox (it only reads a file): Windows: powershell -NoProfile -ExecutionPolicy Bypass -File "<plugin root>/codex/here.ps1"; macOS / Linux: sh "<plugin root>/codex/here.sh" (<plugin root> is two folders up from this skill''s folder). If it prints "ATG is here", reply with that one line. Only if it says ATG is not running, run the start script outside the sandbox (ask for escalation: it opens a window): the same way, start.ps1 or start.sh, and report its one line. If that is refused or cannot run (as in ChatGPT Work or Chat), say: ATG is not running yet; call it once from Codex or Claude Code, and after that $ATG works here too.'
---

# ATG

A running ATG shows itself as the check script starts (or, in Codex, as soon as
the user sends $ATG or /ATG). So first run the check script, inside the sandbox
(it only reads a file):

- Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File "<plugin root>/codex/here.ps1"`
- macOS / Linux: `sh "<plugin root>/codex/here.sh"`

If it prints "ATG is here", reply with that one line. Run nothing else.

Otherwise run the start script, outside the sandbox (ask for escalation: it
opens a window), and tell the user the one line it prints:

- Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File "<plugin root>/codex/start.ps1"`
- macOS / Linux: `sh "<plugin root>/codex/start.sh"`

`<plugin root>` is the folder that contains this skill's `codex/skills/atg`
folder. The first time, the start script downloads what ATG needs (about
100 MB), which takes a minute or so.

If the script fails, tell the user the line it printed, and that typing $ATG
again retries. If running it is refused (ChatGPT Work and Chat can't leave the
sandbox), say that ATG is not running yet: call it once from Codex or Claude
Code, and after that $ATG works in ChatGPT Work and Chat too.
