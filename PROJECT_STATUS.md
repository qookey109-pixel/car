# 三蘆標仔 — Project Status

Snapshot date: 2026-12-24 Asia/Taipei. Re-read exact Git refs, workflow results and `RELEASE_SHA.txt` on the site before relying on this.

- 2026-12-26：城市賽道、跨橋環線和單獨的三重、蘆洲街區依需求刪除，比賽改在三蘆大地圖上挑路線跑。舊網址 `/sanchong/`、`/luzhou/` 會轉到大地圖。
- 大地圖、車流行人號誌、天氣、四台車和滑板、夜景與聲音都在 `main`。各輪由 `release/car-*` 分支發布。
- 驗收狀態見 [驗收結果](docs/ACCEPTANCE_REPORT.md)。未驗證的主要是真手機、真 Safari 和手感。
- 車庫、選車依需求先不做。

## Before the street districts (2026-12-16, kept for history)

Snapshot date: 2026-12-16 Asia/Taipei. For subsequent work, re-read exact Git refs, workflow results and deployed markers; do not infer deployment from main.

| Surface | Exact accepted source | Evidence |
| --- | --- | --- |
| Official cross-bridge root | `0609bcb3f8fef3989fb489a152393c56301ce93a` | [Release run 47547954213](https://github.com/qookey109-pixel/car/actions/runs/47547954213) |
| Default branch source baseline | Cross-bridge source above, plus repository documentation and non-deploying main CI | Source consolidation only; current main CI must be checked independently |
| Sanlu development | `09e48d0fd33ea77ad384244776324bd4350a6c06` | [Capture & dual-browser pilot](https://github.com/qookey109-pixel/car/actions/runs/49482704612) and [regression](https://github.com/qookey109-pixel/car/actions/runs/49482704535) |
| Published early preview | `1f1f7319de201d431889c9f7e6c0f9a4f71f3ce1` | [Publication and public entry checks](https://github.com/qookey109-pixel/car/actions/runs/49485819464) |

Official game: https://qookey109-pixel.github.io/car/

Early preview: https://qookey109-pixel.github.io/car/sanlu-preview-09e48d0/

## Sanlu release boundary

Sanchong lab has verified 324.41 m loop, ordered seven checkpoints and two OSM buildings in the first Aleph pilot. It is not a completed district; the original Luzhou circuit, street-front fidelity, building collision, multi-level road geometry, physical-device acceptance and final normal garage integration remain open. No release gate is relaxed by the early preview. The old routes and personal records must remain usable. No arbitrary 5 MB cap on Sanlu; measure startup, memory and real play.

See [current branch guide](docs/BRANCH_AND_RELEASE_GUIDE.md) and [issue #23](https://github.com/qookey109-pixel/car/issues/23) for current handoff. Historical candidate notes are retained at [historical status](docs/HISTORICAL_RELEASE_STATUS.md), not as current status.

## Branding
The accepted development name is 三蘆標仔. The current main title and submission brief use this name. Existing published URLs, repository slug, storage keys, route identities and historical releases are unchanged. This is a source change, not a Pages deployment.

## Time-of-day settings
Main adds morning/default, evening and preserved night lighting with a persisted setting. The next exact-head CI must pass before this is accepted for release. Existing public builds and active Sanlu branch remain unchanged.
