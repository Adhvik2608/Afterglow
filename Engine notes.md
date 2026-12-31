# Afterglow / Vesper Bay GP · Engine notes

## Release 26 · Contact and camera

The player sweeps a 30.5 cm radius against the vehicle simulator’s nearby solid props. Each hit removes inward movement while preserving tangent travel. Up to four passes resolve corners. Feet clearing the top can land on it. The terrace renderer and collider share the same slope and placement functions. The stored mouse mode migrates once. Filtered CSS pixel motion drives the view, with reduced vertical gain and lower sensitivity at driving speed. The visibility cache compacts static instances inside a padded camera envelope at Aurora Reach and keeps the complete transforms for reversal.

## Release 25 · Graphics and mobile

The `sky-show.js` point cloud uses an immutable direction buffer. The vertex shader calculates drag, lift, gravity and trailing sparks from the shared clock, with fewer emitters on mobile. The show is disabled under memory pressure and when reduced motion is requested. The city uses the existing façade texture for traffic reflections. Cable lights share one time uniform.

`instance-range.js` submits the active part of a pooled buffer. The river tower renderer compares each plot's visible detail level with the last frame. When none change it reuses the geometry and still updates the lighting uniforms. When a light changes the river signal batch updates. The physics, HUD resolution, steering sensitivity options and simulation clock are independent of these changes.

To compare local render workloads, run `node afterhours-check.mjs Afterglow.html test afterhours mobile . --drive`. Use Chrome with Playwright installed. The script measures 50 callbacks, draw commands and the bytes passed to WebGL bufferSubData. The captured values exclude initial allocation, texture transfers and final presentation. See **Release tests.md** for limits.

## Release 23 · After Hours

The menu and `?drive=afterhours` use the same Aurora Reach road and physics. The dawn shortcut remains available. The sky, road, tower, water and car shaders use the existing maps, clock and lighting data. No additional texture downloads or separate aurora draw pass are needed.

Touch rendering in the MP profile has a 1.42 pixel ratio ceiling and 825,000 pixel output budget. Eco uses 1.28 and 515,000. A high median frame time first reduces render scale when possible. Nearby contact shading, edge smoothing and stationary wet reflections cost less on mobile. Control elements stay at normal CSS size. Manual graphics profiles and the adaptive quality switch remain available.

Run `node afterhours-check.mjs` for the landscape Chrome test, `node wire-game-test.mjs --wan` for delayed racing and `node convoy-check.mjs --mixed --relay --wan` for three-client city contact. See **Release tests.md** for results and limits.

## Release 21 · Duel, handling and mobile performance

- `race-chassis.js` samples kerb height under four contact points at 60 Hz. Load transfer changes the front, rear and lateral suspension targets. Braking, acceleration, unloading and boost affect available grip. The draft varies with longitudinal gap, lateral offset and both cars’ speeds. The downforce coefficient is 11.25 in the existing circuit model. The free-roam solver still uses its own four-patch tires and suspension.
- `festival.js` batches world-space fireworks and wingtip light ribbons into a single indexed draw per visible pass with a fixed 320-quad pool. Stable mode suppresses the effects. The lower detail profile uses 64 sparks per shell. The higher profile uses 108. The race camera shows body pitch and roll while wheel pivots follow the sampled ground.
- `thumb.js` owns throttle latch, touch curves and mirrored placement. `walk-input.js` mirrors the look and movement areas. Slow frames on touch devices or shared sessions have a bounded third simulation tick within the existing 50 ms limit.
- `race-motion.js` filters velocity corrections along unwrapped track distance. It limits lateral correction and tapers prediction during a gap. A discrepancy over 120 m can still force a resync. `motion-window.js` estimates free-roam slowing from recent samples. `net-meet.js` passes displayed wheel travel, steering, brake pitch and lean to the shared vehicle shader without extra packets.
- `live-race.js`, `live-wire.js` and `room-worker.js` extend the existing two-seat protocol with a fixed Vesper sprint, driver labels and optional score fields. The server checks distance, time, nine sequential sectors and the score range, and locks each accepted finish. The clients compute points. This is not a server-authoritative anti-cheat system.
- `rush-line.js` stores 153 distance intervals in 459 bytes. The URL fragment encodes 612 characters. Invalid or absent traces fall back to a score challenge. Recording is limited to the race line and timing.
- After building, run `npm test`, `node duel-check.mjs reports/duel`, `node duel-check.mjs reports/relay --relay` and `node showcase-check.mjs reports/mobile`. The duel tests use a loopback server and temporary SQLite database by default. They need Chrome and Node 22 with SQLite. Leave RACE_URL unset to test locally.

## Competition sprint and mobile controls in release 20

**rush.js** defines the gate planes and interpolates the lateral position and time of crossing. **track.js** advances at 60 Hz. The sprint runs one lap with Racer opponents. A saved best holds the score, time and ten splits. Challenge links hold only a target score and can be edited by the recipient. They are for friendly races, without verified rankings.

**rush-gates.js** draws the current arch and road markings with one indexed mesh and a variable draw range. **overlay.js** supplies the Canvas fallback. **rush-hud.js** handles score feedback. **rush-reel.js** keeps two fixed 71 × 8 × 6 float buffers (27,264 bytes) at 20 samples per second. Its replay works on a copy of the finishing state. No video files are stored or uploaded.

**thumb.js** captures pointers independently, separates touch and keyboard state and clears holds on cancellation, hidden controls, rotation or focus loss. **track.js** and **roam-drive.js** disregard the vertical stick when the driver presses a pedal. The horizontal control has a dead zone and a progressive curve. **quality.js** starts more capable touch devices in the adaptive MP profile and uses Eco on constrained hardware. **render.js** caps pixel density and buffer size. The frame targets are budgets, not guarantees.

After `npm ci` and `npm run build`, run `npm test`, then `node showcase-check.mjs reports/showcase` with Chrome installed. This creates a temporary page with test access to the simulation. No such access is added to the shipped build. The test uses multi-touch input, rotates the viewport, changes the control layout and runs a lap through replay and retry.

## Convoy networking in release 19

Motion playback now uses a per-driver timestamp history. A separate fallback path delivers nearby vehicle poses without waiting for a full city update. Predicted impacts reconcile against one accepted pair of impulses.

See **Multiplayer.md** for the connection lifecycle, area filters, packet layouts, contact authority, test harnesses and local deployment steps.

## Roadside collisions in release 16

