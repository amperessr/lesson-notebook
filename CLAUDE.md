# 教課紀錄(lesson-notebook)

音樂老師用的教課筆記 App:週/月課表、學生檔案、出席登記、到課率與每月收入。
純前端(原生 ES modules,沒有打包工具),資料只存在使用者裝置的 localStorage。

- 網頁版:專案根目錄直接由 GitHub Pages 上線(`gh-pages` 分支)。
- Android / iOS 版:用 Capacitor 把同一份網頁包裝成 App。`npm run www` 會把網頁檔複製到 `www/`。

## 兩台電腦的分工(重要)

這個專案由兩個 Claude 對話分別在兩台電腦上進行,**靠這個 GitHub repo 溝通**。
先確認你在哪一台電腦上,再照對應的規則做事。

| | Windows 對話(主要) | Mac 對話 |
|---|---|---|
| 負責 | 所有功能、畫面、網頁程式、Android 版、網站上線 | **只負責把 iOS 版做出來** |
| 可以改的檔案 | 除了 `ios/` 與 `handoff/from-mac.md` 以外的全部 | 只有 `ios/` 與 `handoff/from-mac.md` |
| 推送 | `git push origin main main:gh-pages` | 只推 `main`,**不要動 `gh-pages`** |

使用者的要求:「要改東西都在 Windows 那邊改,Mac 對話只負責把 iOS 版做出來。」
所以 Mac 對話即使發現網頁程式需要為 iOS 調整,也**不要自己改**,寫在 `handoff/from-mac.md` 請 Windows 對話處理。

- 你在 **macOS** 上:先讀 `handoff/to-mac.md`,照裡面的步驟做。
- 你在 **Windows** 上:開始工作前先 `git pull`,看 `handoff/from-mac.md` 有沒有新的回報或請求。

## 共同規則

- 使用者不是工程師,用繁體中文、白話說明。
- 提交身分一律用 `amperessr <amperessr@users.noreply.github.com>`(在這個 repo 裡設定,不要用全域信箱)。這是公開 repo,不要把任何人的真實信箱、姓名或學生資料寫進來。
- 推送前先 `git pull --rebase origin main`,不要強制推送(force push)。
- 帳號密碼、Apple ID、付款、開發者帳號註冊都由使用者自己操作,Claude 不經手。
