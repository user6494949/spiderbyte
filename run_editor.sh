#!/bin/bash
# Opens Spiderbyte in Unreal from Terminal and records everything it prints.
# Usage: sh run_editor.sh        (normal graphics)
#        sh run_editor.sh safe   (safe graphics: no Lumen, Nanite or virtual shadows)
cd "$(dirname "$0")"
mkdir -p Saved
EDITOR="/Users/Shared/Epic Games/UE_5.8/Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor"
EXTRA=""
if [ "$1" = "safe" ]; then
  echo "Starting in SAFE graphics mode."
  EXTRA="-ini:Engine:[/Script/Engine.RendererSettings]:r.DynamicGlobalIlluminationMethod=0,[/Script/Engine.RendererSettings]:r.ReflectionMethod=2,[/Script/Engine.RendererSettings]:r.Shadow.Virtual.Enable=0,[/Script/Engine.RendererSettings]:r.Nanite.ProjectEnabled=False"
fi
echo "Opening Unreal... leave this window open. Close Unreal normally when you're done."
"$EDITOR" "$PWD/Spiderbyte.uproject" -log $EXTRA > Saved/editor_console.txt 2>&1
CODE=$?
echo "Unreal closed (exit code $CODE)."
echo "=== Problems ==="
grep -iE "fatal|assert|crash|error|unsupported|metal|out of memory|signal" Saved/editor_console.txt | grep -viE "DerivedDataCache|0 error" | tail -15
echo "=== Last lines ==="
tail -12 Saved/editor_console.txt