- `surfaces.js` gathers props within 18 metres and refreshes after 8 metres of travel. The renderer and physics share `river-planting.js`, garden lane masks and street furniture placement. Leaves are soft volumes, trunks are rigid, and the overhead view runs the same driving solver. Some scenery remains decorative and shapes such as bus shelters use simplified collision volumes.
- `vehicle-contact.js` splits travel into steps up to 42 cm. For a post, `scenery-contact.js` finds the nearest point on the car in its local frame and advances by gap divided by closing rate. The earliest post or mesh hit wins. The chassis keeps its tangential movement and can reverse off the obstruction. Flat mesh walls use bumper and sliding-side samples. These are approximations, especially for tiny details and rotation during a tick.
- Leaves apply resistance along the velocity at their weighted contact point. The inverse effective mass is 1/m + lever²/I. Exponential damping reduces speed without reversing the velocity at the contact. Offset drag can turn a light car more than a heavy one. `foliage-response.js` bends nearby leaves and lets them spring back. The river plants reuse the garden mask and 36 triangles per instance. Debris shares a 28-slot ring in `street-contact-fx.js`.
- Each tire tests its last sampled ground height for a sharp 65–355 mm rise. It kicks the wheel hub and applies a small longitudinal loss and yaw moment. The terrain, takeoff, teleport and landing paths suppress duplicate impulses. `impacts.js` applies normal restitution, friction and a suspension impulse weighted by distance to each wheel. `field-audio.js` plays procedural brush, plastic and impact cues.
- `workzone-contact.js` handles the 19 light cones, including sliding, gravity, tipping and recycling. Their vertices stay in the original worksite draw. The fixed collision index omits movable triangles. Player motion and significant hits use the existing network path. Release 19 adds shared trajectories, foliage pressure and debris to this system.

## City Drive implementation

- **Street geometry.** `geography.js` maps local address coordinates to curved streets, computes the Jacobian for compass headings and inverts clicks with Newton iteration. `city-projection.js` applies the same survey to animated vertices, reflection and shadow views. A local camera frame keeps the immediate driving area close to unit scale. Existing collision cells, AI routes, save locations and network positions remain in the original local coordinates. The change retains much of the old street connectivity. The fallback overhead renderer uses the local coordinate system.
- **New roads.** `cutways.js` defines 353 curved park links. `cutway-render.js` reuses a nearby road mesh. `surfaces.js` and `roam-drive.js` share the grade and pavement classification. `navigation.js` includes the new edges in route searches. `city-chart.js`, `radar-ink.js`, `atlas-view.js` and `vector-map.js` handle the maps and waypoints.
- **Visuals.** `horizon.js` batches distant silhouettes and ridge layers. These are decorative. Near architecture uses the existing streaming and collision system. `district-light.js` interpolates light and haze over 720 m at boundaries. `building-finishes.js`, `shopfronts.js`, `exterior-kit.js`, `street-scene.js` and `gardens.js` supply materials, entrances and planting.
- **Input.** `input-tuning.js` defines stored settings and the normalized deadzone curve. `controls.js` samples controller edges. `walk-input.js` separates touch, drag, hover and capture. `foot-camera.js` uses per-view lens settings. `main.js` persists settings under the existing profile key and `handset.js` exposes the two quick switches. Rumble requires compatible hardware.
- **Launch and landing.** `infrastructure.js` defines three graded ramp volumes. `vehicle-contact.js` applies spring release, weight and player air trim. `tire-forces.js` handles grip recovery. `jump-camera.js` blends from the normal camera through a collision-tested side view. `main.js` limits the optional time reduction to 28% in solo play. 
- **Stumbles.** `balance.js` contains the thresholds, six constrained contact points, terrain samples and get-up blend. `character-state.js` and `character-rig.js` connect these to locomotion and limb posing. `sandbox.js` requires two explicit taps for a moving exit. The parked-car state is reused. Multiplayer transmits the usual player state and each client renders its own poses.

## Living World implementation

The game runs in the existing Three.js and Canvas clients. One metre is one world unit. The city, river and buildings are original, with curved district streets and a winding eastern river. No proprietary map assets are needed. Build and hosting instructions are in **README.md**.

| System | Start here |
| --- | --- |
| Lane splines, AI states, traffic lights, fixed pools and multiplayer | **Living AI.md**, `traffic-roads.js`, `river-traffic.js`, `street-driver.js`, `street-activities.js`, `pedestrian-awareness.js` |
| Sky, weather forecast, road film, rain instances and lighting probe | **Climate.md**, `climate.js`, `climate-view.js`, `city-lighting.js` |
| Wheel forces, airborne attitude, wear, damage and garage | **Vehicle tuning.md**, `vehicle-contact.js`, `suspension.js`, `tire-forces.js`, `vehicle-service.js` |
| Engine, tire sounds, acoustic zones and gait | **Audio.md**, `sound.js`, `field-audio.js` |
| Phone, HUD, minimap, controls and photo filters | `handset.js`, `roam.js`, `vector-map.js`, `passage-radar.js`, `controls.js`, `city-resolve.js` |
| Routing and levels | `navigation.js`, `river-route.js`, `plans.js`, `plans.json`, `atlas.js`, `interiors.js` |

### Routing

The detailed map caches vector paths, terrain and parcels. It projects markers through the same survey transform and keeps the eastern river splines unchanged. The play radar rotates around the player and can be switched to north up. The indoor diagram keeps a stable orientation and shows a heading arrow. Beacon Tunnel, the elevated road and Pitlane pads use separate close-up layers and gate geometry. Zoom blends toward the target range.

`fastest(from,to)` uses A* over 10,201 implicit intersections, 706 park entrances and a separate tunnel crossing. Connect the start and goal to both ends of their street segments, including time on partial edges. Divide the remaining Manhattan distance by the maximum 29 m/s to estimate travel time. Local streets use 12 m/s, main roads 18, expressway 29 and work zones 6–7. Height selects the right carriageway. The search reuses score and predecessor arrays plus a binary heap. The driving line refreshes at a new pin or after 10 m of movement. The river network uses a separate weighted graph and curved samples with connections into the street grid. Times model road classes and closures. Live queues can change the fastest journey.

### Floorplan data

`plans.json` is the shared floorplan. An outline is an ordered list of local [x,z] vertices in metres. A wall is [x0,z0,x1,z1]. Named objects give the x and z of the exit, lift, stair door, counter and back room. The floors object maps codes to labels. The venue supplies its real service desk, furniture blockers, active cast and legal walking predicate. Copy the JSON file into an editor to adjust the shared schema. Keep changes aligned with the actual walls and walkable bounds in `interiors.js`.

The street pin leads to the entrance. An indoor destination pairs that building with a floor and a target. A different level routes to the lift. The next segment uses breadth-first search over 47 × 65 cells at 25 cm spacing. One queue and predecessor array are reused. The path is cached by room visit, starting cell and goal. Blocked goals resolve to the nearest reachable approach. Inactive floor previews show the shared shell. Actual furniture, people and the indoor path appear when you enter.

