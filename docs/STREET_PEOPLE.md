# The people of the street

Everybody on foot in the open city is a person with a kind (31 of them, from students and
office workers to market vendors and pilgrims), clothes of their own and a temperament.
All of it is made in code: no models, pictures or sounds from elsewhere, no real people, and
uniforms, teams and companies are invented.

- `src/street/temper.js`: eight temperaments as four numbers (haste, heat, nerve, heed). Shared with the drivers.
- `src/street/cast.js`: the kinds, what each wears, holds and does, and how each temperament answers a horn, a near miss, a fall, other people's falls, rain and company. The words over their heads are in `WORDS`.
- `src/street/figures.js`: bodies, hair, hats, clothes and things to carry, in a near and a far version.
- `src/street/poses.js`: walking, standing and every gesture as joint angles, and the arithmetic that bends a body, in plain numbers and for the shader.
- `src/street/crowd.js`: draws everybody with one draw call and shows at most four speech bubbles (two on a phone).
- `src/street/town.js` moves them: it asks `cast` who stands where, and people look a step ahead and walk round posts and house fronts.

## The 8+9

Six kinds (`bro`, `slipper`, `troupe`, `boss`, `inked`, `sis`) walk the streets like everybody else. `src/street/turf.js`
finds places for them off the road near the temples on record and on car parks, and holds three scenes: hanging
out by their scooters, carrying a god's chair, and a fight between two groups with bats, sticks, helmets,
slippers and watermelon knives. All groups are made up, all of them are grown-ups, children are never near, hit or hurt.

- `src/street/gore.js`: drops, stains and pools as numbers; stains fade after 46 s, sooner in the rain. `goreScene.js` draws them (two draw calls, none while nobody bleeds).
- `cast.wear`, `cast.harm`: what somebody holds, how hurt they look, and the bandages afterwards. People hit hard by a vehicle bleed too.
- The front page says 18+.

A new kind: add an entry to `KINDS`, put its name in `DECK`, run `node tests/people.mjs`.
A phone has 44 people about, a computer 100. Everything but town.js loads after the first page (`hits.js`).
