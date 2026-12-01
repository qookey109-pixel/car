# V0.10.1 Driving Polish — candidate

Base: exact published V0.10.0 590093e97aaacb9558d15e345bf9e70c6d71ebe2. Public rollback: https://qookey109-pixel.github.io/car/v0.10.0-590093e/. Engineering matrix 46617744405 and public publication/live matrix 46619528048 both passed; 155 live files verified, 144 preserved, 11 added. 909,727 bytes dist / 217,873 gzip; Chromium LOW 46 calls / 38,568 triangles. No main merge.

Candidate changes: mini-turbo requires 0.2 seconds accumulated genuine slip above threshold, forward motion and no active turbo; braking cancels boost; airborne clears charge. Straight handbrake taps no longer create boost. Practice completion no longer changes in-memory or persisted PBs; practice result explicitly labeled, no record claim. No migration of existing records; old physics PBs remain not directly comparable. Current candidate tests pending, real device FPS and subjective feel remain manual. No new deployment until candidate acceptance.