Aurora Reach towers, workshops, offices and hotels can expose B1, G and L2. R requires a supported roof. Indoor stair doors and lifts transfer between furnished rooms, with a separate room ID for each level. These are discrete transitions. The B1 motor court is explored on foot. Drive-in servicing uses the roadside workshop pads. The roof diagram marks the exit schematically. Street and room state are separate, so the menu can restore the original stop and personal vehicle on departure.

### Multiplayer and performance

`shared-city.js` submits a compact climate row from the host independent of local street authority. `room-worker.js` validates it. `indoor-sync.js` groups avatars, checkout notices and actors by venue and floor. Players far apart may use separate local simulations. Published snapshots interpolate in the receiving browser. Network delay can cause small pose and wetness differences.

Start with Auto or iGPU-Survival. Traffic density, dynamic resolution, shadow updates, spray and reflections scale with the active profile. The Canvas fallback preserves navigation, business interactions and the simulation with simpler graphics. Real device frame rates depend on the scene and hardware.

## Aurora Reach

One world unit represents one metre. The new river district is an original addition to the east of the original 25 districts. It preserves the old inlet, the swimming route and free travel into the outer islands. The district uses a shared road network for rendering, navigation and physics.

| Implementation | What it does |
| --- | --- |
| `river-plan.js` and `river-route.js` | Four winding boulevards, 15 crossing roads, 60 intersections and seven stops. Arc length drives lane offsets and travel cost. Spatial bins limit contact checks to nearby segments and lots. |
| `outskirts.js`, `river-contact.js`, `surfaces.js` | Stream a 7 × 7 window of triangle tiles and one coarser skyline mesh. Vehicles and walkers share deck height. A lower swimmer can pass under a bridge. Wall sweeps use each lot’s orientation. |
| `river-scene.js`, `river-bridges.js`, `river-towers.js`, `street-scene.js` | Windowed roads, animated lights, arch and suspension structures, glass facades, shops, vegetation and streetscape props. Batches share geometry. Street paint, tower glass and wet reflections use shaders. |
| `river-traffic.js`, `roam-drive.js`, `traffic-people.js` | Local driver plans, signal queues and crossing movements feed the multiplayer street snapshot. Followers use the same lane heights. Authority transitions clear stale routes. |
| `sandbox-physics.js`, `tire-forces.js`, `suspension.js`, `vehicle-contact.js` | Per-wheel grip and inertia, progressive tire response and torque transfer, damping, crest launches and off-axis landings. `impacts.js` resolves contact between bodies. |
| `walk-input.js`, `character-state.js`, `traverse.js`, `foot-camera.js`, `roam.js` | Optional hover look, independent mouse and touch inputs, camera-relative movement, climbing, chase-camera clearance, pitch and roll. The 2D fallback uses a fixed overhead view. |
| `atlas.js`, `river-chart.js`, `river-canvas.js`, `city-places.js`, `city-desk.js` | Interactive route map, radar, top-down fallback, address registry and searchable river guide. Venues share existing interior templates, services and multiplayer behavior. |

For verification, run `npm test`, `node aurora-check.mjs`, `node reach-smoke.mjs`, `node world-check.mjs --river` and `node world-check.mjs --river --mixed` after building. The Chrome checks need local Chrome. The first browser harness adds a temporary state reader. The smoke harness uses the finished HTML unchanged. The server tests use in-memory databases.

## V5.1 · Shared city multiplayer

| Module | Responsibility |
| --- | --- |
| `net-meet.js`, `shared-city.js` | Start and dispose the city alongside a real convoy, including a resumed seat. Use the existing polls, up to eight per second. Reuse peer poses for steering, yielding and sidewalk avoidance. Keep personal controls and money local. |
| `room-worker.js` | Authenticate the seat and reject stale sequences. Group outdoor clients by proximity, preferring an active seat to a paused one, then the lowest seat number. A separate group starts beyond 200 metres from every existing group leader. A seat stops supplying street state after 1.95 seconds without an update. The 45-second reconnect grace is independent. |
| `street-snapshot.js` | Send six signed integers per active vehicle or pedestrian, up to 60 vehicles and 48 walkers. Share pose, turn intent, driver signals, hazards, gestures, movement and recovery. Keep four samples and target a 125 ms display buffer. Fast connections cap prediction at 250 ms. With repeated slow updates, moving actors can coast for up to 1.55 s with eased corrections. Stunned or spinning traffic keeps the shorter cap. Acknowledgements suppress unchanged snapshots. |
| `roam-drive.js`, `impacts.js` | Run ambient decisions at the source, apply playback on followers and resolve the local player’s contacts immediately. Relay bounded collision records, suppress duplicates and check the impacted slot against its location before transferring velocity. Other players’ damage and fines are never applied to the recipient. |
| `indoor-sync.js`, `room-peers.js` | Scope cast and player poses to a matching venue. The lowest present seat supplies up to six staff and customers. An eight-integer visitor sample drives the other avatars. Use detailed rigs nearby and batched floor rings and direction markers for additional seats. Service and shift events use numeric IDs. No cash balances, purchase prices or inventory are transmitted. |
| `sandbox.js`, `street-signals.js`, `street-visits.js` | Use elapsed room time with a smoothed network delay estimate for the weather cycle, pedestrian crossings, signals, door timetables and visitor movement. Keep personal timers on their existing clocks. |

The worker stores bounded metadata in each convoy seat’s settings and the current source roster in its spare guest-key column. The circuit relay uses a separate namespace. The relay reads the authenticated seat and the active roster in one query, skipping snapshots from distant groups before transfer. Ordinary polls use one read and one conditional write. All writes retain the existing seat and sequence checks. Legacy clients can still exchange basic poses and co-op objectives, but need a refresh for shared city data. Rooms expire after one hour. There is no persistent city history or continuous simulation for unoccupied districts.

The relay selects the source and validates packet types, sizes and event ranges. It trusts players to simulate movement and report actions. Use private invites with people you trust. A slow source, a change of source or a late packet can cause visible corrections. Individual clients retain their graphics quality, render distance and detail settings. The two-seat circuit protocol stays separate.

## V5.1 · Traffic and pedestrians

