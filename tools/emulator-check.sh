#!/usr/bin/env bash
# 在 GitHub 雲端的 Android 模擬器裡安裝 App、實際操作幾步並截圖。
# 只在 .github/workflows/android.yml 裡執行。

set -u
PKG=io.github.amperessr.lessonnotebook
OUT=out
mkdir -p "$OUT"

shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
# 用畫面上的文字找到按鈕中心點再點擊,找不到就回報
tap_text() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb exec-out cat /sdcard/ui.xml > "$OUT/ui.xml"
  local b
  b=$(grep -o "\(text\|content-desc\)=\"$1\"[^>]*bounds=\"\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]\"" "$OUT/ui.xml" | head -1 | grep -o '\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]')
  if [ -z "$b" ]; then echo "找不到:$1" | tee -a "$OUT/steps.log"; return 1; fi
  local n; n=($(echo "$b" | tr -c '0-9' ' '))
  adb shell input tap $(( (n[0] + n[2]) / 2 )) $(( (n[1] + n[3]) / 2 ))
  echo "點擊:$1" | tee -a "$OUT/steps.log"
  sleep 2
}

adb install -r "$OUT/lesson-notebook-debug.apk" | tee -a "$OUT/steps.log"
adb logcat -c

# 1 啟動畫面與首頁
adb shell am start -W -n "$PKG/.MainActivity" | tee -a "$OUT/steps.log"
sleep 1; shot 01-launch
sleep 12; shot 02-home

# 2 切到學生分頁、開新增表單
tap_text "學生"; shot 03-students
tap_text "新增第一位學生" || tap_text "新增"; shot 04-student-form

# 3 返回鍵:應該先關掉表單,而不是直接離開 App
adb shell input keyevent KEYCODE_BACK; sleep 2; shot 05-after-back
adb shell dumpsys activity activities | grep -m1 "topResumedActivity\|mResumedActivity" | tee -a "$OUT/steps.log"

# 4 統計與設定分頁
tap_text "統計"; shot 06-stats
tap_text "設定"; shot 07-settings

# 4b 匯出備份:應該跳出系統的分享選單
tap_text "匯出備份檔"; sleep 2; shot 07b-export-share
adb shell input keyevent KEYCODE_BACK; sleep 2

# 5 回到桌面,打開應用程式清單看圖示
adb shell input keyevent KEYCODE_HOME; sleep 2
adb shell input swipe 540 1900 540 500 300; sleep 3; shot 08-app-drawer

adb logcat -d -s "Capacitor/Console:*" "Capacitor:*" "chromium:*" | tail -n 200 > "$OUT/logcat.txt"
adb shell dumpsys package com.google.android.webview | grep -m1 versionName >> "$OUT/steps.log" || true
rm -f "$OUT/ui.xml"
exit 0
