# Project Status — V0.9.6 City Identity

Status date: 2026-12-01 (Asia/Taipei)

## Authority and baseline

- Repository: `qookey109-pixel/car`
- Development branch: `feature/v0.9.6-city-identity`
- Base: `feature/v0.9.5-submission-convergence` at `60462f1cf7d2c76923d03a871f0c2f85e53498af`
- PR #15 remains Draft and unmerged. Main remains untouched.
- V0.9.5 baseline five checks passed on 2026-10-07.
- Existing immutable preview: https://qookey109-pixel.github.io/car/v0.9.5-11c2047/
- Do not overwrite or delete immutable previews. Do not automatically merge.

## V0.9.6 initial implementation

- Three original, locally generated CanvasTextures for tiled concrete, Sanlu-inspired shop signs and storefront glazing/shutters.
- Existing building, sign and shopfront InstancedMeshes reuse these textures; no additional meshes, geometry or physics bodies.
- The route signature remains the material color and lighting authority.
- Browser smoke checks verify the presence, contrast, size and instance counts of the three textures.
- Chromium/WebKit full validation and capture workflows include this branch.
- Runtime gameplay contract and package version remain 0.9.2; V0.9.6 identifies the presentation development line.

## Hard acceptance contracts

- A = physical left; D = physical right; reverse, routes, scoring, ghost, traffic and onboarding unchanged.
- No new render groups, geometry, bodies, colliders or camera occluders.
- LOW budget <= 60 draw calls / <= 110,000 triangles.
- Existing camera, HUD, audio and route signature checks must pass.

## Remaining gates

- Verify the exact V0.9.6 head in Chromium and WebKit; inspect actual rendered captures before declaring visual improvement.
- V0.9.5 latest capture (artifact 11465120907) has 9 PNGs, but review shows route title frames 03/04 and GO frame 05 remain inconsistent and Ghost/speed framing is not ideal. Do not claim final submission freeze.
- V0.9.6 first iteration uses repeated procedural sign patterns, not a surveyed recreation of real streets.
- Further city art direction: varied local signage and district identity, followed by actual device driving and mobile usability review.
- Real Mac Safari performance is not established by WebKit CI.
- Final immutable preview, hero selection, competition-specific wording and submission freeze remain pending.

See inherited `docs/SUBMISSION_PACKAGE.md` for the earlier submission design and evidence.
