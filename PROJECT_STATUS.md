# Project Status — V0.9.8 Adaptive Performance

Date: 2026-12-01 (Asia/Taipei)
Branch: feature/v0.9.8-adaptive-performance
Baseline: 30d485f221422c56c91d570d13434602f4b770a8 (V0.9.7; five checks passed, 46 high-speed calls, 38,568 triangles, 889,212-byte dist).
Published immutable baseline: https://qookey109-pixel.github.io/car/v0.9.7-30d485f/
Release receipt: preview/v0.9.7-lightweight-30d485f/docs/V097_LIGHTWEIGHT_RELEASE_RECEIPT.md

## Changes
- AUTO begins at medium on coarse-pointer devices, high on desktop, fixed LOW on recognized software renderer.
- Uses elapsed frame time rather than mean instantaneous FPS; sustained slow windows lower quality and then bounded render scale, sustained fast windows recover gradually. Manual settings and fixed-step physics unchanged.
- Optional local ?perf=1 monitor reports FPS, P95 frame time, slow frame proportion, sampled frames, renderer calls/triangles and pixel ratio. Normal gameplay has no sample buffer or overlay. No upload or persistence.
- Policy unit test, browser monitoring smoke, existing full acceptance/capture and byte budgets.
- Current branch is a candidate; exact-head test results pending.

## Remaining
- Actual hardware FPS and thermal behavior require real device measurements; cloud results cannot certify 30 FPS on a Mac/phone.
- 40 calls stretch remains open (46 accepted in V0.9.7). Preserve old public preview and no merge without authorization.
- Final award visuals and submission wording remain open. Runtime diagnostic version remains 0.9.2 for inherited test contracts.
