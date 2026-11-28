#!/bin/bash
# Gets the latest Spiderbyte code from GitHub and builds it. Usage: sh build.sh
cd "$(dirname "$0")"
mkdir -p Saved
if [ -d .git ]; then git pull; else echo "Note: this folder isn't linked to GitHub, so it can't fetch updates."; fi
echo "Building Spiderbyte... this can take 5-20 minutes. Nothing shows until it finishes."
"/Users/Shared/Epic Games/UE_5.8/Engine/Build/BatchFiles/Mac/Build.sh" SpiderbyteEditor Mac Development -Project="$PWD/Spiderbyte.uproject" > Saved/build_log.txt 2>&1
if grep -qE "Result: Succeeded|Target is up to date" Saved/build_log.txt; then
  echo "BUILD SUCCEEDED. Open Spiderbyte.uproject now."
else
  grep -E "error:|Error:" Saved/build_log.txt | head -15
  tail -3 Saved/build_log.txt
  echo "BUILD FAILED. Send a photo of the lines above."
fi
