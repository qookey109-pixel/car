# 驗收結果

對照 `docs/PROJECT_COMPLETION_SPEC.md` 第 8 節。狀態只用三種：**Passed** 實際驗證過，**Failed** 驗證後沒達到，**Not verified** 還沒有足夠證據。日期 2026-12-24。

| 項目 | 狀態 | 依據 |
| --- | --- | --- |
| 三重、蘆洲連成一整張開放地圖 | Passed | `tests/open-city.mjs`：單一連通路網、沒有斷頭路、堤防沒有缺口、圈掉的先嗇宮區塊沒有殘留；`tests/browser-city.mjs`：六條計時賽、導航和外送由自動駕駛實際跑完 |
| 三重街區可完整遊玩 | Passed | 四條路線自動駕駛全程沒撞牆；瀏覽器測試把三種玩法連跑三輪 |
| 蘆洲街區可完整遊玩 | Passed | 同上 |
| 城市具有真實台灣街道辨識度 | Not verified | 小街區的道路位置來自 OpenStreetMap，大地圖是手工簡化的路網，房屋輪廓都不是真實資料；路名對照過公開地圖，辨識度要由玩家判斷 |
| 車輛模型及駕駛手感達到完成品質 | Not verified | 模型尺寸、煞車、甩尾有自動測試，手感要由玩家判斷 |
| 車流、行人及交通號誌正常運作 | Passed | `tests/street-life.mjs`：等紅燈、讓行人、不重疊、撞到車不翻 |
| 環境光影與音效完整 | Passed | 三個時段看過截圖；瀏覽器測試確認聲音有開始、暫停會停。實際聽感未由人確認 |
| 自由探索及計時競速正常運作 | Passed | `tests/street-modes.mjs`、`tests/browser-sanchong.mjs` |
| 車庫、選車、選地圖及返回流程正常 | Not verified | 車庫和選車依需求先不做；選地圖、玩法和返回選單 Passed |
| 既有跨橋路線及舊賽道完整保留 | Passed | 每次發布都實際跑完跨橋一圈，舊檔案逐一比對 |
| PB 與玩家設定可正確保存 | Passed | 新舊紀錄分開存，測試確認舊紀錄沒被改 |
| Safari 與 Chrome 通過驗收 | Not verified | Playwright 的 Chromium 和 WebKit 都通過，真的 Safari 沒試過 |
| 手機橫向觸控通過驗收 | Not verified | 844×390 觸控模擬通過，真手機沒試過 |
| 低規格裝置效能通過驗收 | Not verified | 手機版面大地圖不到 95 次繪製、13 萬個三角形，每秒張數要在真機量 |
| 長時間遊玩無重大效能衰退 | Passed | `tests/browser-street-soak.mjs`：每區連開十分鐘，運算時間和記憶體沒有增加 |
| 無重大程式錯誤、碰撞異常及載入問題 | Passed | 所有自動測試沒有頁面錯誤 |
| 開源素材授權與必要署名完整 | Passed | 見 `THIRD_PARTY_ASSETS.md`；街區頁有 OpenStreetMap 署名 |
| 正式網站與 GitHub 發布版本一致 | Passed | 發布程序逐檔比對並核對 `RELEASE_SHA.txt` |
| 每月額外營運費用維持 US$0 | Passed | GitHub Pages 靜態網站，沒有付費服務 |
| 美術、音效、介面及遊戲體驗達到完整作品品質 | Not verified | 要由玩家判斷 |
| 完成遊戲介紹、操作說明、展示素材及投稿準備 | Not verified | 介紹頁、操作說明和截圖完成；比賽名稱、報名表和影片規格還沒定 |

## 沒做到或和規格不同的地方

- 大地圖的比例約是實際的一半，小巷只保留一部分；橋頭在堤防邊封閉，不過河。
- 建築輪廓：這次的雲端環境連不到取得輪廓的服務，房屋是沿著真實道路排出來的。
- 車庫、選車：依需求先不做。
- 模型沒有用 GLB：街區的模型全部由程式產生，載入比較小。
