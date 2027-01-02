# Sanlu sound checks

Use a fresh profile, stereo headphones at low volume and the same master level throughout.
Start with `npm ci`, `npm test`, `npm run build`, `node tests/asset-size-smoke.mjs` and
`npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`.
Run `node tests/browser-soundscape.mjs` and repeat with `BROWSER=webkit`.
The browser check starts in heavy rain near 三和夜市, drives the real mix with the QA
hook and measures the master signal before compression. It checks the map, return
to play, camera switch and five rides. Numeric levels do not establish perceived quality.

## Listening pass

1. Open the front page and enter the street. Press W or tap the accelerator to enable sound.
   At a steady speed, switch views with C. Listen for reduced street treble inside the
   car and van, and wind on the bikes. Pitch should continue through a camera change.
2. Use V for each ride. Brake, coast and accelerate again. On the board, check rolling,
   jumping, landing and grinding. The previous engine should fade away. Use H to
   compare the four horns and the skateboard voice.
3. At 三和夜市, compare morning, night and closing time. Listen for a crowd around
   the open stalls, with a denser murmur on busier stretches and only the street
   after the market closes. A race can close a stretch. The sound follows the stalls.
4. Pass an active procession and a temple. The drum should carry further than cymbal
   brightness. Turn around near a barking dog, a startled cat or a passing helicopter
   and check the stereo direction. A UFO changes tone during its beam and fades as it leaves.
5. Choose heavy rain with T and enter the car. Go under a bridge and back out. Direct
   roof taps should fade under cover. Open M and wait half a second for silence. Return
   and verify that the sound resumes. Repeat from pause, including the mix preview.
6. Mute the street and weather groups, reload, and verify both values and the absence
   of those sounds. Restore them and check that other groups retained their settings.
   Repeat in landscape on a phone. Record physical-device and simulator results separately.

7. Compare nearby emergency vehicles. Listen for the low fire engine alternating tones,
   police sweep and slower ambulance pair. A halted vehicle should go quiet.

The street bus carries markets, pets, aircraft, bells and traffic. Processions use the
people bus. Roof rain uses the weather slider and scene gate, bypassing the exterior
low-pass filter. The existing warning and finish cues stay on the cue bus.
