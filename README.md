# 三蘆標仔 / Car — Neon Racer

The current development name is 三蘆標仔. Previously published builds retain their original title until a separately approved release.

A browser-based 3D urban driving game (Three.js + cannon-es), with keyboard and landscape touch controls.

## Play / 遊玩

- [三蘆開放地圖](https://qookey109-pixel.github.io/car/sanlu/)：三重和蘆洲一整張，隨便開，路上有計時賽、外送、地標和平安符
- [遊戲首頁](https://qookey109-pixel.github.io/car/)：入口，另有三條城市賽道和雙北跨橋環線
- [三重街區](https://qookey109-pixel.github.io/car/sanchong/)、[蘆洲街區](https://qookey109-pixel.github.io/car/luzhou/)：計時賽、外送快跑、自由探索
- [作品介紹](https://qookey109-pixel.github.io/car/submission/)

## Repository layout / 原始碼位置

The default branch `main` contains the complete accepted game, including both street districts.

| Path | Purpose |
| --- | --- |
| `src/core/` | Game loop and input |
| `src/vehicle/` | Vehicle physics and models |
| `src/world/` | City, bridge and traffic |
| `src/street/`, `src/sanchong/`, `src/luzhou/` | Street districts: modes, traffic, lighting, layouts |
| `src/city/`, `data/sanlu/open-map.json` | The open 三蘆 map: network, streaming scenery, map screen, activities |
| `src/gameplay/` | Routes, challenges and replay |
| `src/rendering/` | Graphics and adaptive quality |
| `src/ui/` | Garage, HUD and controls |
| `public/`, `assets/` | Static assets and asset provenance |
| `tests/` | Automated acceptance |
| `docs/` | Engineering documentation |
| `scripts/` | Build and release tooling |
| `.github/workflows/` | Cloud validation and explicit releases |
| `index.html` | Normal game entry |

## Source and release navigation

- [Project status](PROJECT_STATUS.md) — current source, preview and acceptance boundaries.
- [Branch and release guide](docs/BRANCH_AND_RELEASE_GUIDE.md) — branch ownership and safe development.
- [Project completion specification](docs/PROJECT_COMPLETION_SPEC.md) — final goals and acceptance targets; not a record of current progress.
- [三蘆開放地圖](docs/OPEN_CITY.md) — one connected city at `/sanlu/`.
- [三重街區](docs/SANCHONG_DISTRICT.md) and [蘆洲街區](docs/LUZHOU_DISTRICT.md) — street districts at `/sanchong/` and `/luzhou/`.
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
Garage or pause → Settings → 時段. Morning (08:00) is the default; evening (17:30) and night (21:00) reuse the same map and save the choice with graphics preferences. No new map, collision bodies or external assets.
