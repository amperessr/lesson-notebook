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
| 推送 | `main`,功能修改時連同 `gh-pages`(見下方「線上網頁版」) | 只推 `main`,**不要動 `gh-pages`** |

使用者的要求:「要改東西都在 Windows 那邊改,Mac 對話只負責把 iOS 版做出來。」
所以 Mac 對話即使發現網頁程式需要為 iOS 調整,也**不要自己改**,寫在 `handoff/from-mac.md` 請 Windows 對話處理。

- 你在 **macOS** 上:先讀 `handoff/to-mac.md`,照裡面的步驟做。
- 你在 **Windows** 上:開始工作前先 `git pull`,看 `handoff/from-mac.md` 有沒有新的回報或請求。

## 線上網頁版:已經有人在用,更新要小心

`gh-pages` 分支就是線上的網頁版(https://amperessr.github.io/lesson-notebook/),**已經有真實使用者在用**,他們的資料存在各自手機瀏覽器裡。
使用者的要求(2026-12-08,後來更新):「之後改東西網頁版也改」,前提是不能動到正在使用的人的資料。

- `main` 是開發中的版本,Android / iOS 都從這裡打包。
- **Windows 對話**改了功能或畫面之後,網頁版也要一起更新:`git push origin main:gh-pages`。推之前一定要先在本機打開網頁版確認正常(能開、原有資料還在、沒有錯誤訊息)。
- 只跟 App 包裝有關、網頁版看不出差別的修改(`android/`、`ios/`、測試工具、說明文件),不用為了它特地更新網頁版,下次有功能修改時一起帶上去即可。
- **Mac 對話永遠不要動 `gh-pages`。**
- **不要改資料的儲存位置或格式**(localStorage 的 `lesson-notebook/v1`):不改鍵名、不刪欄位、不改欄位的意思。需要新資料時只能「加新欄位」,而且舊資料沒有這個欄位時也要能正常讀取(在 `js/logic.js` 的 `normalize` 補預設值)。程式更新只會換掉程式檔,不會碰到已存的資料,這一點要一直保持。

## 共同規則

- 使用者不是工程師,用繁體中文、白話說明。
- 提交身分一律用 `amperessr <amperessr@users.noreply.github.com>`(在這個 repo 裡設定,不要用全域信箱)。這是公開 repo,不要把任何人的真實信箱、姓名或學生資料寫進來。
- 推送前先 `git pull --rebase origin main`,不要強制推送(force push)。
- 帳號密碼、Apple ID、付款、開發者帳號註冊都由使用者自己操作,Claude 不經手。