| File | Responsibility |
| --- | --- |
| `street-signals.js` | Each direction gets 16 seconds. Green lasts 13.2 seconds, amber lasts 2.05 seconds, then 0.75 seconds clear the intersection. Each 132 m junction offsets the clock. Walkers start only in the first 2.72 seconds when the approach is clear. Lighting and wet-road reflections follow the phases. |
| `street-driver.js` | Six vehicle profiles with individual headways, reactions, acceleration, mass and wet speed. Speed planning uses stopping distance and relative velocity. Turn steering tracks a tangent arc with a short lookahead. Drivers react to occupied lanes, approaching pedestrians, sirens and the player’s slide velocity. |
| `traffic-worker.js` and `roam-drive.js` | A fixed-size spatial index and reusable 1,024-float messages supply route and proximity advice. Local decisions refresh more often close to the player. Position and steering continue every tick. Police retain interception roles and have separate pursuit limits. |
| `impacts.js` | Local vehicle contacts share oriented collision shapes and the rigid-body impulse solver. An incident records place, time and severity for witnesses. Civilian collisions do not change the player’s wallet, damage, or wanted level. |
| `city-traffic.js` and `pedestrian-awareness.js` | Walkers use personal space, predicted gaps, group spacing and passing lanes. Nearby crashes cause staggered reactions. Walkers on the crossing continue toward the far curb. |
| `gait.js`, `traffic-people.js`, `street-visits.js` | Pose adjustment covers weight shifts, arms, head and face protection. Carried items follow the hands. Doorway visitors share the indoor schedule and react to a nearby impact. |
| `room-life.js`, `room-response.js`, `room-cast.js` | Shoppers choose a passing side, ease into the queue and respond to the player. Clerks follow the customer at the counter. Occupants can react to a recent incident near the door. |
| `roam-cars.js`, `city-fx.js`, `city-canvas.js`, `sound.js` | Wheels track distance and steering. Riders lean with the vehicle. Braking, turn lights, hazards and passing sound use existing meshes, batches and voices. |

The earlier traffic update introduced the street rules. The shared city update adds multiplayer fields without adding dependencies or tables. Existing CPU pressure limits are retained. Temporary local reactions expire or clear when a new street is seeded. Traffic follows the existing city grid. It does not use the player’s full four-wheel solver or a citywide persistent traffic simulation.

## V5.1 · Physics update

| Module | Role |
| --- | --- |
| `sandbox-physics.js` | Engine torque, gear and clutch, brake fade, drag, downforce, hydroplaning, tread wear, surface grip and boost. |
| `tire-forces.js` | Planar rigid body with longitudinal and lateral velocity in m/s and yaw rate in rad/s. Front steering follows Ackermann geometry. Load-sensitive slip curves, drive split, ABS, traction control and a combined tire force limit govern each contact. The stability assist adds a corrective yaw moment. The motorcycle models two contact positions and a steering correction when the rear unloads. |
| `suspension.js` and `vehicle-contact.js` | Static load and transfers, spring and damper travel, coupled anti-roll response, progressive stops, support plane, separate airborne and landing response. Corner data uses FL, FR, RL, RR order. Static road collision sweeps in increments of at most 42 cm. |
| `impacts.js` | Oriented bodies for local traffic and patrols. An impulse along the contact normal and limited tangential friction produce translation and yaw. Damage follows the change in velocity. `save.js` stores four deformation weights, and `shop.js` clears them during service. |
| `roam-cars.js`, `street-contact-fx.js`, `roam.js` | Wheel steering, rotation and travel, local deformation, pooled skid marks, spray and impact particles, camera response and optional tire load display. |
| `track.js` | The GP model retains its own race line and grid logic, with combined grip and impact response for local opponents. Online peers retain their existing non-contact behavior. |
| `character-state.js`, `traverse.js`, `interiors.js` | Horizontal velocity is independent of facing. Changes in speed and direction use an acceleration budget. Sprinting widens turns. Air control is reduced. Long falls use 9.81 m/s² and impact speed affects recovery. Short jumps retain the assisted launch and arc for existing routes. |

The city still advances at 60 Hz. Tires and springs subdivide their time step to at most 1/120 s. Reused typed arrays hold wheel data. No physics library, new art download, network message or saved-game version is required. Vehicle weights and tire curves are game estimates. Collision shapes simplify the visible meshes, and the deformation is visual. The game retains boost, automatic traversal and arcade water driving.

## Living City

| Area | Implementation |
| --- | --- |
| Directory | `places.js` reproduces the visual block placement and rotation, caching at most 64 blocks. `city-places.js` combines these with original entrances, garden gates, scenic stops, field sites and dry offshore outposts. Only a three by three block area supplies simulation candidates. `city-desk.js` generates a district list on demand, renders six rows at a time and releases the list on close. |
| Entrances | `entry-lights.js` batches short-range sliding panels, labels and wayfinding in one additional draw using a reusable 1024 × 1024 canvas. The original doors move inside the existing instanced storefront mesh. A nearby player's height and side of the door determine whether the entrance prompt can appear. |
| Residents | `visits.js` derives appearance, timing and position in a visit from city seconds, venue ID and visitor slot. `street-visits.js` checks the path against nearby surfaces. `room-life.js` and `room-cast.js` run a fixed pool with staff, regulars and shoppers. Quality settings reduce visible occupants. The two scenes sample a common schedule across entry and exit. Actors are local and yield visually. There is no permanent server economy or global population simulation. |
| Interiors | `interiors.js` reuses a furnished scene. `room-goods.js` varies details by type. `room-view.js` paints a window texture on entry or climate changes. `venue-services.js` handles inventory, tasks, conversations and handoffs. `save.js` stores a 25-bit district mask and two counters in the existing V5 profile, with defaults for old garage slots. The existing wallet handles debits and earnings. |
| Rooftops and pier | `roof-landing.js` checks door geometry and flat contact across the landing. `atlas.js` handles vertical travel, the return to the lobby and the outdoor location. `pier-ride.js` shares the wheel rate with `exterior.js` and tracks a rotating cabin. Vehicle ride height and pier state have separate fields. |
| Networking | Shared city data travels in the existing convoy polls alongside the indoor flag, outdoor coordinates, parked vehicle and crew state. The server schema remains unchanged. |

Run `npm test` for the registry, roof and service checks. Run `node living-check.mjs` after building to exercise a temporary instrumented copy in local Chrome. `node living-index.mjs places.csv` exports the complete in-grid directory with district, services, coordinates and lifts. The standalone and public builds generate the directory as needed. The historical `world_mashup.json` focuses on the original map and Grand Tour.

## V5.1 · Street update

