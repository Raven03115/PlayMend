# Privacy Policy · PlayMend 隱私聲明

[English](#english) · [繁體中文](#繁體中文)

---

## English

PlayMend has no backend server, analytics, tracking, or ads. It does not transmit browsing history, video details, or extension lists to the developer. All processing runs locally in your browser.

- **Page & Request Inspection (`http://*/*`, `https://*/*`, `webRequest`):** Used to identify the primary video, frame, and request status. Up to 120 request events per tab (host, path without query strings or fragments, timestamp, and error status) are kept in memory and temporarily in `storage.session` across service worker suspension. They are cleared on navigation or tab close and are not retained after the browser exits. PlayMend does not read cookies or authorization headers.
- **Optional Extension Troubleshooting (`management`):** Requested only when you choose to run extension troubleshooting. PlayMend inspects enabled extensions' names, IDs, permissions, and host scopes to identify candidates. To prevent missed restoration, `storage.local` stores pending recovery records (extension ID, name, tab ID, site origin, and state) and deletes them once restored. `alarms` checks recovery status, and `notifications` displays local alerts (which may include extension names).
- **Local Preferences (`storage.local`):** Language and theme preferences (light/dark mode and accent color) are stored locally and never uploaded.
- **User-Initiated Actions:** Reloading, retrying, or opening an incognito/InPrivate window reconnects your browser to the original website. Diagnostic codes and playback metrics are copied to the clipboard only when you explicitly click Copy.
- **Removal:** You can disable or remove PlayMend at any time from your browser's extensions page. Restore any paused extensions first.

### Feedback

Feedback links open GitHub. Only information you choose to submit is posted publicly in [GitHub Issues](https://github.com/Raven03115/PlayMend/issues). No diagnostics are attached automatically. Please omit private URLs or personal information.

---

## 繁體中文

本工具不設後端、分析追蹤或廣告，不將瀏覽紀錄、影片資訊或外掛清單傳給開發者。以下處理均在瀏覽器本機完成。

- **頁面與請求檢查（HTTP / HTTPS 網站存取、`webRequest`）：** 用於比對主影片、框架及請求狀態。記憶體中每分頁最多保留 120 筆事件，包含去除查詢字串與片段的主機、路徑、時間與錯誤。部分事件暫存在 `storage.session` 供背景休眠後使用，導覽或關閉分頁時清除，瀏覽器結束後不保留。工具不讀取 Cookie 或授權標頭。
- **選用外掛排查（`management`）：** 僅在使用者要求排查外掛時請求，依已啟用外掛的名稱、識別碼、權限及網站範圍篩選。為避免漏還原，`storage.local` 保存待還原外掛的名稱、識別碼、分頁 ID、網站來源及狀態，成功恢復後刪除。`alarms` 用於檢查還原狀態，`notifications` 用於本機通知（可能顯示外掛名稱）。
- **本機偏好設定（`storage.local`）：** 語言與外觀偏好（明暗模式及主題色）保存在本機，不會上傳。
- **使用者主動操作：** 重載、重試、無痕測試會讓瀏覽器再次連線至使用者開啟的網站。只有按下複製才會將診斷代碼和播放數值寫入剪貼簿。
- **移除方式：** 可在擴充功能管理頁停用或移除本工具，移除前請先恢復已暫停的外掛。

### 意見回饋

點擊回饋連結會開啟 GitHub。只有你自行提交的內容才會公開在 [GitHub Issues](https://github.com/Raven03115/PlayMend/issues)，工具不會自動附上診斷資料。請勿填寫私人網址或個人資料。
