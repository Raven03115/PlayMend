# 播順 PlayMend · 影片播放診斷與修復

![播順 PlayMend](extension/icons/icon128.png)

影片一直轉圈、突然卡住，或按了播放卻沒反應？播順會檢查畫面中的主影片，顯示最可能的原因，並在有合適處理方式時提供修復按鈕。

- **先診斷**　區分伺服器拒絕存取、緩衝不足、解碼問題與疑似本機攔截。
- **按需修復**　嘗試恢復播放、解除靜音、處理透明遮罩。播放器有提供相容來源時可嘗試降低畫質。
- **先看名單再決定**　疑似外掛干擾時，經授權後先列出候選外掛，不會直接停用。
- **本機處理**　無須建立帳號，支援繁中、英文、亮暗模式及四種主題色。詳見 [隱私聲明](PRIVACY.md)。

## 下載與安裝

1. [下載 PlayMend 原始碼 ZIP](https://github.com/Raven03115/PlayMend/archive/refs/heads/main.zip)，解壓縮到固定位置。
2. 在 Edge 網址列輸入 `edge://extensions`，或在 Chrome 輸入 `chrome://extensions`。
3. 啟用「開發人員模式」，按「載入解壓縮的擴充功能」。
4. 選取解壓後的 **PlayMend-main/extension** 資料夾，該層應看得到 manifest.json。
5. 將播順釘選到工具列，重新整理原本的影片頁面，再點播順圖示。手動安裝後請保留資料夾。

更新前先恢復暫停的外掛。以新版本替換 extension 內容，回到擴充功能管理頁按「重新載入」。若要移除，先確認外掛均已恢復，再按「移除」。

## 意見回饋

[回報問題](https://github.com/Raven03115/PlayMend/issues/new?template=bug.yml) · [提出功能建議](https://github.com/Raven03115/PlayMend/issues/new?template=idea.yml) · [查看已知問題](https://github.com/Raven03115/PlayMend/issues)

GitHub Issues 為公開討論區。請先移除私人網址、登入資料及可辨識身分的資訊。工具不會自動上傳診斷摘要。

## English quick start

PlayMend diagnoses video playback problems locally. [Download the ZIP](https://github.com/Raven03115/PlayMend/archive/refs/heads/main.zip), extract it, open the extensions manager, enable Developer mode and choose **Load unpacked**. Select the **extension** folder and refresh the video page. Optional extension testing affects every tab in the profile. Restore paused extensions before uninstalling.

## 使用

1. Edge 開啟 `edge://extensions`，Chrome 開啟 `chrome://extensions`。啟用開發人員模式，選「載入解壓縮的擴充功能」，指定本專案的 `extension` 資料夾。重新整理原有影片頁。
2. 讓主影片出現在畫面內，按播放。點擊工具列圖示查看診斷與可用的處理方式。起播、卡頓、緩衝數值保留在診斷摘要中。驚嘆號表示偵測到異常。只有可處理的狀態會顯示修復按鈕。
3. 遮罩修復只穿透符合條件的透明空白元素，重新整理可復原。重試會嘗試靜音播放。伺服器拒絕或缺檔時請確認網站權限或連結。
4. 只有疑似本機攔截才提供外掛測試。可先用原外掛的網站允許清單。測試前請儲存其他工作。按下「開始智慧排查」並授權後，先查看候選名稱和數量。按「返回」不會停用外掛。按「確認並逐一測試」後，工具才會逐個暫停最多四個候選外掛並重載網頁。**暫停影響同一設定檔的所有分頁，可能暫時降低防護**。若不接受請勿執行。已授予的管理權限可能保留。
5. 可交叉驗證一次或立即恢復。離站、關閉分頁、重啟及定時檢查會嘗試復原。移除或停用本工具前請先按「立即恢復」。如恢復失敗，請在瀏覽器擴充功能管理頁手動啟用原外掛。系統通知可能被作業系統關閉。
6. 進階排查可複製不含網址的摘要，或開啟無痕視窗。登入、Cookie 和允許在無痕中執行的外掛可能不同，結果只供參考。

## 驗證

在專案根目錄執行，實測 Node 26 與 Windows Edge。各項 Edge 測試請依序執行，避免背景分頁被節流。

```powershell
node --test tests/unit.test.mjs
node tests/e2e-edge.test.mjs --optional
node tests/e2e-edge.test.mjs
node tests/e2e-edge.test.mjs --recovery
node tests/ui-preview.mjs
```

第一個 Edge 測試使用原始權限。第二、三個只在專案內的暫存副本預授 management，以測試停用與還原，不代表測過首次授權對話框。前兩者產生本機測試影片。第三個以獨立設定檔植入待還原紀錄，檢查鬧鐘與重啟後的狀態。最後一行產生 UI-preview.html，僅模擬介面，不會操作外掛。

## 限制與發布

主影片依可視面積及播放狀態推估。多播放器、隱藏框架、封閉 Shadow DOM、加密串流與多來源 MSE 可能無法可靠歸因。HTTP 403 不足以判定檔案永久失效。複雜播放器可能需要網站自己的重試功能。內建頁面及瀏覽器限制的網頁不支援。

手動安裝版不會自動更新。請僅從此專案下載。

## 外觀與公開網站測試

首次開啟跟隨系統明暗。按太陽或月亮切換模式，底部色點可選青綠、藍、紫、玫瑰紅。正式彈窗在本機記住選擇，互動預覽僅在當頁生效。

執行 `node tests/e2e-edge.test.mjs --live` 會以隔離 Edge 連線至 W3Schools、W3C 公開影片頁，檢查播放時間、靜音辨識、未授予管理權限及主題保存。需要網路且受網站內容變動影響。

多來源影片尚未起播時，工具會比對同一框架內接近起播時間的播放清單。若有多個候選來源，判斷仍可能受限。HTTP 403、404、410 或 5xx 只提供說明。解除靜音時若原本正在播放，工具會確認影片時間繼續前進，未確認時會提示直接操作播放器。

## Phase 1–4 驗證與修復

網路提示根據同一框架近期請求、首個回應延遲與不同來源的表現推估，不是線路測速。背景只在記憶體中保存修復前後數值，顯示約 15 秒。緩衝增加不代表已經修好，播放恢復需觀察到時間前進。

影片卡頓時先嘗試播放。若有適合的較低畫質，可按「降低一級畫質並重試」。支援前提是 HTML video 明列同來源、相同類型的 source，並以 size 或 data-height 標明解析度。切換失敗會嘗試回復原來源。一般媒體可重新載入並嘗試回到原進度。直播、加密、網站管理的 blob 串流不強制切換或重建。僅外掛驗證會整頁重載，已知同一直接來源才嘗試套用先前進度。瀏覽器拒絕授權時請依提示手動恢復原外掛。

測試指令在專案根目錄依序執行，Edge 版本、網站和網速會影響結果。

- node tests/e2e-edge.test.mjs --live 測 W3Schools、W3C 及 YouTube。
- node tests/e2e-edge.test.mjs --perf 執行本機整合與 8 分頁負載測試。CPU 為隔離 Edge 持續存在的程序合計，非外掛專用。JS heap 不含解碼器或 GPU。
- node tests/e2e-edge.test.mjs --crash 僅強制終止測試程式建立的隔離 Edge，重啟後檢查待還原紀錄。
- node tests/e2e-edge.test.mjs --optional --lost-permission 在未授權設定檔植入待還原紀錄，驗證失敗保護。
- node tests/e2e-edge.test.mjs --adguard 需先將 AdGuard 官方 v5.6.4 的 edge-mv3.zip 解壓到 .edge-test-adguard/unpacked，manifest.json 直接位於該目錄。測試載入真實外掛、確認未誤判及手動建立待還原情境。該第三方外掛可能自行連線及開啟歡迎頁，不包含於正式擴充功能。測試依執行環境識別第三方例外並另列，其他例外仍使測試失敗。
