# 蘆洲街區（`/luzhou/`）

The streets around 湧蓮寺, on the same page code as [三重](SANCHONG_DISTRICT.md) (`src/districts.js` picks the map, layout and theme from the page's `data-district`).

| Route | Length | Streets |
| --- | --- | --- |
| 廟口大環 `lz-big` (default) | about 1.2 km | 中正路, 中山二路, 成功路, 得勝街, 中央路, 忠孝路 |
| 湧蓮寺廟口圈 `lz-temple` | about 360 m | 得勝街, 中央路105巷, 中央路, 成功路 |
| 中正路大街圈 `lz-south` | about 530 m | 中正路, 中山二路, 成功路, 得勝街 |
| 忠孝路圈 `lz-north` | about 500 m | 得勝街, 成功路, 忠孝路, 中正路 |

## What is real and what is estimated

- **Real:** 72 road centreline segments © OpenStreetMap contributors (ODbL 1.0), route 02 of the December 8 standalone, at 1:1 in metres.
- **Matched by eye:** street names. The archive kept OSM way ids but no names, so they were read off a public map.
- **Estimated:** nine short rows with ids starting `est-` (55 m and 21 m of 中正路 and 89 m of 中山二路 that close the two outer loops, 40 m of 中山二路 to the east, and five stubs past junctions); all road widths (12 / 8 / 8.4 / 7 m); the position and size of 湧蓮寺, 保和宮 and 蘆洲國小.
- **Invented:** every house, shop name and stall, and the look of the temple and school. Building footprints are not real; a fresh OSM extract with buildings was not reachable from the build session.
- Flat ground, no one-way rules, no turn restrictions.

The look follows what is typical there: canvas canopies and food stalls on 得勝街 and 成功路, gilded vertical signs, tiled fronts, angled scooter parking on 忠孝路, a walled temple forecourt. Public street imagery was looked at for reference only; none of it is stored or copied.

## Notes

- The town is identical whichever route is chosen, and all kept streets stay open to drive.
- Tiles, brick, sheet metal, asphalt and window glass are drawn by one shared shader (`src/sanchong/meshKit.js`), so they add no downloads or draw calls. 三重 uses it too.
- Best laps share `localStorage['sanlu-district-records-v1']` under their own ids; existing records are untouched.
- Touch devices see 118 m, desktops 150 m. Render budget in tests: 50 draw calls and 75k triangles on touch.

Checks: `node tests/luzhou-district.mjs` (logic), `node tests/sanchong-lap.mjs` (physics laps on both districts), `DISTRICT=luzhou node tests/browser-sanchong.mjs` (page).
