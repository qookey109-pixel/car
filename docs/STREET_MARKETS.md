# Markets, late kitchens, workshops and temples

- `src/city/markets.js`: where the markets, 熱炒 / 薑母鴨 tables and lane workshops are and when they are open. Plain numbers, runs under node.
- `src/city/marketScene.js`: draws them: two meshes and one cloud of points, built near the player only.
- `src/street/stalls.js`: who sells, buys, drinks and works there (scenes for `play.js`).
- `src/street/traffic.js`: no vehicles in an open market; some cars double park with their hazards on, some scooters take the short way up the wrong side.

## What is real
- The market streets come from the list of street vendors' areas (攤集區) of New Taipei City's market office, 2022: https://www.newtaipeimarket.ntpc.gov.tw/upload/13/2022042718265647685.pdf. Read for the names of the streets only; nothing is copied.
- 幸福市場's lanes: https://smiletaiwan.cw.com.tw/article/6582
- Most entries give no hours. Morning markets here run 05:20-13:10, night markets 16:45-01:10, the 黃昏市場 15:30-19:50; these are our assumptions.
- Temples stand at the nearest house on a street to their real spot, at most about 45 m off. Small shrines are houses the open place data lists as places of worship.

## What is made up
Every stall, product, price, shop and workshop name. 熱炒 and 薑母鴨 places stand where the open place data has a hot pot or stir-fry restaurant, under invented names. Workshops stand in lanes near real works buildings.

## Rules
- A race keeps the market streets it runs through clear.
- A market never appears or vanishes in front of somebody who is in it.
- Limits and streets are checked by `tests/markets.mjs`.
