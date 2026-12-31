# Afterglow lighting and weather

## Run the clock

Use the climate controls to select daylight independently from precipitation. The clock wraps continuously through midnight. The normal cycling speed is 60 simulated seconds per second of play, so one day takes 24 minutes. A rate of 1 gives a 24-hour day. Holding the hour still lets rain fall, clouds move and roads dry. Sunrise is in the east at 06:00, and sunset is in the west at 18:00. For the first light over Prism Bridge choose Clear and 06:30.

The original Garage presets still work. Storm puts the city at 22:00 during a tropical storm. Night, Sunset and Day choose clear skies at 23:00, 18:04 and noon. Cycle starts at 07:00 and runs a repeating forecast with morning fog, clearing clouds, afternoon sun and evening showers. Selecting an explicit weather type keeps that type as the clock advances.

## Tune a scene

The six rows in `climate.js` are normalized from zero to one. Rain and road water are separate. Leaving heavy rain for a clear afternoon gives a few seconds of falling drops and a longer period of damp, reflective streets. Water drains faster in daylight. The older Garage shortcuts use accelerated transitions to preserve predictable handling after a preset change.

| Weather | Cloud | Mist | Rain | Wind | Pavement water target |
| --- | ---: | ---: | ---: | ---: | ---: |
| Clear | .09 | .018 | 0 | .12 | 0 |
| Overcast | .80 | .135 | 0 | .31 | 0 |
| Foggy | .69 | 1 | 0 | .078 | .077 |
| Light Drizzle | .78 | .31 | .24 | .28 | .45 |
| Heavy Rain | .92 | .37 | .77 | .61 | .87 |
| Tropical Storm | 1 | .46 | 1 | 1 | 1 |

Use these exports from `climate.js` in a city session.

```js
setClimate(g, 'Light Drizzle', 17.5, true, 60)
setClimate(g, 'Clear', 12)
selectPeriod(g, 'Cycle')
```

- `clockHour(g)` and `weatherName(g)` return the current solar hour and weather selection.
- `advanceClimate(g, dt)` takes seconds. Call it once per simulation step. Outdoor play invokes it through the sandbox weather update.
- `g.solar` and `g.moon` hold opposed directions. The visual clock eases along the shorter arc after manual changes. The model uses an idealized local solar day with a fixed seasonal tilt.
- `g.lampGain` controls lighting at dusk and in poor visibility. `g.rain` drives falling precipitation. Use `g.wetness` for traction, spray and road reflections.
- `packClimate(g, sharedTime)` returns a five-integer snapshot containing weather index, minute of day, clock rate, shared epoch in milliseconds and water per thousand. The host publishes this independently from whichever client owns nearby traffic. Guests extrapolate on the shared clock and keep their personal settings.

## Rendering and budgets

The sky combines wavelength-dependent extinction, a Rayleigh phase term, forward aerosol scattering and moving cloud noise. A shared 64 × 24 radiance texture updates only when the sun or weather changes enough. Refreshes are at least 220 ms apart, increasing to 450 ms on the lowest tier. Vehicle paint and pavement reuse this sky sample alongside a static building strip. Wet reflections use a separately cached planar render when the quality profile permits. Dry shadows reuse a light-space depth map and refresh after a significant change in location or solar direction.

Rain uses one instanced screen-space quad pass with seed-based streaks, wind, peripheral lens beads and sweeping clear arcs in the cockpit. The Canvas fallback retains its lighter rain, mist and lighting overlay. Reduced motion disables the diffuse lightning pulse.

Run `node --test climate.test.js sandbox.test.js shared-city.test.js river-drive.test.js` to check timing, presets, wetness, multiplayer snapshots, probe reuse and river handling.

## River district rendering

At a bridge, the closest span within 363 m gets individual posts, dense cables and rail lights. More distant spans use a cached silhouette model. Both variants follow the same road profile. The reflection excludes small plant clusters and post housings. Before an auxiliary lighting pass, the renderer counts the visible instance batches and reserves room for the main view and rain. If a second pass would cost too much, the material falls back to the sky probe for that frame. The rain shader uses the remaining allowance after the main view.

Run `node climate-stress.mjs` for the six weather states on Prism Bridge. Run `node bridge-views.mjs` for a set of 252 camera, location and profile combinations. Both checks require 3D rendering to stay active.
