# V0.9.8 Adaptive Performance — publication receipt

Date: 2026-12-01 Asia/Taipei
Exact gameplay SHA: 1099a9dd5a80e4941778952abf15f10157c6c5b3
Development PR #18 remains Draft and unmerged.
Public preview: https://qookey109-pixel.github.io/car/v0.9.8-1099a9d/
Local-only diagnostic entry: https://qookey109-pixel.github.io/car/v0.9.8-1099a9d/?perf=1

## Evidence
- Full Chromium/WebKit matrix 46606415414: success. Audio/compass runs 46606452870 and 46606452771: success. Capture run 46606415540: success.
- Production dist 892,268 bytes; entry HTML/CSS/JS gzip estimate 218,474 bytes.
- Chromium software LOW high-speed probe: 46 draw calls, 38,568 triangles, peak 180.7 km/h. City probe 45 calls. A left -50.0 m, D right +49.4 m, reverse peak 41.4 km/h.
- Adaptive-quality deterministic unit test and opt-in performance monitor smoke pass on both engines.
- Package/deploy workflow 46606867260, publish job 142501752999: success. Prior 136 deployed file hashes matched; added eight files; post-deploy HTTP hash comparison matched all 144 files and exact marker.
- Package artifact 15465554841: 241,802 bytes ZIP. SHA256 7d4521330223eddb43317ddf9f87bfc33e84ea53d4d4e40d32a2311db1336767. Downloaded ZIP independently checked against its manifest: eight site files, 892,309 bytes including marker.
- Preservation evidence artifact 15466502442. Pages artifact 15465812848. Capture artifact 15467055140.
- Live URL browser checks were still running at receipt creation; see workflow 46606867260 for authoritative final status.

## Remaining boundaries
- 40 draw calls is a stretch goal, not achieved. Real Mac/phone sustained FPS, thermal performance, actual GPU memory and transfer bytes remain external checks. The monitor is local, opt-in and samples rendered frame intervals, not a hardware certificate.
- Reviewed nine captured stills: route titles and GO visible, chase car framed. Ghost still is visually ambiguous and mobile shot is dominated by GO; award-specific visual freeze remains open. Submission page is inherited V0.9.5 material.
- No changes to main or prior published previews. No claim of a new runtime/gameplay version beyond the preserved 0.9.2 diagnostic contract.
