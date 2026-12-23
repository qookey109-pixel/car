# 三重街區（`/sanchong/`）

Separate page built by `vite.sanchong.config.js` into `dist/sanchong/`, linked from the main menu. It shares its script (`dist/district/`) with [蘆洲](LUZHOU_DISTRICT.md). It does not add to the main game's first load.

| Route | Length | Source |
| --- | --- | --- |
| 三重大街廓 (default) | about 1.1 km | block streets |
| 北街廓巷弄 | about 500 m | block streets |
| 南街廓大道 | about 540 m | block streets |
| 自強路實驗路段 | 324 m | verified OSM loop from the Sanlu lab |

- Block streets: 60 OSM road segments recovered from the December 8 standalone (route label 三重｜三和路四段 → 自強路四段). Its geographic anchor was not retained, so the block is **not** positioned against the 324 m loop; joining them needs a fresh OSM extract.
- Widths are estimates (main 9.6 m, lane 8 m). Flat ground only; no elevation, traffic direction, AI traffic or pedestrians.
- Scale is 1:1 in metres. The shared car is drawn at street-car size on this page only (about 1.8 × 3.9 × 1.4 m); collision box and handling are unchanged.
- Brake and drift share Space and the 煞車／甩尾 button: steering above 25 km/h drifts, going straight brakes (holding after stopping reverses). S / ↓ also brakes. The main game's keys are unchanged.
- Street look follows what is typical on the real streets around the loop (overhead cables, awnings, window cages, stacked signs, parked scooters and cars, road paint). Everything is generated; no map-provider imagery or real business names are used. Real lanes are narrower than the 8 m used here.
- Small clutter is drawn within 90 m on desktop and 26 m on touch devices.
- Buildings, arcades, shop names, signs and the temple are procedural fiction.
- Best laps: `localStorage['sanlu-district-records-v1']`. Time of day reuses the main game setting. Existing routes and records are unchanged.

The browser test holds every circuit to the main game's LOW budget of 50 draw calls and 50k triangles.

Checks: `node tests/sanchong-district.mjs` (logic), `node tests/sanchong-lap.mjs` (physics laps), `node tests/browser-sanchong.mjs` (page, needs `npm run preview`).
