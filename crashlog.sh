#!/bin/bash
# Shows why the Unreal editor crashed or went black. Usage: sh crashlog.sh
cd "$(dirname "$0")"
LOG=Saved/Logs/Spiderbyte.log
if [ ! -f "$LOG" ]; then echo "No log yet: Unreal stopped before writing one."; ls Saved 2>/dev/null; exit 0; fi
echo "=== Problems ==="
grep -iE "fatal|assert|crash|error|unsupported|metal|out of memory" "$LOG" | grep -viE "DerivedDataCache|0 errors" | tail -15
echo "=== Last lines ==="
tail -12 "$LOG"
