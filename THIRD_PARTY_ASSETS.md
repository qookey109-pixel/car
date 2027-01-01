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

Current V0.8.0 art is generated from Three.js primitives and procedural geometry/materials. Current audio is generated with Web Audio APIs, except the skateboarder's shouts (below).

No third-party model, texture, logo, music track, sound effect or commercial game asset is redistributed in this branch.

## Resource Hub policy

`qookey109-pixel/ai-resource-hub` is used as a discovery index. Entries are not automatically imported. Every future asset or code dependency must be checked at its original source for current license and commercial-use terms before inclusion.

Examples currently treated as references rather than copied assets:

- ThreeUI Community — MIT; useful for Three.js/WebGL UI and shader implementation patterns.
- ABYSSAL / Natural Disasters — MIT; rendering pipeline and adaptive-quality reference.
- Addy's Agent Skills — MIT; engineering workflow / QA reference, not runtime code.
- SoundShockAudio — resource index only; individual audio licenses vary and must be reviewed separately.
- OpenStreetMap — ODbL data source if enabled in a later real-world mode; attribution and usage-policy compliance required.

## Map data (三重, 蘆洲)

`data/sanlu/` holds road centrelines © OpenStreetMap contributors, available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) (https://www.openstreetmap.org/copyright). The attribution is shown on the map page. Road widths are estimates; shop names and signs are invented and do not depict real businesses.

`data/sanlu/open-map.json` was traced on 2026-12-24 from the road overview picture of 三重 and 蘆洲 supplied by the project owner; its look and content derive from OpenStreetMap, so the ODbL credit above applies to it as well. Its lane names were matched on 2026-12-25 with OpenStreetMap roads taken from the Overture Maps transportation theme (release 2026-12-16.0, ODbL 1.0). The boundary follows a red line the owner drew on a map screenshot; that screenshot was only looked at, and nothing from it is in the game. Street names were read off public maps by eye.

Three short road pieces for 永安涵洞 were added to it on 2026-12-30 from OpenStreetMap way 365118155 (© OpenStreetMap contributors, ODbL 1.0). Its measures are facts read from a published engineering section (《中華技術》93, figure 14). For the look of 四維路, street pictures on Panoramax by LisbethW1130 (CC BY-SA 4.0) were looked at only; no picture, shop name or logo from them is in the game.

`data/sanlu/real-places.json` was made on 2026-12-26 by `scripts/sanlu-real-places.py` from the Overture Maps release 2026-12-16.0 (https://overturemaps.org). It holds simplified building outlines, the kind and rough position of shops, and the grounds of schools and parks:

- Buildings: © OpenStreetMap contributors, ODbL 1.0, and the building set at https://doi.org/10.5281/zenodo.8174931 (CC BY 4.0). Changed: outlines are reduced to boxes, moved to fit the game's streets, and heights are estimated where neither they nor the house numbers give any (about a third of them).
- Storeys: house numbers of New Taipei City (新北市門牌位置數值資料, New Taipei City Government Civil Affairs Bureau, https://data.gov.tw/dataset/168887), available under CC BY 4.0, distributed by OpenAddresses, taken from the Overture Maps addresses theme, release 2026-12-16.0. Changed: only the highest floor at each spot is used; no address is in the file or in the game.
- Grounds of schools and parks, and open land (car parks, building sites, lawns, fields, pitches, ponds, depot tracks; Overture themes land, land use, water and infrastructure): © OpenStreetMap contributors, ODbL 1.0. Houses that fill gaps in the building data are made up and are not in the file.
- Shops: Overture Maps places theme, CDLA-Permissive 2.0, with parts under Apache 2.0 and CC0. Only position and kind are kept; the names of the businesses are not in the file or in the game.

`src/city/medians.js` holds a short list of which streets have a planted strip in the middle, worked out from streets that OpenStreetMap draws as two one-way carriageways (© OpenStreetMap contributors, ODbL 1.0, from the same Overture release).

The derived file is offered under ODbL 1.0. Overture Maps and OpenStreetMap are credited on the open city page.

Building, temple, station and shop-sign models in the open city are drawn in code for this project; no photograph, map imagery, logo or sign artwork is used. The order of halls at 湧蓮寺 follows the description published by the 蘆洲 district office (https://www.luzhou.ntpc.gov.tw/userfiles/3081300/files/lc21.pdf); its proportions are estimates. The two schools 五華國小 and 碧華國小 were modelled after looking at public street pictures; no picture is copied. Street, station, temple, school, hospital and night-market names are real; every shop name is invented; chain shops get a playful made-up name with our own colours and artwork.

## Picture quality

No files from others. `src/city/finish.js` uses two published formulas: a film curve after Krzysztof Narkowicz' fit of ACES (CC0, https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/), and `src/city/refine.js` the curved PN triangles of Vlachos, Peters, Boyd and Mitchell (2001), both written anew for this project.

## Voices

The six shouts in `src/audio/voices/` (`fuck-*.mp3`, `watch-out.mp3`, `coming.mp3`) were replaced on 2026-12-29 with original AI-generated character speech using OpenAI Sound. The existing English lines and file names are unchanged. The takes are dry, unpitched, trimmed with short fades, level-matched and encoded as mono MP3 at 24 kHz / 64 kbps. No third-party recordings or real-person voice cloning were imported. `scripts/skate-shouts.py` is the historical Flite/pyworld method, not the source of these replacement files; running it against this directory would overwrite the new clips. Keep it for history and use a separate output directory for any old-method experiments.

There is no Taiwanese clip yet. Any `src/audio/voices/taigi-*.mp3` joins in by itself and takes every other turn. Intended source: 「借過」 in 教育部《臺灣台語常用詞辭典》, https://sutian.moe.edu.tw/zh-hant/su/5764/, text and audio under CC BY-ND 3.0 TW (https://sutian.moe.edu.tw/zh-hant/piantsip/pankhuan-singbing/): use the file exactly as published and add the credit to the game page in the same change. Do not cut it, change its pitch or mix it.

## Animals of the street

The dogs, cats, birds, cage and pram (`src/street/petShapes.js`, `src/street/petPose.js`) are our own
shapes and movements, worked out in code. No model, texture, animation or sound from elsewhere.

## Modelled people (`public/people/`, used near by at 中 and 高)

One kit (`mid.bin`, `mid-c.webp`, `mid-n.webp`) holds five bodies, fifteen faces, twenty-four hairstyles and eighteen garments and shoes; `src/street/fineLook.js` puts the people together from it. Everybody is invented. Bodies and faces come from the base mesh, shape targets, joint weights and mask pictures of MakeHuman / MPFB, released under CC0 1.0 (https://github.com/makehumancommunity/mpfb2, commit 113dd36d, LICENSE.ASSETS.md). Clothes, hair, shoes and all colours were made for this project with our own Blender scripts; no contributor clothes, hair or skins are used.