| Area | Implementation |
| --- | --- |
| Pointer and touch controls | `walk-input.js` separates the move and camera pointers, handles capture, cancellation, blur and menu transitions, and routes indoor movement through `atlas.js`. Pad input is sampled by the fixed-step outdoor and indoor controllers. `traverse.js` projects glancing contact along parked vehicles. |
| Driver assets | Blender assembles `wardrobe.py`, `visages.py`, `hair.py`, `motion.py` and `studio.py`. `make-drivers.py` transposes quantised vertex channels, delta encodes them and the triangle indices, then applies raw DEFLATE. `driver-model.js` uses the fflate module supplied with Three.js for a single decode shared across actors. A licence is included in the HTML. The complete model library contains 49,646 vertices and 91,956 triangles across all options. The renderer selects only the worn combination. |
| Materials | `complexion.js` adds eye reflections, radial iris fibres, skin colour breakup, lip detail and beard shading. `garment.js` filters fabric and seam detail at distance. The garage portrait uses eye-level framing, a camera-relative fill light and optional background defocus. |
| Actors | `gait.js`, `character-rig.js`, `traffic-people.js` and `character-contact.js` pose drivers and walkers with planted foot contacts. The small traffic bike and rider share a 2,418-triangle mesh and an instance state in `roam-cars.js`. `net-meet.js` distinguishes a parked vehicle from a rider. Distant pedestrians use cheaper silhouettes. |
| Streets | `shopfronts.js` shares a 1024 × 640 atlas across storefronts, projecting signs, posters, planters and festoon lights. `street-atmosphere.js` batches streetlamp haze, drain vapour and wet tyre spray. It samples existing street noise and skips the extra draw on low settings or under pressure. `city-fx.js` renders open event markers. |
| Shops | `room-materials.js`, `room-goods.js`, `resort.js` and `interiors.js` build shop-specific displays and materials, refresh repair estimates and map nearby displays to their existing services. Marked addresses and the seven layout types remain in use. |
| Regression checks | `cast.test.js`, `movement.test.js`, `walk-input-check.mjs`, `portrait-check.mjs`, `look-check.mjs --street` and `rooms-check.mjs` cover the new systems. See README for arguments. The input test creates an instrumented temporary page and removes it on exit. |

## V5.1 · Visual update

| File | Job |
| --- | --- |
| `coachwork.js`, `roam-cars.js`, `car.js` | Build car surfaces, fascia, glass, rear lights, tyres and trim. The Meridian uses a curved shell with separate highlights. The paint samples a generated city strip. The circuit car uses separate racing geometry. |
| `driver-model.js`, `character-rig.js`, `character-contact.js`, `traffic-people.js` | Shade skin, hair, eyes, garments and seams on the packed characters. Adjust the limbs and foot contact. Street pedestrians retain cheaper geometry. |
| `building-finishes.js`, `architecture.js`, `landmarks.js`, `exterior-kit.js`, `exterior.js` | Share generated atlas detail across glass, repeating windows, shop interiors seen through the glass, masonry, roof trim and service doors. The reflected skyline in a window is procedural. Existing door coordinates, collision and interaction IDs stay fixed. |
| `roam-city.js`, `boulevard.js` | Combine fine asphalt noise, worn paint, tyre marks, drainage and repairs with angle-dependent wet reflections, disturbed water, lamp highlights and cloud cover. |
| `city-lighting.js`, `roam.js` | At night in rain, render the visible street from a mirrored camera at up to 512 pixels on the long edge. Exclude water and pavement to avoid recursion. Reuse the result on intervening frames when movement permits. Day and sunset use a cached 768 × 768 depth map of the nearby opaque architecture. Update it as the light or camera moves. Dispose both targets on exit. |
| `city-resolve.js` | Filter nearby depth samples for contact shade, soften shadow edges, limit aliasing and apply colour grading, bloom or camera focus. |
| `quality.js`, `main.js` | Track raw browser callbacks before the frame limiter. Detect sustained 30–55 Hz cadence, immediately recognise faster callbacks and keep the percentile, memory and draw count safeguards. The low profile, memory pressure, overloaded frames and active Balanced-MP meets skip the extra street camera. |
| `look-check.mjs` | Capture the 12 fixed city and 3 race views, check shader failures and draw counts, time a warmed drive and verify tracked resources after unload. Run from the game root with `node look-check.mjs reports/look showcase`. |

Mirror projection uses a local road plane and fades on sharp changes of elevation. This approximation can differ from the scene near hills, off-screen geometry and road edges. Roof and street lighting prioritise nearby buildings. The 2D fallback follows its own art pipeline. The visual work does not change the physics tick, saved progress format, room protocol or database.

## V5.1 · Movement and terrain

The terrain uses metres, a shared triangle mesh and 60 Hz driving physics. The map preserves the V5 street and portal coordinates. Its Los Angeles and Miami influences are visual. Vesper Bay has its own geography. The city grid occupies a 13.2 km square. Traversal continues onto procedural islands and water. The units are metric. No surveyed street data or replica district layouts are included.

| Component | Implementation |
| --- | --- |
| Spatial data | `exterior-grid.js` memoizes visited block types. Landmarks, the core and reserved park cells take precedence. Ridge and dune selection excludes address lots. `courtyards.js` supplies shared villa setbacks and tower widths. |
| Terrain | `terrain.js` stores six 23 × 23 height grids in 12,696 bytes of float data. It interpolates on the same diagonal as the mesh. The 1,149 ridge and 969 dune blocks share six templates. The 1,137 residential and 910 downtown blocks use local building and pool footprints. |
| Streaming | `exterior.js` checks up to 49 nearby cells, culls against fog range and the view frustum, then submits transforms in batches. `exterior-kit.js` reuses the existing texture atlas for tracks and roadside details. No external tile downloads are needed. |
| Streets | `elevation.js` evaluates matching CPU and shader heights on a 3 m grid. The pavement expands in rings with the quality preset. Elevated roads, T junctions, the tunnel, three jump faces and the construction site share `infrastructure.js`. Crossing nodes, the central district and some approaches stay level for alignment. The detour has a distinct gravel profile. |
| Contact | `surfaces.js` builds 6 m triangle bins on first contact with each template. Central and custom geometry use a 32 m broad phase. The index stays accessible independently of visibility. The probe finds the support beneath the feet, head clearance and crossed vertical faces. Consume its return values immediately because it reuses a single object. |
| Beyond town | `outskirts.js` generates deterministic coast heights and interpolates on the same triangle diagonal as the renderer. A 7 × 7 pool streams land and sea. Distant cars and pedestrians leave the city simulation to keep its CPU cost bounded. |
| Driving | `roam-drive.js` handles player controls, grade, sand, gravel and water drag. `vehicle-contact.js` sweeps three bumper tracks with a maximum step of 42 cm. Each tick it samples road height at all four tyres, extracts grade and bank, then gives residual travel to the four coupled spring and damper units in `suspension.js`. A lip launches the car with vertical speed from grade and forward velocity. Gravity and touchdown compression act separately from the chassis pose. |
| Walking | `character-state.js` adapts the supplied JavaScript and C++ tuning to 4.5 and 9 m/s, up to 540 degrees/s turning, 35% airborne turning, 7.5 m/s launch and 20 m/s² short-jump gravity. `traverse.js` manages step, grip, climb, mantle, fall and swim states. `character-rig.js` poses the limbs. The input and transfer animation are in `character-wheel.js` and `sandbox.js`. |
| Cameras | `foot-camera.js` damps the orbit, lateral shoulder offset and field of view. A segmented collision test retracts the boom. First person hides the head and body. The HUD draws the centre plus. `interiors.js` keeps the view selection across a door transition and checks local furniture. |
| Interiors | `atlas.js` handles the map, entrance and room transition. `addresses.js`, `architecture.js` and `interiors.js` share room variants and instanced furnishings. One room is active at a time. Rooms do not load additional network assets. |
| Lighting | `roam-city.js` and `exterior.js` combine a generated noise texture, a reflection strip, day and storm lighting, contact shading, fog, headlights and puddle ripples. The elevated deck reuses the street textures. These are approximations. For higher profiles see the street reflection and daylight shadow passes above. |
| Online | `net-state.js`, `net-meet.js`, `net-crew.js` and `room-worker.js` share an optional floor height and vehicle elevation with capable clients. Original vehicle row lengths and the D1 schema are preserved. Reload all clients before a group session so that everyone sees the same geometry. |

