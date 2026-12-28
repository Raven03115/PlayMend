# 播順 PlayMend 隱私聲明

本工具不設後端、分析追蹤或廣告，不將瀏覽紀錄、影片資訊或外掛清單傳給開發者。以下處理均在瀏覽器本機完成。

- HTTP / HTTPS 網站存取與 webRequest 用於比對主影片、框架及請求狀態。記憶體中每分頁最多保留 120 筆事件，包含去除查詢字串與片段的主機、路徑、時間與錯誤。部分事件暫存在 storage.session 供背景休眠後使用，導覽或關閉分頁時清除，瀏覽器結束後不保留。工具不讀取 Cookie 或授權標頭。
- 使用者要求排查外掛時才請求 management，依已啟用外掛的名稱、識別碼、權限及網站範圍篩選。為避免漏還原，storage.local 保存待還原外掛的名稱、識別碼、分頁 ID、網站來源及狀態，成功恢復後刪除。alarms 用於檢查還原狀態，notifications 用於本機通知，可能顯示外掛名稱。
- 重載、重試、無痕測試會讓瀏覽器再次連線至使用者開啟的網站。只有按下複製才會將診斷代碼和播放數值寫入剪貼簿。
- 可在擴充功能管理頁停用或移除本工具。請先恢復已暫停的外掛。

## 意見回饋

點擊回饋連結會開啟 GitHub。只有你自行提交的內容才會公開在 Issues，請勿附上私人網址或個資。聯絡方式為 [GitHub Issues](https://github.com/Raven03115/PlayMend/issues)。

## Privacy summary

Diagnostics run locally. No browsing data or extension list is transmitted to the developer. Per-tab request metadata (up to 120 events, excluding query strings and fragments) is kept in memory, including session storage. Optional extension management is used only for user-initiated troubleshooting and recovery. Pending recovery records include the extension ID and name, tab ID, site origin and state. They are removed on successful restoration. Notifications may show extension names. Reloading or opening a private window contacts the original site. Clipboard export is user initiated. Restore paused extensions before uninstalling.
外觀偏好（明暗模式及主題色）保存在本機 storage.local，不會上傳。

Feedback links open GitHub. Issues you submit are public. No diagnostics are automatically attached. Theme preferences stay in local storage.
