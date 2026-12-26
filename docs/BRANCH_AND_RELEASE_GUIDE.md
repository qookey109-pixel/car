# Branch and Release Guide

## Authority

- `main`: canonical accepted source. Since 2026-12-26 the game is the open 三蘆 map; the cross-bridge game and city circuits are only in the history. The source snapshot was fast-forwarded from the initial commit without rewriting history. Documentation may be newer than the deployed executable.
- `release/car-cross-bridge-root-20261206`: preserve the accepted production source and release evidence; do not push to this historic release branch.
- `feature/sanlu-sanchong-road-source-20261215`: active street development, based on existing tile-ownership work. Contains Aleph, OSM data, lab and tests. Keep separate until complete acceptance.
- `preview/sanlu-aleph-09e48d0`: immutable publication history, not a feature branch.
- Other historical branches and stacked draft PRs: preserve; review ancestry and unique commits before any cleanup. Do not delete, close or retarget just because main moved. GitHub may recognize already-integrated ancestry automatically.

Current snapshots and links live in PROJECT_STATUS.md. Issue #23 is the shared coordination and evidence index. Read live refs and active work before each edit. Dot owns isolated research/modeling and source handoff under existing permissions; repository integration and CI are handled in the Car project workflow. Do not change schedules, grant new publishing authority, or overwrite another active task.

## Checks and publication

Main CI reuses the accepted cross-bridge validation steps with read-only permissions and no deployment job. Existing branch-specific workflows remain unchanged. Old release workflow guards and accepted version-specific checks are retained, not silently removed. Passing main CI does not deploy or certify the real device. For each future integration, use an isolated branch and exact-head review, preserve source/licensing, prove normal entry, errors and persistence, and verify the actual published build only after separately authorized release. Check latest successful Pages deployment and prior URL bytes; never assume main equals Pages. No force pushes, branch deletion or automatic publication.

## Next maintenance

Review protection and status-check rules with authorized repository settings; avoid blocking the only maintainer accidentally. Review historic draft PRs and branches for unique work before any archival/delete decision. Version tagging and branch protection require supported repository administration operations. No destructive cleanup is authorized by the consolidation.