### Limits and profiling

Travel on foot includes automatic climbing on static surfaces. Cars can cross the old perimeter and retain traction in water as an arcade driving aid. Solid walls, narrow gaps, crash barriers, and indoor doors still affect vehicles. A car cannot climb vertically. Moving machinery, fine trim and certain overlapping meshes have simplified or absent contacts. Fast movement in tight corners can expose camera and clipping issues. Distant exploration eventually encounters floating-point precision limits. Network coordinates are signed 32-bit centimetres.

Run `node trails-check.mjs` for on-screen timing samples, camera views and destinations. Run `node traversal-check.mjs` twice across the scenes in one session to check for growing GPU allocations. Run `node rooms-check.mjs` for the seven room types and both rendering paths. Earlier benchmark tables below are historical V5 measurements. See **Release tests.md** for this release.

## What changed in V5

Version 5 adds a 25-district city, a 150-stop tour, indoor scenes, two co-op contracts, on-foot player replication, a shared rendezvous and a Canvas city renderer. It retains nine separate race venues and the P20 to P1 progression. The 20 showcase tributes and seven international layouts are game adaptations. Cars, character models, landmarks and district layouts are original. The route registry is independent of any real map service.

## Patch sequence

1. Keep the 60 Hz driving state independent of graphics. Add a second city presentation path and preserve simulation, room, garage and driver state during graphics context loss.
2. Expand spatial indexing to a 100 × 100 block grid. Draw the core, nearby exterior kits, street details and gardens with bounded instance pools. Build a local venue directory once and reuse one furnished room scene.
3. Extend the worker’s room dispatch. Reuse the existing database layout for invitations, checkpoint masks, role checks, receipts and host meeting points.
4. Regenerate the Blender cast, packed mesh, wardrobe visibility ranges and shared clips. Upgrade the 26-car save with five new bays in its vehicle build list. Retain the two showcase garages and all existing vehicle IDs.
5. Rebuild the game, exercise both rendering paths and package the Worker and offline version from the same HTML.

## File map and module boundaries

| Area | Entry points and responsibilities |
| --- | --- |
| Shell and boot | `base.html`, `shell.css`, `main.js`, `build.cjs`. Paint the menu first, then create WebGL and compile on demand. The offline HTML embeds all assets. The hosted Worker moves radio audio out of first paint. |
| Loop and input | `main.js` calls `RaceInput.poll`, `simulate`, `advance` or `roam.step`, then `paint`. Raw delta is clamped at 50 ms. Physics steps are 1/60 s with at most two steps per frame. Excess backlog is dropped. Race interpolation restores the simulation transform after display. The sim slows if rendering falls persistently below 30 Hz. |
| Quality and graph | `budgets.js` holds hard stage ceilings. `Quality.stage`, `details` and `record` in `quality.js` set resolution and optional effects. `graph.js` computes a dependency mask using topologically ordered bits. Contact shadows and spray are submitted inside the depth-tested world. Reflection precedes opaque shading. Bloom and the spatial resolve precede screen-space rain and cockpit overlays. P20–P17 draw via Canvas. |
| Rendering | `renderer3D` in `render.js` owns `prepare`, `ready`, `resize`, `render` and `unload`. `world.js`, `venues.js`, `harbor.js`, `marina.js`, `surfacing.js`, `field.js`, `car.js` and `cockpit.js` build geometry, material atlases and instanced draws. `resolve.js` provides contrast-adaptive spatial sharpening, a film LUT and refracted visor beads. The lean shader omits film, sharpness, visor and bloom code. |
| Pools and metrics | `particles.js` owns bounded spray cards, precipitation and spark geometry. `sound.js` reuses oscillator and noise voices. `telemetry.js` tracks requested GL storage and rejects excess calls or instances. `CpuMonitor` measures simulation plus render submission, excluding GPU execution. Use P or F3 to view frame percentiles, resolution, base FPS and cost. |
| Track and driving | `tracks.js` stores control points, metres, camber, elevation, kerbs, DRS and pit zones. `circuit.js` and `track.js` sample the ribbon and simulate the field. `race-weekend.js` handles one-lap qualifying, automatic pit entry, stops and overtakes. `vehicles.json`, `sandbox-physics.js` and `dynamics.js` define vehicles, tyres, assists, heat, aero and wear. |
| World | `roam.js` owns the city render target, depth texture, camera and HUD. `stream.js` fills 9 or 25 cell slots asynchronously in rings, drops stale work and culls by distance and frustum. Each slot reserves 128 records of seven floats. Roads and a coarse skyline remain resident. City content is procedural. No remote asset fetches are needed. |
| Atlas and portals | `districts.js` and `exterior-grid.js` classify each block. `addresses.js`, `destinations.js`, `grand-tour.js`, `atlas-view.js` and `atlas.js` implement selection, nearby interactions, the tour and GPS. `world-index.mjs` exports the registry to `world_mashup.json`. The 364,716 m figure sums minimum street-grid legs between curbside gates, excluding the approach to the first stop. |
| Scenery | `exterior.js`, `exterior-kit.js`, `landmarks.js`, `gardens.js` and `architecture.js` build the two coasts. `interiors.js` and `resort.js` switch furniture sets and hide the outside view. Visitors retain their street position in the network snapshot. `city-canvas.js` and `city-canvas-art.js` reuse the same simulation without a WebGL context. |
| Traffic and events | `traffic-worker.js` uses a transferable Float32Array of 1,024 entries per job with a header, lane decisions and spatial-query results. `city-traffic.js`, `traffic-people.js`, `roam-drive.js`, `city-pursuit.js`, `city-fx.js` and `city-director.js` own signals, pedestrians, search, hazard warnings, activities, checkpoints and ghosts. Late or unsupported workers use the local kernel. |
| People | `make-drivers.py` writes `Drivers.blend` and `drivers-asset.js`. Each packed vertex uses three signed 16-bit coordinates, three signed 8-bit normals and a bone, palette and visibility index. Each rig uses a 13-bone palette. The Blender file contains four cast members and four shared movement clips. `visages.py`, `wardrobe.py`, `motion.py` and `studio.py` regenerate faces, hair, clothing, actions and studio. The packed source includes all outfit and hair choices. Only the selected draw range renders. `gait.js` blends procedural stride, arm swing and foot placement. `neighbours.js` selects local tips. `driver-model.js`, `character-rig.js`, `character-state.js` and `character-wheel.js` apply two-link IK, locomotion, door transitions, poses and slow-motion menus. One, three or six nearby walkers can use detailed geometry. Off-screen characters skip pose work. `driver-card.js` validates local JSON presets. |
| Progress and media | `save.js`, `shop.js`, `garage.js`, `roam-cars.js` and `cloud.js` manage three versioned slots, bay references, builds, economy and encrypted manual backup. `director.js` stores a 480-frame ring with a separate camera path. `challenge.js` and `ghost.js` retain asynchronous challenges. |
| Multiplayer | `live-race.js`, `live-wire.js`, `net-state.js`, `net-meet.js` and `netcode.json` implement local input prediction, interpolation, keyframes and acknowledged deltas. Direct GP updates run at 20 Hz and relay updates at 10 Hz. Convoy snapshots run at 8 Hz with a 170 m area of interest. `room-worker.js` checks rates, lap progress and ordered sectors, and stores bounded latest states. `worker-handler.js` serves HTML and range requests. |

