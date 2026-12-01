# V0.9.7 Lightweight — published candidate receipt

Date: 2026-12-01 (Asia/Taipei)
Repository: `qookey109-pixel/car`
Immutable public URL: https://qookey109-pixel.github.io/car/v0.9.7-30d485f/
Exact gameplay SHA: `30d485f221422c56c91d570d13434602f4b770a8`
Development PR: #17 (Draft; unmerged).
Main remains untouched.

## Exact candidate evidence

- Full Chromium/WebKit: https://github.com/qookey109-pixel/car/actions/runs/46602457346 (both success).
- Audio: run 46602464468 (success).
- Objective Compass: run 46602464360 (success).
- Capture: run 46602457324 (success); artifact 15464780964.
- Package: run 46602878755 (success); artifact 15463694672.
- Deploy: https://github.com/qookey109-pixel/car/actions/runs/46605642568 (success).
- Prior deployment lineage: run 37501942189, complete 128-file archive inventory recovered from its archive listing.
- Preflight preserved 128 files and appended exactly 8 candidate files. Post-deploy HTTP SHA256 verification passed all 136 files and exact PREVIEW_SHA marker.
- Preservation evidence artifact: 15466040918; Pages artifact: 15466055880.
- ZIP 241,084 bytes; SHA256 `f7e9c2428aedcc058ee173aa42718ee3357569191d876cb5c2c806de45b875cd`. Independently opened downloaded package and verified all eight website files against its manifest; dist 889,212 bytes, website with marker 889,253 bytes.
- Entry gzip estimate 217,650 bytes, excluding optional GLB and loader; not actual network transfer.
- Chromium software LOW high-speed 46 calls / 38,568 triangles / 180.7 km/h; city 45 calls / 38,568 triangles.
- A left -50.0 m, D right +49.4 m, reverse peak 41.4 km/h. Four physics steps / one visual sync contract passed. GLB no default download, optional geometry and corrupt-file fallback passed.

## Release scope

This completes the lightweight implementation and immutable public preview. The 40-call stretch target is not reached; real low-end device 30 FPS, thermal behavior, GPU memory bytes and actual Safari hardware FPS remain unverified. Do not describe the WebKit CI as physical-device testing.
The inherited submission page is historical V0.9.5 copy. The capture contact sheet was reviewed; route titles and GO are visible, and the high-speed chase still is improved. The Ghost still does not clearly distinguish the opponent; submission visuals remain subject to final award-specific review.
The separate live-URL browser smoke tests are supplemental checks, not a new gameplay revision. Do not merge PRs or modify previous previews automatically.
