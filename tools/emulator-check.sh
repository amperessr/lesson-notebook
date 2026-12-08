#!/usr/bin/env bash
# 在 GitHub 雲端的 Android 模擬器裡安裝 App,再交給 emulator-check.mjs 實際操作並截圖。
# 只在 .github/workflows/android.yml 裡執行。

set -u
PKG=io.github.amperessr.lessonnotebook
OUT=out
mkdir -p "$OUT"

# 不要跳出「沒有回應」「已停止運作」的系統對話框
adb shell settings put global hide_error_dialogs 1 || true

adb install -r "$OUT/lesson-notebook-debug.apk" | tee -a "$OUT/steps.log"
adb logcat -c

adb shell am start -n "$PKG/.MainActivity" | tee -a "$OUT/steps.log"
sleep 0.4; adb exec-out screencap -p > "$OUT/01-splash.png"
sleep 10

node tools/emulator-check.mjs 2>&1 | tee -a "$OUT/steps.log"

adb logcat -d -s "Capacitor/Console:*" "Capacitor:*" | grep -v "Handling local request" | tail -n 150 > "$OUT/logcat.txt"
adb shell dumpsys package com.google.android.webview | grep -m1 versionName >> "$OUT/steps.log" || true
exit 0