## Tuning and ceilings

The 120-frame histogram is evaluated about every 950 ms. Sustained pressure first gates costly passes, then drops scale in larger steps than recovery. Recovery needs seven quiet windows with low p95-to-median spread. The 40/50 FPS companion settings tolerate mixed refresh intervals. Fixed scale still permits optional effects to shed. GPU storage is an estimate of tracked buffers, 2D textures and renderbuffers. Shader binaries, browser surfaces, driver padding, some texture types and OS memory are outside that figure. JS heap availability is browser-specific.

| Profile | Start | Max draws | Instance submissions | Soft GL threshold | Planar refresh |
| --- | ---: | ---: | ---: | ---: | --- |
| iGPU-Survival | 70% | 155 | 4,608 | 92 MiB | Sheen fallback |
| Balanced-MP | 80% | 196 | 6,400 | 128 MiB | Every third eligible frame |
| High-Upscale | 90% | 248 | 7,800 | 160 MiB | Every second eligible frame |
| Ultra-Ref | 100% | 620 | 10,600 | 224 MiB | Every eligible frame |

The effective race limit is the lower of the profile and stage limits. Cuts and large camera changes can refresh the mirror sooner. A hard GL dispatch breach switches to safe circuit rendering. A lost context switches the city to Canvas 2D. CPU pressure has four levels. Background traffic caps step from 60 to 48, 32 and 18, and walkers from 48 to 32, 18 and 10. Patrol caps step from five to two. Low detail applies further limits. A density of zero removes ambient cars and walkers.

| Stage | Escalation | GL calls | GP cars | Rain | Spray | Sparks | Mirror long edge, px |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| P20 | Base | 0 | 8 | 0 | 0 | 0 | 0 |
| P19 | Color | 0 | 8 | 0 | 0 | 0 | 0 |
| P18 | Wheels | 0 | 8 | 0 | 0 | 0 | 0 |
| P17 | Pixel art | 0 | 8 | 0 | 0 | 0 | 0 |
| P16 | 3D | 240 | 8 | 0 | 0 | 0 | 0 |
| P15 | Light | 250 | 8 | 0 | 0 | 0 | 0 |
| P14 | Textures | 260 | 8 | 0 | 0 | 0 | 0 |
| P13 | Real shapes | 270 | 8 | 0 | 0 | 0 | 0 |
| P12 | Details | 280 | 8 | 0 | 0 | 0 | 0 |
| P11 | Materials | 290 | 8 | 0 | 0 | 0 | 0 |
| P10 | A real track | 300 | 8 | 0 | 0 | 0 | 0 |
| P9 | Sunset | 310 | 8 | 0 | 0 | 0 | 0 |
| P8 | Night | 320 | 8 | 0 | 0 | 0 | 0 |
| P7 | Floodlights | 340 | 8 | 0 | 0 | 0 | 0 |
| P6 | Rain | 360 | 8 | 430 | 0 | 0 | 0 |
| P5 | Reflections | 480 | 8 | 490 | 0 | 0 | 320 |
| P4 | Spray | 510 | 8 | 540 | 72 | 0 | 384 |
| P3 | Sparks | 530 | 8 | 600 | 80 | 40 | 416 |
| P2 | A real camera | 560 | 8 | 648 | 88 | 48 | 448 |
| P1 | Finale | 620 | 8 | 728 | 96 | 56 | 512 |

## Validation record

These are development checks in headless Chrome on the available Mac. They do not establish performance on Intel HD, older i3 CPUs, real phones or congested networks. The 960 × 560 iGPU-Survival tour includes all three laps. The baseline predates the 120-frame window, mesh packing and Evolution grid warm-up. Its effective display cadence and scale differed. A concurrent test is retained to show variability. The slowest histogram bin groups all intervals of 251 ms and above.

| Sample | Scale | FPS | p50 / p95 / p99 ms | Peak GL calls |
| --- | ---: | ---: | --- | ---: |
| P16 baseline | 56% min | 26 | 33 / 33 / ≥251 | 18 |
| P16 V5 tour | 70% | 60 | 17 / 17 / 17 | 18 |
| P1 baseline | 55% min | 30 | 33 / 33 / 33 | 45 |
| P1 concurrent development run | 70% | 29.9 | 33 / 50 / 50 | 45 |
| P1 V5 tour | 70% | 30 | 33 / 33 / 34 | 45 |

Rows marked baseline or concurrent are retained V4 development measurements. The V5 tour uses the iGPU profile at a 960 × 560 viewport.

The separate 640 × 360 meet harness simulates the local car plus 59 nearby moving peers using an in-page relay. It runs 25 district jumps per profile, followed by 120 uncapped frame intervals at a fixed internal scale. The renderer discarded all scene resources at teardown. This covers graphics load, with no claim of 60 simultaneous people connecting to the hosted service.

