# 三蘆標仔 / Car — Neon Racer

The current development name is 三蘆標仔. Previously published builds retain their original title until a separately approved release.

A browser-based 3D urban driving game (Three.js + cannon-es), with keyboard and landscape touch controls.

## Play / 遊玩

- [遊戲首頁](https://qookey109-pixel.github.io/car/)：上街，或挑一條路線比賽
- [三蘆大地圖](https://qookey109-pixel.github.io/car/sanlu/)：三重和蘆洲一整張，隨便開，按 B 從十條路線挑一條比賽
- [作品介紹](https://qookey109-pixel.github.io/car/submission/)

## Repository layout / 原始碼位置

The default branch `main` contains the complete accepted game. The city circuits, the cross-bridge loop and the two stand-alone street districts were removed on 2026-12-26 at the owner's request; the history keeps them (last present in `cbbba93`).

| Path | Purpose |
| --- | --- |
| `src/core/` | Input |
| `src/vehicle/` | Vehicle physics and models |
| `src/street/`, `src/sanchong/`, `src/luzhou/`, `src/world/` | Pieces the map is built from: races, traffic, lighting, street scenery, time of day |
| `src/city/`, `data/sanlu/open-map.json` | The open 三蘆 map: network, streaming scenery, map screen, activities |
| `public/`, `assets/` | Static assets and asset provenance |
| `tests/` | Automated acceptance |
| `docs/` | Engineering documentation |
| `scripts/` | Build and release tooling |
| `.github/workflows/` | Cloud validation and explicit releases |
| `index.html`, `src/home.css` | Front page |

## Source and release navigation

- [Project status](PROJECT_STATUS.md) — current source, preview and acceptance boundaries.
- [Branch and release guide](docs/BRANCH_AND_RELEASE_GUIDE.md) — branch ownership and safe development.
- [Project completion specification](docs/PROJECT_COMPLETION_SPEC.md) — final goals and acceptance targets; not a record of current progress.
- [三蘆開放地圖](docs/OPEN_CITY.md) — one connected city at `/sanlu/`.
- [Active Sanlu source](https://github.com/qookey109-pixel/car/tree/feature/sanlu-sanchong-road-source-20261215) — road data, Aleph import tools, independent 3D lab; not included in the accepted root game.
- [Coordination and evidence](https://github.com/qookey109-pixel/car/issues/23).
- [Historical engineering README](docs/HISTORICAL_RELEASE_README.md) — retained for history, not current release authority.

## Build and controls

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

W/A/S/D or arrows: drive; Space: handbrake; Shift: nitro; R: reset; Esc: pause/resume. Landscape touch controls are available.

Develop and validate in approved cloud resources at no additional cost. Main validation does not publish Pages. Production release requires separate authorization, exact-head checks, preserved prior URLs and record compatibility. See [asset credits](THIRD_PARTY_ASSETS.md).

## Time of day
Pause → 時間: follow the game clock, or stay in the morning, evening or night. The choice is saved. No new map, collision bodies or external assets.
