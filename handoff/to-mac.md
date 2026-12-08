# 給 Mac 對話:把 iOS 版做出來

這份文件由 **Windows 對話**維護。Mac 對話請只讀不改,回報寫在 `handoff/from-mac.md`。
先讀專案根目錄的 `CLAUDE.md`(分工與共同規則)。

## 你的任務

把這個 App 的 iOS 版做出來:能在 iOS 模擬器和使用者自己的 iPhone 上正常執行,之後能送上 App Store。

**你只能新增或修改 `ios/` 資料夾和 `handoff/from-mac.md`。**
網頁程式(`js/`、`css/`、`index.html`)、`android/`、`package.json`、`capacitor.config.json`、`tools/` 都由 Windows 對話負責。
如果 iOS 需要這些檔案配合調整(例如要加外掛、要改設定、畫面在 iPhone 上跑版),把需求寫進 `handoff/from-mac.md`,不要自己動手。

## 專案現況

- 純前端網頁 App,沒有打包工具。`npm run www` 會把網頁檔複製到 `www/`,並加上 Capacitor 的核心程式 `capacitor.js`。
- Capacitor 版本看 `package.json`(寫這份文件時是 9.x)。`@capacitor/ios` 已經裝在 `package.json` 裡,**不需要再 `npm install` 新套件**。
- 用到的原生外掛:`@capacitor/app`(Android 返回鍵)、`@capacitor/filesystem` + `@capacitor/share`(匯出備份檔:先寫到暫存資料夾,再開系統分享選單)。
- 網頁程式透過 `js/native.js` 判斷是不是安裝版,並取得外掛。
- App 識別碼:`io.github.amperessr.lessonnotebook`,名稱:`教課紀錄`。
- 外觀「夜幕」:底色 `#0C0D10`、文字淺色、重點色螢光綠 `#C8F560`。狀態列文字要用淺色。
- 網頁已經有 `viewport-fit=cover`,CSS 用 `env(safe-area-inset-top/bottom)` 避開瀏海與底部橫條。
- 圖示原始檔:`icons/icon.svg`(512 的正方形,滿版深色底,不透明)。

Capacitor 9 比較新,做法不要憑印象:以 `node_modules/@capacitor/ios` 和 `node_modules/@capacitor/cli` 裡實際的內容與官方文件為準(例如現在是用 Swift Package Manager 還是 CocoaPods、最低 iOS 版本、需要的 Xcode 版本)。

## 步驟

1. 準備:確認這台 Mac 有 Xcode 和 Node 24 以上。缺的話請使用者安裝,不要自己下載安裝大型軟體而不先問。
2. 在這個 repo 設定提交身分(只設這個 repo):
   ```
   git config user.name "amperessr"
   git config user.email "amperessr@users.noreply.github.com"
   ```
3. `git pull --rebase origin main`,然後 `npm ci`、`npm run www`。
4. 第一次:`npx cap add ios`。之後每次網頁有更新:`npm run www && npx cap sync ios`。
5. 在 `ios/` 裡設定:
   - App 圖示:用 `icons/icon.svg` 轉成 1024×1024、不透明的 PNG。
   - 啟動畫面:底色 `#0C0D10`,中央放圖示即可,不要白底。
   - 顯示名稱 `教課紀錄`、只支援直向、只做 iPhone(iPad 之後再說)。
   - 狀態列文字淺色,整個 App 視窗底色 `#0C0D10`(避免載入或捲動回彈時露出白色)。
6. 在 iOS 模擬器建置並實際操作檢查(見下方清單),截圖留存。
7. 把 `ios/` 提交並推到 `main`(只推 `main`),再把結果寫進 `handoff/from-mac.md`。

## 檢查清單

- [ ] 啟動畫面是深色的,沒有閃白。
- [ ] 首頁課表、學生、統計、設定四個分頁都能開,上方不被瀏海或動態島擋住,底部分頁列不被橫條擋住。
- [ ] 新增一位學生 → 排一堂每週固定課 → 登記到課 → 統計頁的到課率與收入有數字。
- [ ] 完全關掉 App 再開,資料還在。
- [ ] 設定頁「匯出備份檔」會開啟分享選單,可以存到「檔案」;「從備份檔還原」可以選檔案並還原。
- [ ] 設定頁**沒有**「加到手機主畫面」那一段(安裝版會自動隱藏)。
- [ ] 鍵盤彈出時,輸入框和「儲存」按鈕不會被擋住到無法操作。
- [ ] 日期、時間輸入框能正常選擇。
- [ ] 沒有網路時 App 能開、能操作(字體會退回系統字體,這是已知情況)。

## 不要做的事

- 不要改 `ios/` 以外的程式,不要動 `gh-pages` 分支,不要強制推送。
- 不要經手 Apple ID、密碼、憑證密碼或付款。需要登入 Xcode、註冊開發者帳號、裝到實體 iPhone 時的信任設定,請使用者自己操作,你在旁邊說明步驟。
- 不要把簽章憑證、描述檔、金鑰或任何個人資料提交進 repo(這是公開的)。
- 送審 App Store 之前先停下來問使用者。

## 目前 Windows 這邊的進度

- 網頁版已上線:https://amperessr.github.io/lesson-notebook/
- Android 版:專案在 `android/`,由 GitHub Actions(`.github/workflows/android.yml`)在雲端建置測試版並用模擬器截圖,結果放在 `ci-output` 分支。
