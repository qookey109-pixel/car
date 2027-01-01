# Animals of the street

Dogs and cats that live on the street, pets that are out with their people, caged birds under the
arcades, sparrows, and the night heron on the lawns of the parks.

- `src/street/petShapes.js`: the bodies. 12 builds of dog, 4 of cat, 24 coats, a pram, a cage, a heron
  and a flock of sparrows, all worked out from a few numbers. The same numbers give every level of
  detail: three distances for each of the settings low, mid and high (`FINE`).
- `src/street/petPose.js`: bones, gaits with feet that stay planted, and the poses.
- `src/street/petScene.js`: draws all of them in one call. `setLevel('low' | 'mid' | 'high')` changes
  how fine they are; the game calls it when the picture setting changes.
- `src/street/pets.js`: who lives where and what goes on in their heads. No drawing, runs under node.

Rules:

- Nothing with wheels ever overlaps an animal. They see a car coming, each in its own way, and get
  out of its way; if that is not enough they are set beside it. They are never hurt.
- No sounds of their own yet.
- How many there are follows the traffic setting; in the rain most are under a roof, at night there
  are more cats.
- Limits: one draw call; on low at most 7,000 triangles on a phone and 26,000 on a computer.

Test: `node tests/pets.mjs`.
