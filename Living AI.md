# Living streets

## Where to look

* Start near Broadway and watch the bus shelter behind Ember Café. A passenger sits on the bench and heads back into the walking stream. Other people jog, check their phones, chat with a companion or wave when a driver slows nearby. In rain, some carry umbrellas, some take cover at a transit stop and others hurry.
* At Gantry Works, follow the west lane past the cones. Northbound civilian traffic takes another street before reaching the fenced section. Drivers also avoid the eastbound stunt ramps at Triple Launch. Both remain available to players.
* On the Eastwind Expressway, look for four elevated lanes, both ramp junctions and the traffic below. Drive under the deck through Beacon Tunnel to see the separation between levels.
* At Prism Bridge, traffic follows the curved road centreline. Crossings and vehicles use the same signal clock. Convoy members see the same cars, pedestrians and café customers.

## How it works

The local street authority advances a fixed pool of up to 60 vehicles and 48 walkers. Street density and CPU pressure can lower the active counts. Reusing the same slots preserves appearance, vehicle type and driving style. Nearby shops have a small separate visitor pool managed by `street-visits.js`.

| File | Responsibility |
| --- | --- |
| `roam-drive.js` | Assigns routes, runs nearby collision checks, records close passes and takeoffs, and switches street authority |
| `street-driver.js` | Tracks lane centres and curved turns, anticipates walkers and drifting cars, signals overtakes and applies wet braking |
| `traffic-roads.js` | Defines construction closures and eight expressway paths, including mirrored entrance and exit curves, with grades from `infrastructure.js` |
| `river-traffic.js` | Samples two-way river routes, queues at lights and projects impact displacement back onto the lane |
| `city-traffic.js` and `street-activities.js` | Reserve bench places, stagger breaks and jogging, pace companions and choose rain responses |
| `pedestrian-awareness.js` | Predicts conflicts, waits for a safe crossing gap and reacts to approaching vehicles and recent crashes |
| `gait.js` and `traffic-people.js` | Blend seated, running and defensive poses across nearby and distant character models |
| `street-snapshot.js` | Packs and interpolates actor state for convoy guests |

Drivers distinguish precipitation from water remaining on the road. Wetness changes following, acceleration and braking. An approaching car in the mirrors can prompt a lateral adjustment if the adjacent lane is clear. A jump triggers a short-lived landing prediction using vertical velocity and height. Nearby pedestrians look up, and drivers slow down if the projected touchdown crosses their lane. Close passes can trigger horns and glances without applying collision damage.

## Performance and synchronization

The grid worker uses transferable buffers and spatial buckets. Cars on the elevated deck stay out of the ground-level obstacle list. Close traffic checks steering every tick. Beyond 160 metres normal grid traffic refreshes steering every fourth tick and continues integrating velocity between decisions. Expressway traffic follows analytic straight and circular segments, scanning distant obstacles less frequently while retaining per-tick checks on bends, approaches and after impacts. River lanes use distance along sampled curves. Walkers beyond 90 metres accumulate time between decisions.

Convoy frames retain six signed 32-bit values per actor. The high bit of the vehicle route identifies an elevated path. Two spare gesture bits carry the passenger's sitting blend. A guest reconstructs deck height from the same geometry. Older clients ignore the added bits, so they can still participate but may show those actors standing or at street level. Close-pass and jump cues are local inputs to the authority's decisions. Resulting motion, indicators and poses travel in the existing snapshots.

## Checks

Run from the source folder with Node and installed project dependencies.

```sh
node --test living-ai.test.js street-driver.test.js pedestrian-awareness.test.js street-snapshot.test.js crowd.test.js river-drive.test.js river-traffic.test.js
node world-check.mjs --river --mixed
```

The browser check uses isolated local saves and an in-memory room database. It simulates network delay and drops one guest response. It does not contact a live room.
