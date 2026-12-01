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

## Lightweight hybrid refinement

- Baseline exact SHA 1e9919e97670665966d2316b5ea55c278685dee3 passed Chromium, WebKit, and capture. Chromium LOW: 59 calls, 95,988 triangles. V0.9.6 JS gzip 192.53 kB vs initial V0.9.7 217.55 kB; GLB adds 19,300 raw bytes. GLB is not a runtime performance improvement by itself.
- Default uses procedural player geometry. GLB is lazy-loaded only with ?assets=glb; asset pilot, corrupt fallback and default no-fetch are tested.
- Road edge/dash/crossing and window/sign/shopfront layers use single visible planes rather than boxes (six existing batches, outward-facing facade normals). Physical bodies and building bounds remain unchanged. Exact-head visual validation pending.
- New build budget: total dist <=2,000,000 bytes, initial HTML/CSS/JS gzip estimate <=220,000 bytes, intermediate Chromium high-speed LOW <=80,000 triangles / <=60 draw calls. Long-term 40 calls and 50,000 triangles are goals, not achieved evidence.
- Hardware FPS, actual GPU memory and transfer size require real device measurement; renderer memory counters count objects, not bytes.

### Second lightweight refinement (pending exact-head CI)

- LOW swaps five decorative lamp/tree meshes to lower triangle geometry in the existing instanced batches; MEDIUM/HIGH retain the original silhouettes. Counts, transforms, collision and lighting are unchanged.
- Opaque fixed vehicle parts sharing material/shadow/render-order are merged. Authored source meshes remain non-rendering for GLB diagnostics; dynamic wheels, nitro, transparent cabin and lighting remain independent.
- High-speed Chromium LOW intermediate gate tightened to <=53 calls and <=55,000 triangles. Long-term <=40 calls / <=50,000 triangles remain goals, not verified results. Full device FPS is external. No new public preview until visual and CI acceptance.

### Third lightweight refinement (pending exact-head CI)

- Prior SHA `c7f3d33d9ee25ae308ea7d82ff02097fb60a5a24`: build inventory 886,930 bytes; entry gzip estimate 216,762 bytes; Chromium city atmosphere sample 51 calls / 38,568 triangles. WebKit, audio, objective and capture passed; Chromium failed at the route-intro timing sample, before the final high-speed gate. Do not label the full prior matrix as passed.
- Observe the real start-triggered route intro synchronously in the test; retain route visibility/focus and remaining assertions. No runtime timer change.
- Merge the three road-mark layers into one vertex RGBA batch, maintaining the original palette/opacity authority and updating on route changes. Merge red/green signal lenses into a single instance-color batch; preserve logical red/green sources and traffic logic.
- High-speed Chromium gate <=50 calls / <=50,000 triangles. Final <=40 calls still a stretch goal; device FPS remains unverified.
- Submission speed/Ghost stills lock the staged camera to avoid live loop overrides. These are staged captures, not uninterrupted gameplay footage.

### Fourth lightweight refinement (pending exact-head validation)

- Game loop updates vehicle visual matrices once per rendered frame after all physics substeps. Direct calls to VehicleController.update retain the previous default sync behavior. Regression probe asserts four fixed steps and one visual sync.
- Idle particles skip drawing until a burst activates them; particle behavior and speed-line batches remain intact.
- Existing two river banks and two rails become two instanced pairs. No changes to bridge occluder, physics, material or transform.
- Keep <=50 calls / <=50,000 triangles high-speed LOW gate while tracking actual measurements. <=40 calls is a stretch target and may require art/quality trade-offs; no artificial removal of visible gameplay objects to force a pass.
- Latest confirmed complete matrix remains 25a4996; c7f3d33 had Chromium route intro sampling failure. b1f4536 and this refinement require exact-head verification before release. No actual Mac/mobile hardware FPS measurement yet.
