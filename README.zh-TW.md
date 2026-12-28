<p align="center">
  <img src="extension/icons/icon128.png" alt="PlayMend 圖示" width="96" />
</p>

<h1 align="center">PlayMend</h1>

<p align="center">
  適用於 Microsoft Edge 與 Google Chrome 的本機影片播放診斷與修復工具。
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>繁體中文</strong>
</p>

---

影片一直轉圈、突然卡住、沒有聲音，或按了播放卻沒反應？**PlayMend** 會檢查畫面中的主影片，找出最可能的原因，並在有合適處理方式時提供對應的一鍵修復。

## 主要功能

- **精準診斷** — 區分伺服器拒絕存取（HTTP 403 / 404 / 5xx）、緩衝不足、解碼異常、透明遮罩、靜音播放與疑似本機外掛攔截。
- **按需修復** — 僅在適用情境提供修復動作：嘗試恢復播放、解除靜音並驗證播放進度、穿透透明遮罩、在播放器提供相容來源時降低畫質，或保留進度重新載入。
- **透明的外掛排查** — 疑似外掛干擾時，需經使用者選擇授權後先列出候選外掛名單，確認後才逐一測試並自動嘗試恢復，不會直接停用全部外掛。
- **本機處理與隱私優先** — 全程在瀏覽器本機執行，無須帳號、不含追蹤或外部伺服器。支援亮暗模式與四種主題色。
- **14 種介面語言** — 繁體中文、简体中文、English、日本語、한국어、Español、Français、Deutsch、Português (Brasil)、Русский、Bahasa Indonesia、Tiếng Việt、ไทย、العربية。預設跟隨瀏覽器，也可從地球圖示切換。

## 下載與安裝

1. [下載 PlayMend 壓縮檔（ZIP）](https://github.com/Raven03115/PlayMend/archive/refs/heads/main.zip)，解壓縮到固定資料夾。
2. 在 Edge 網址列輸入 `edge://extensions`，或在 Chrome 輸入 `chrome://extensions`。
3. 啟用**開發人員模式**，點擊**載入解壓縮的擴充功能**。
4. 選取解壓後的 **`PlayMend-main/extension`** 資料夾（該層應看得到 `manifest.json`）。
5. 將**PlayMend** 釘選到工具列，並重新整理原本已開啟的影片分頁。尚未重新整理的分頁無法診斷，工具會顯示「重新整理此分頁」按鈕。

> **更新與移除：** 更新或移除前，請先確認已恢復所有暫停中的外掛。更新時以新版內容覆蓋 `extension` 資料夾後，回到擴充功能管理頁按「重新載入」，再重新整理已開啟的影片分頁。

## 使用方式

1. 開啟影片網頁，讓主播放器出現在畫面中。
2. 點擊工具列上的**PlayMend** 圖示，查看診斷結果與可用的處理方式。
3. 若有適用的修復按鈕可直接執行；若屬於伺服器拒絕存取或找不到影片（例如 HTTP 403 / 404 / 5xx），工具會直接告知限制，不進行無效操作。
4. 疑似本機外掛攔截時，可自行決定是否授予外掛管理權限、檢視候選名單，確認後再逐一測試。

> **外掛測試說明：** 暫停外掛期間會影響同一設定檔的所有分頁，也可能暫時降低防護。測試過程中可隨時按**立即恢復**，離開網站或關閉分頁時工具也會自動嘗試還原。

## 使用限制

- 無法繞過網站存取限制、缺檔或 DRM 保護，工具僅會說明原因。
- 複雜自訂播放器、直播、封閉 Shadow DOM 或多來源 MSE 串流的歸因與降畫質支援可能受限。
- 不支援瀏覽器內建頁面（如 `edge://`、`chrome://`）與擴充功能商店頁面。

## 隱私說明

所有診斷皆在瀏覽器本機完成，不會將瀏覽紀錄、網址或外掛清單傳送給開發者。完整內容請參閱[隱私聲明](PRIVACY.md)。

## 意見回饋與支援

[回報問題](https://github.com/Raven03115/PlayMend/issues/new?template=bug.yml) · [提出功能建議](https://github.com/Raven03115/PlayMend/issues/new?template=idea.yml) · [查看所有問題](https://github.com/Raven03115/PlayMend/issues)

GitHub Issues 為公開討論區，送出前請移除私人網址、登入資訊或任何可辨識身分的資料。工具不會自動上傳診斷資料。