| Profile | p50 / p95 / p99 ms | Peak calls | Peak visible instances | Tracked GPU allocation |
| --- | --- | ---: | ---: | ---: |
| iGPU-Survival | 16.7 / 16.7 / 16.8 | 36 | 538 | 44,690,750 B |
| Balanced-MP | 16.7 / 16.8 / 16.8 | 47 | 817 | 46,285,610 B |
| High-Upscale | 16.7 / 16.7 / 16.8 | 47 | 817 | 46,106,978 B |
| Ultra-Ref | 16.7 / 16.7 / 16.8 | 48 | 980 | 46,466,058 B |

The harness warms the same 12 m segment before and during the timed run. The samples measure uncapped animation frame intervals in an isolated browser, separate from the game's 30 FPS survival target. Each profile returned to one 4-byte renderer texture and zero buffers after disposal. The room stress test fixes camera orientation between passes so newly visible exterior geometry is not mistaken for a leak.

The full local build hosted one 3D client and one client without WebGL in separate Chrome contexts. Both joined Coast to coast, entered the scout stage and joined free roam. The guest used a host rendezvous. A forced graphics-context loss preserved a free-roam session and allowed entering a house in 2D. A 390 × 844 touch viewport exercised the map and all service types. These checks used the Mac’s browser. The long getaway was completed with scripted states against the in-memory SQLite worker. Multiplayer latency on the public deployment and performance on physical i3 and mobile hardware require separate measurement.

The network harness exercised a simulated 20% loss stream, 30–180 ms jitter and a two-second blackout. Delivered states round-tripped. A local two-seat race also recovered after a 4.3-second forced disconnect and both drivers finished. Invite races have two human seats plus six AI drivers. Convoys are non-contact. The service checks ordered progress and plausible times, while hosts and clients simulate movement. This is suitable for friendly races. No public ranked or competitive anti-cheat service is included.

## Quick verification checklist

| Test | Pass criterion |
| --- | --- |
| `npm test` | See the current count in Release tests.md. Includes 11,000 profile/stage selections, recovery hysteresis, fixed-step guards, save migration, card validation, worker fallback and packet-loss tests. |
| `node browser-check.mjs` | Forced WebGL absence, shader error, timeout and context loss leave playable circuit graphics. Each manual P20 → P1 selection appears and telemetry stays finite. |
| `node tour-check.mjs` | All 20 stages are measured, per-tier calls stay within budget, P1 p95 is at most 55 ms in the local smoke check. The intended 30 FPS pacing is approximately 33.3 ms. |
| `node graphics-check.mjs` | Repeated stage, track, cockpit, room and city passes end with zero Three geometries and textures, zero GL buffers and the one 4-byte renderer placeholder texture. |
| `node meet-stress.mjs mp eco balanced showcase` | At most 128 calls, 60 moving participants, 9 or 25 active cells, no GL errors, no growth in live handles and a 100 ms gross-stall threshold. Use the distributions above to judge actual playability. |
| `node canvas-check.mjs` | 186 overhead views with WebGL disabled, including camera changes, landmarks, driving and walking. |
| `node net-heist-check.mjs` and `node net-heist-check.mjs --canvas` | Two scripted clients finish the short job, restore a dropped guest and join Cruise. The longer route is covered in `coast-heist.test.js`. |
| `node wire-game-test.mjs --drop --finish` | Both local seats resume after the relay drop. Confirmed times appear for both. |

For physical-device signoff, run the tour twice after a cool start, then repeat P1 wet night in both iGPU-Survival and High-Upscale. Record the meter for two laps and compare cold and hot runs. Check touch steering, focus loss, both phone orientations and long thermal throttling. In free roam, switch through six districts at zero and full density, open the two wheels, then enter photo and replay. Repeat the same route after returning to the menu. Use browser allocation sampling to compare retained arrays, timers and worker handles before and after each circuit exit. Look for a plateau after initial caches. Verify browser permissions, steering axes and rumble with the actual wheel.

## Manual play check

- Open Free roam with the performance meter active. Try both iGPU-Survival and High-Upscale, storm weather and full traffic. Compare the p95 and p99 after a minute of driving with the same route at 0% traffic.
- Use the map for a home, shop, resort, showroom, garden and distant pier. Walk or sprint through the entrance area and use the desk or wardrobe. Switch driver and return to the car. Exit to the title, reload and check the current slot.
- In a private room, test a host pin, a guest travelling to that pin, one driver entering a shop, both heist routes, a brief guest disconnection and a crew regroup. Confirm a missed gate blocks advancement and a reconnect does not duplicate rewards.
- On a second run without WebGL, confirm the overhead city, shops, GPS and peer markers still respond. Check P20 through P1 and the rainy circuit separately.

## Scope and constraints

- The 174.24 km² figure describes the urban grid. Procedural coasts extend beyond the last street. A common street plan and repeated geometry keep the resident footprint small. Enterable locations reuse room layouts. Each venue ID has its own visitors and cast in the convoy. A nearby client runs the street simulation and sends updates through the relay.
- The main site streams the selected original radio track. The offline package includes all three. The reference manifest contains user-supplied metadata and unfilled image slots. No clips or frame extractions are distributed.

- Rendering uses WebGL 2, CPU visibility checks, indexed geometry and instanced draws. WebGL has no general indirect command buffer here. The embedded art, atlases and procedural detail use ordinary texture uploads. There is no Basis/KTX2 GPU-compressed streaming pipeline or external map service. See **GPU-notes.md** and **reports/** for the separate draw workload, layouts and measured results.
- Fixed pools cover major simulation, character, camera, traffic, particle and audio work. The application still allocates during UI formatting, network serialization, scene changes, browser internals and some interactions. No end-to-end zero-GC guarantee is made. The traffic worker covers spatial queries and decisions. Rendering, input and network decoding remain on the main thread.
- The Blender drivers are stylized. Stepping, leaning, hood vaults and stumble recovery use procedural poses. Character cards change the built-in rig. They do not import arbitrary skeletons. NPCs use local behavior rules and waypoints. Pursuit hazards are arcade effects. There is no combat mode.
- The replay ring captures your vehicle, controls and weather. It does not rewind the entire simulation. Backups require a deliberate upload and a private recovery code. The service enforces a 192,000-character ciphertext limit. Keep a copy of the code. An oversized save remains local. Never include the code in public screenshots.
- The browser controls compositor sync, presentation and supported gamepad features. The game’s optional sync cap is a software rate limit. Lossless Scaling interpolation is external. There is no native frame generation, vendor temporal upscaler or direct wheel motor control.
