# Project Status — V0.10.0 Vector Driving Candidate

Base: V0.9.9 PR #19 exact head a7d70be84d1b0c04cdb1d8b7d8e109094721ff7e. Stable public release unchanged: https://qookey109-pixel.github.io/car/v0.9.8-1099a9d/.

- Replaces tyre forces with 60 Hz forward/right planar arcade dynamics; retains Cannon collision, vertical suspension, world and existing procedural/GLB visuals. Normal 60 m/s, reverse capped at 12 m/s for city compatibility. Per-step drag .99; throttle compensation matches 60 m/s target.
- Adds one bounded 300-segment skid mesh, visual body roll, 60–85 degree chase FOV; T or ?tune=1 enables isolated tuning session (no persisted records/ghosts), optional CDN lil-gui with native fallback. Existing stored records are untouched by tuning; new normal physics is not directly comparable with historical PBs.
- Existing snapshot compatibility version remains 0.9.2; candidate release label V0.10.0. Full inherited render/asset budget stays unchanged. Prior V0.9.9 visual candidate evidence is inherited, not re-certified.
- Previous exact head f3e48e1: deterministic drive, static, build and asset budget passed (908,959 bytes dist / 217,715 entry gzip); both browser jobs stopped at obsolete input-layer mobile ramp expectation. New acceptance asserts real pointer intent through nine fixed vehicle ticks and five return ticks; adds keyboard, tuning and skid ring probes. New head results pending.
- Head 8597cd4: both Chromium and WebKit passed fixed-step keyboard/mobile, native tuning, skid ring, browser play, GLB and performance monitor; dist 908,798 bytes / entry gzip 217,636 bytes. Direction test failed after a four-second full-lock turn (over 180 degrees). Pure trajectory confirms initial left movement and later reversal; next test evaluates initial 90 ticks and signed heading without weakening the left/right displacement and reverse checks.
- Head 52566ac: WebKit passed direction/reverse, camera, GLB, native tuning, mobile and performance monitor; Chromium passed browser play, GLB and vector runtime but the monitor test had a null read between polling and evaluation. The next patch captures the qualifying report atomically; no telemetry behavior or gate changed. Prior head size 908,798 bytes / 217,636 gzip. Remaining full regression and current-head results pending.
- Head 487f5b6: complete WebKit PASS, Chromium failed low-speed composition (car center NDC y=-0.9214). New camera patch caches collision boom fraction rather than world coordinates, corrects the ray origin, snaps to safe shortened boom and re-centers only if screen bounds require it. Adds synthetic occlusion and moving-cache tests; original composition gate remains. Current head pending.
- Pending: exact-head Chromium/WebKit CI, manual steering/collision/route acceptance and physical Safari FPS. No publication or main merge until accepted.

## Inherited V0.9.9 status (reference)
# Project Status — V0.9.9 Release Candidate

Date: 2026-12-01 Asia/Taipei
Branch: feature/v0.9.9-release-candidate
Base: 1099a9dd5a80e4941778952abf15f10157c6c5b3 (V0.9.8 immutable publication plus live Chromium/WebKit passed).
Stable public URL: https://qookey109-pixel.github.io/car/v0.9.8-1099a9d/
Baseline: 892,268 bytes dist; gzip entry estimate 218,474 bytes; 46 high-speed calls / 38,568 triangles. Maintain <=50 calls / <=50,000 triangles, <=2 MB dist / <=220 KB entry gzip gate; aim below 1 MB dist. 40 calls stretch not achieved.

## Implemented in candidate
- One vertex-colored 96-triangle PB Ghost silhouette with translucent body and recognizable cabin/wheels/tail; same storage, playback, matching, one mesh and zero physics bodies.
- Compact landscape onboarding cue, no backdrop blur; input pass-through preserved.
- Capture-only separated Ghost staging and ordinary mobile HUD screenshot. Scripted scenes must be described as staged.
- Updated award brief to V0.9.9 and attributed V0.9.8 verified size/render data; full inherited adaptive, GLB, physics, gameplay, presentation and capture tests enabled.

## Pending
- Exact-head checks and visual review before freeze/deployment. Do not claim current candidate measurements until CI passes.
- Physical device FPS and actual awards eligibility/entry requirements. Main and historical public previews untouched; no automatic merge.
