# Project Status — V0.9.7 GLB asset pilot

Status date: 2026-12-01 (Asia/Taipei)

- Repository: `qookey109-pixel/car`
- Development branch: `feature/v0.9.7-glb-assets`
- Base: V0.9.6 `fa26a4f0ca55e00766450a16a9eb3cd6f4d4f5e8` (Chromium, WebKit and capture all passed).
- PR #15 and #16 remain Draft/unmerged. Keep main and immutable previews untouched.

## Implementation

- First-party player_car.glb: 11 named fixed car body components, 132 triangles, 19,300 bytes, reproducible export script.
- AssetManager: relative GLB URL, cached preparation, validation before geometry swap and procedural fallback.
- Existing vehicle materials, transforms, wheel animation, lights, accessories, collision and physics unchanged.
- Full matrix, asset success/corrupt fallback checks and capture enabled for V0.9.7.
- Preserve runtime version 0.9.2, A/D and reverse contract, and LOW <=60 calls / <=110,000 triangles.

## Pending

- New exact-head CI and visual review; no new preview publication yet.
- V0.9.5/6 final publication and freeze remain pending. Real Mac Safari hardware verification remains external.
- Other model families and material/transform-driven asset editing are not yet migrated. Third-party asset intake remains discovery-only.
