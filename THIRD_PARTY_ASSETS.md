# Third-Party Assets and Libraries

V0.8.0 intentionally avoids redistributing unknown or copied game assets.

## Runtime libraries

| Component | Source | License | Usage |
|---|---|---|---|
| Three.js | https://github.com/mrdoob/three.js | MIT | Rendering, camera, scene, post-processing helpers |
| cannon-es | https://github.com/pmndrs/cannon-es | MIT | RaycastVehicle physics |
| Vite | https://github.com/vitejs/vite | MIT | Development and production build tooling |
| Playwright | https://github.com/microsoft/playwright | Apache-2.0 | Automated browser QA only |

## Art / audio

Current V0.8.0 art is generated from Three.js primitives and procedural geometry/materials. Current audio is generated with Web Audio APIs.

No third-party model, texture, logo, music track, sound effect or commercial game asset is redistributed in this branch.

## Resource Hub policy

`qookey109-pixel/ai-resource-hub` is used as a discovery index. Entries are not automatically imported. Every future asset or code dependency must be checked at its original source for current license and commercial-use terms before inclusion.

Examples currently treated as references rather than copied assets:

- ThreeUI Community — MIT; useful for Three.js/WebGL UI and shader implementation patterns.
- ABYSSAL / Natural Disasters — MIT; rendering pipeline and adaptive-quality reference.
- Addy's Agent Skills — MIT; engineering workflow / QA reference, not runtime code.
- SoundShockAudio — resource index only; individual audio licenses vary and must be reviewed separately.
- OpenStreetMap — ODbL data source if enabled in a later real-world mode; attribution and usage-policy compliance required.

## Street district map data (三重, 蘆洲)

`data/sanlu/` holds road centrelines © OpenStreetMap contributors, available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) (https://www.openstreetmap.org/copyright). The attribution is shown on each district page. Rows marked `est-` in `luzhou-osm.json` are our own estimates, not OSM data. Road widths are estimates; buildings, shop names and signs are generated in code and do not depict real businesses.

`data/sanlu/open-map.json` was traced on 2026-12-24 from the road overview picture of 三重 and 蘆洲 supplied by the project owner; its look and content derive from OpenStreetMap, so the ODbL credit above applies to it as well. Its lane names were matched on 2026-12-25 with OpenStreetMap roads taken from the Overture Maps transportation theme (release 2026-12-16.0, ODbL 1.0). The boundary follows a red line the owner drew on a map screenshot; that screenshot was only looked at, and nothing from it is in the game. Street names were read off public maps by eye.

Building, temple, station and shop-sign models in the open city are drawn in code for this project; no photograph, map imagery, logo or sign artwork is used. The order of halls at 湧蓮寺 follows the description published by the 蘆洲 district office (https://www.luzhou.ntpc.gov.tw/userfiles/3081300/files/lc21.pdf); its proportions and all building heights are estimates. Street, station, temple, school, hospital and night-market names are real; every shop name is invented.
