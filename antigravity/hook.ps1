# ATG plugin, Antigravity (Windows): SessionStart hook (hooks.json at the plugin
# root). Tells the agent, once per conversation, the exact command that brings
# ATG up when the person types /atg, for this conversation. Opens nothing itself:
# ATG never comes up uncalled. (While ATG is out it also reads the conversation
# log and comes up on /atg by itself; the command then just confirms.)
$ErrorActionPreference = 'SilentlyContinue'
try {
  $j = $null
  try { $j = [Console]::In.ReadToEnd() | ConvertFrom-Json } catch {}
  $root = if ($env:PLUGIN_ROOT) { $env:PLUGIN_ROOT } else { Split-Path -Parent $PSScriptRoot }
  # keep the "atg" skill (/atg in the / menu) in place and current
  try { & (Join-Path $root 'antigravity\install.ps1') | Out-Null } catch {}
  $start = Join-Path $root 'antigravity\start.ps1'
  # One fixed command for every conversation, so "always allow" covers them all;
  # start.ps1 finds the conversation itself.
  $cmd = "powershell -NoProfile -ExecutionPolicy Bypass -File `"$start`""
  $note = "ATG plugin: when the user's whole message is /atg or `$ATG (a call for ATG, the desktop buddy), run this command (outside any sandbox; the first run downloads about 100 MB and can take a few minutes, so let it finish): $cmd`nThen reply with the one line it prints, and do nothing else for that message."
  $out = @{ injectSteps = @(@{ systemMessage = @{ systemMessage = $note } }) }
  [Console]::Out.Write(($out | ConvertTo-Json -Depth 6 -Compress))
} catch { [Console]::Out.Write('{}') }
exit 0
