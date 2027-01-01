# 街上的光、天空和聲音

街道環境音由程式合成。滑板喊聲沿用專案既有配音，來源見 THIRD_PARTY_ASSETS.md。

- **燈光（`src/street/ambientLight.js`）**：由上往下畫一張燈光圖，包含路燈、開著的店面、攤位和廟口，晚上由路面和牆面的著色器取用。整張圖只多一次貼圖取樣，不增加繪製次數。車頭燈也在同一段著色器裡。
- **影子**：同樣由上往下，依時段的太陽方向畫出房屋影子，只在早上和傍晚使用。
- **天空**：一個半球，白天有薄雲，晚上有星星，地平線顏色和霧一致。
- **路燈**：每隔一根電線桿伸出一盞。
- **聲音（`src/audio/StreetSounds.js`）**：遠處車聲、市場人聲（離攤位越近越大）、最近三台車的引擎聲（分左右）、喇叭、晚上的蟲鳴、廟口的鐘聲。暫停時全部安靜，音量跟著選單的滑桿。
- **音效比例**：在「暫停 → 音效比例」調整五組音量。試聽會以目前的車種、街景、天氣和一聲提示播放三秒，遊戲保持暫停。重設只影響分項，總音量不變。分項是獨立的音量倍率，不需要加總為 100%。
- **預設值**：引擎與滑板 85%、胎噪與碰撞 75%、街道與車流 65%、風雨與雷聲 45%、提示與喇叭 90%。最後一組含警笛與滑板喊聲。按 H 或手機喇叭鍵發聲。
- **動態音量**：提示音、自己的喇叭或附近警笛響起時，背景暫時減弱。車內視角降低街道、路面和風雨的高頻。暫停和開地圖會淡出，結算保留提示。總音量和分項沿用 neon-racer-settings 下的 streetVolume 和 cityMix，缺值、無法寫入或音訊不支援時仍可遊玩。
- **手機喇叭（2027-01-01）**：手機喇叭幾乎放不出 400 Hz 以下的聲音，所以撞擊、打架和檔車換檔各加了一小段中高音。整體響度幾乎不變（重撞約 −30 LUFS），但在巡航時的手機上由聽不到變成高過背景。打架（fist）和遠處車禍（street）各有自己的最短間隔，不會互相吃掉。手機來電之類的中斷後，下一次觸碰會恢復聲音。
- **驗證**：node tests/audio-mix.mjs 檢查各音源接線、煞車與轉速、單聲道及靜音。tests/browser-city.mjs 的 phone 情境檢查試聽、重新載入和重設。量測時固定取樣率 48 kHz、總音量 60%、車速 60 km/h、油門 55%、檔車轉速比例 0.694。比較立體聲 K 加權後最大 120 毫秒平均能量與取樣峰值，勿將短窗數值當成整段節目的整合響度。
- **畫面太慢時**：平均每秒低於 42 張，就把畫面解析度降一級，最低 0.7 倍，只降不升，避免忽大忽小。

## Vehicles and drivers in traffic

- `src/street/models.js`: every model as numbers (size, weight, colours, how common, who drives it). A new model needs a line there and a shape of the same name in `src/street/vehicles.js`; `tests/traffic.mjs` checks that they fit.
- `src/street/temper.js`: eight temperaments shared with the people on foot. `wayOf` in `src/street/traffic.js` turns one into following distance, speed, horn, lane changes, reaction at green.
- All shapes are our own, with no maker's design, name or badge.
