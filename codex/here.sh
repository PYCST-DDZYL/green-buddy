#!/bin/sh
# ATG plugin, Codex (macOS / Linux): did ATG already come up? See here.ps1.
dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
for f in "$dir/.summoned" "$HOME/.atg-plugin/summoned"; do
  if [ -f "$f" ] && [ -n "$(find "$f" -mmin -2 2>/dev/null)" ]; then
    echo 'ATG is here: drag to move, scroll to resize, right-click for settings.'
    exit 0
  fi
done
echo 'ATG is not running: run the start script.'
