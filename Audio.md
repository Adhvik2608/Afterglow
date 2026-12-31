# Afterglow audio

## What to listen for

Turn the radio off and walk from wet asphalt onto the pavement. Footfalls follow the outdoor walking animation and the distance traveled indoors, including when walking backward. Concrete, asphalt, wet roads, grass, sand, wood, metal and gravel each have their own sound.

Drive across the Eastwind Expressway, then through Beacon Tunnel below it. The tunnel adds a short engine echo. Nearby traffic changes pitch as it passes and sounds quieter behind a wall. Tire noise follows speed, surface roughness, sliding and the water left on the road after rain. It stops in flight. Burnouts and hard landings have separate cues.

## Mixer and compression

`sound.js` creates a Web Audio graph after the player interacts with the game. Oscillators generate engine and transmission tones. The wind, rain, tires and short effects share one 128 KiB mono noise buffer. Four tone voices and three noise voices handle overlapping events. The mixer updates controls at up to 40 Hz and lets the audio thread smooth changes.

`field-audio.js` uses ten spatial channels. Four follow the closest traffic vehicles within 72 m. Six cover water, highway traffic, construction, wind and crowd murmur. The nearest car within 38 m also gets a richer engine tone. Both layers reuse the same wall check and listener heading.

The effects require no downloaded samples. Radio tracks stay compressed as embedded MP3 data and share one media player. The separate Web Audio compressor controls loud effects with a −8 dB threshold, 9:1 ratio, 4 dB knee, 4 ms attack and 120 ms release. Radio and browser speech use separate output paths.

## Tuning

| File | Adjust |
| --- | --- |
| `vehicles.json` | Five vehicles override pitch, intake level, brightness and turbo whistle in `audio`. Others use the mixer defaults. |
| `sound.js` | Engine harmonics in `setup`, tire pitch and gain in `update`, short effects in `sfx` |
| `field-audio.js` | Footstep rows in `surfaces` give start and end frequencies in Hz, duration in seconds and gain |
| `field-audio.js` | `acousticZone` selects filtering and the amount sent to an 81 ms delay with 26% feedback |

Wall checks sample the collision geometry at most 34 times per path and refresh roughly every 150–198 ms. A blocked motor keeps 22% of its open-path gain. Thin obstacles can be missed. Reflections use a shared delay, so different rooms can sound similar. A burst of events can cut an earlier sound short.

## Verify locally

With project dependencies installed, run both checks in the source folder.

```sh
node --test field-audio.test.js
node audio-check.mjs
```

The second check uses installed Chrome or Playwright Chromium. If neither is available, run `npx playwright install chromium` once. It renders five seconds of stereo effects in memory with the radio excluded. It checks for active sound in each scene, wall attenuation, finite samples, peaks below full scale and a quiet ending. It plays nothing through the speakers. Device latency, speaker balance and actual radio playback need a separate listening test.
