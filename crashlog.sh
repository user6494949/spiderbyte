#!/bin/bash
# Shows why the Unreal editor crashed or went black. Usage: sh crashlog.sh
cd "$(dirname "$0")"
LOG=Saved/Logs/Spiderbyte.log
if [ ! -f "$LOG" ]; then echo "No Unreal log yet: Unreal stopped before writing one."; else
echo "=== Problems ==="
grep -iE "fatal|assert|crash|error|unsupported|metal|out of memory" "$LOG" | grep -viE "DerivedDataCache|0 errors" | tail -15
echo "=== Last lines ==="
tail -12 "$LOG"
fi
echo "=== Mac crash reports (newest) ==="
R=$(ls -t "$HOME/Library/Logs/DiagnosticReports"/UnrealEditor* 2>/dev/null | head -1)
if [ -n "$R" ]; then echo "$R"; grep -oE '"(exception|type|signal|codes|subtype|indicator)" *: *"[^"]*"' "$R" | head -8; grep -oE '"symbol" *: *"[^"]*"' "$R" | head -10; else echo "None found."; fi
if [ -f Saved/editor_console.txt ]; then echo "=== Editor console (last lines) ==="; tail -15 Saved/editor_console.txt; fi
