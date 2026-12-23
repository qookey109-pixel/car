# 三重街區（`/sanchong/`）

Separate page built by `vite.sanchong.config.js` into `dist/sanchong/`, linked from the main menu. It does not add to the main game's first load.

| Route | Length | Source |
| --- | --- | --- |
| 三重大街廓 (default) | about 1.1 km | block streets |
| 北街廓巷弄 | about 500 m | block streets |
| 南街廓大道 | about 540 m | block streets |
| 自強路實驗路段 | 324 m | verified OSM loop from the Sanlu lab |

- Block streets: 60 OSM road segments recovered from the December 8 standalone (route label 三重｜三和路四段 → 自強路四段). Its geographic anchor was not retained, so the block is **not** positioned against the 324 m loop; joining them needs a fresh OSM extract.
- Widths are estimates (main 9.6 m, lane 8 m). Flat ground only; no elevation, traffic direction, AI traffic or pedestrians.
- Buildings, arcades, shop names, signs and the temple are procedural fiction.
- Best laps: `localStorage['sanlu-district-records-v1']`. Time of day reuses the main game setting. Existing routes and records are unchanged.

Render load is capped in the browser test at 60 draw calls and 60k triangles (the main game's LOW budget is 50 / 50k, which this page does not yet meet on every corner).

Checks: `node tests/sanchong-district.mjs` (logic), `node tests/sanchong-lap.mjs` (physics laps), `node tests/browser-sanchong.mjs` (page, needs `npm run preview`).
