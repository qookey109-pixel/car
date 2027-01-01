# 街上的光、天空和聲音

全部用程式產生，沒有外部素材，也沒有增加授權義務。

- **燈光（`src/street/ambientLight.js`）**：由上往下畫一張燈光圖，包含路燈、開著的店面、攤位和廟口，晚上由路面和牆面的著色器取用。整張圖只多一次貼圖取樣，不增加繪製次數。車頭燈也在同一段著色器裡。
- **影子**：同樣由上往下，依時段的太陽方向畫出房屋影子，只在早上和傍晚使用。
- **天空**：一個半球，白天有薄雲，晚上有星星，地平線顏色和霧一致。
- **路燈**：每隔一根電線桿伸出一盞。
- **聲音（`src/audio/StreetSounds.js`）**：遠處車聲、市場人聲（離攤位越近越大）、最近三台車的引擎聲（分左右）、喇叭、晚上的蟲鳴、廟口的鐘聲。暫停時全部安靜，音量跟著選單的滑桿。
- **音量平衡（2026-12-31）**：每種聲音都經過遊戲自己的混音量過（預設音量，120 毫秒內最大的 LUFS）。巡航時的引擎約 −32，自己的四種喇叭都約 −30，滑板喊聲約 −29，路上別人的喇叭 5 公尺約 −39，重撞約 −29，豪雨和颱風約 −30，近雷約 −21（最大）。新加的聲音照這個排：先跟引擎比，再跟喇叭比。
- **畫面太慢時**：平均每秒低於 42 張，就把畫面解析度降一級，最低 0.7 倍，只降不升，避免忽大忽小。

## Vehicles and drivers in traffic

- `src/street/models.js`: every model as numbers (size, weight, colours, how common, who drives it). A new model needs a line there and a shape of the same name in `src/street/vehicles.js`; `tests/traffic.mjs` checks that they fit.
- `src/street/temper.js`: eight temperaments shared with the people on foot. `wayOf` in `src/street/traffic.js` turns one into following distance, speed, horn, lane changes, reaction at green.
- All shapes are our own, with no maker's design, name or badge.
