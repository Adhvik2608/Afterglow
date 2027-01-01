# Afterglow • Aurora Reach
## Driver and engineering guide

[Play on the original public site](https://afterglow-vesper-bay-gp.opalbarracuda256.chatgpt.site/)

Choose **Aurora Reach** for a night launch at Prism Bridge. From solo Free Roam, **9** jumps to the bridge when fast travel is available. The two regions share one world. Cross the river on any of 15 eastbound routes.

| Control | Action |
| --- | --- |
| Pause → Game → Mouse steering | Starts off. Press **comma** while driving to toggle it. Move the mouse left or right to steer. The wheels ease back to centre when you stop. A/D take priority immediately. Right-drag to look around in Free Roam. Adjust sensitivity under Settings → Gamepad / Controls or Camera. |
| Pause → Game → Mouse look | Pick **Free look** to turn with mouse movement alone or **Hold to drag** to turn only while holding a mouse button. This choice is shared with Settings → Camera and Gamepad / Controls and saved on this browser. With mouse steering on, Mouse look still applies on foot. |
| Click the road in Free look | Request continuous turning. Click again to free the cursor. Embedded browsers may restrict turning to the window. |
| Home | Centre the driving or walking view outdoors. Backtick toggles capture. Settings → Gamepad / Controls includes hold to drag, acceleration and per-camera sensitivity. |
| C in a 3D circuit race | Cycle Chase, Wide, Driver’s seat and **F1 Special**. Trackside cameras pan from the approaching nose to the departing rear wing. Each angle dissolves into the next. Settings → Camera → Starting race view selects it at launch. Steady camera raises the low lenses and lengthens the transitions. |
| WASD, Space, Shift | Drive, handbrake and boost. On foot these move, jump and sprint. |
| J while driving | Open the run board. Use Runs or Pause → Night runs on touch devices. On foot J still jumps. |
| T, /, Y | World map, place directory, use a nearby door or counter. T opens services indoors. |
| F, V, G | Enter or leave your car when stopped, switch drivers, open the garage. |
| 0, C, I, L | Phone, camera view, photo mode, driving replay. |
| P | Show frame times and the active outdoor resolve mode. |

### F1 Special

Press **C** in a 3D circuit race until F1 Special appears. One more press returns to Chase. Low cameras cover straights and raised views cover tight bends. A nearby rival widens the shot. The camera responds to the car’s actual position, so slowing down lets a shot last longer.

The camera plan in `broadcast-camera.js` spaces mounts by track curvature. In a handoff, the renderer alternates the two live angles across frames for approximately 0.18–0.23 seconds, or 0.29 seconds in Steady camera. The car switches more quickly than the background to reduce double images. The HUD stays separate. The temporary view is capped at 1920 pixels on its longer axis, or 960 on limited hardware. Each lens updates at half the display frame rate during the dissolve. The main camera returns to its regular rate and resolution as soon as the handoff finishes.

### Night runs

Each of five chapters has five events. Pick any card. Accelerate to start, follow the cyan gate and read the amber turn markers. The timer beside your time is the gold target. The coral rival is a physical driver. It can trade paint, spin and lose ground. It wins by crossing the finish first. Timed runs have a separate time limit of 2.35 times gold. Only the translucent cyan personal-best replay passes through the car in these races. Use Backspace to recover at your last gate. Nine turns offer a gold alternative gate over the shoulder, worth 25% boost. A clean finish pays an extra $750. Each completed chapter unlocks a further 5% boost refill rate in solo Aurora.

A Glass courier crash over 3 m/s of velocity change adds 3 seconds. Charge run centres restore 32% of the boost gauge within 4 m. Drift sprint subtracts 0.55 seconds per qualifying second above 12 m/s and 0.14 radians of slip, capped at 15% of gold. Completing all five runs in a chapter pays a one-time $5,000 bonus in addition to the event payout. Records are local to this browser profile and shared across garage slots. The optional encrypted backup includes the records.

### World and simulation

The map extends from x = 6,611.5 to 20,700 m and z = −6,550 to 6,550 m. This is a **184.56 km² bounding rectangle** including the river, wetlands and cutouts. The original 13.2 × 13.2 km Free Roam rectangle covers 174.24 km². These figures describe map extents including non-drivable water. Aurora contains 25 named districts, 32 travel destinations, 62 curving road centrelines totalling 794.65 km, 901 signal intersections and 8,158 generated building addresses. Buildings reuse furnished interior types. The series adds roughly 60 km of courses, with shared roads.

The source is organized as ES modules in the project root. The files below are the starting points for extending the game.

| Area | Code and responsibilities |
| --- | --- |
| Game loop | `main.js`, `controls.js`, `input-tuning.js`, `walk-input.js` handle state, input and settings. Physics steps at 60 Hz. `roam.js` owns scene setup, camera, HUD and disposal. |
| World | `river-plan.js` defines surveyed roads, 96 m search bins and lot seeds. `river-route.js` routes through a weighted junction graph. `geography.js` maps the old city to display space. `river-chart.js`, `atlas-view.js` and `atlas.js` draw maps from these same coordinates. |
| Streaming | `outskirts.js` recycles a 7 × 7 tile window plus a coarse far mesh. `river-scene.js` refreshes its road window after 112 m of movement. `river-towers.js` queries a 1,192 m radius, refreshes after 52 m on either axis, culls by frustum and selects façade detail. `river-visibility.js` and `instance-range.js` batch objects. |
| Driving | `roam-drive.js`, `sandbox-physics.js`, `tire-forces.js`, `suspension.js` and `vehicle-contact.js` integrate controls, wheel forces, pitch, bank, launch and landing. Vehicle data lives in `vehicles.json`. Render damage is in `roam-cars.js`. |
| Impacts | `impacts.js` sweeps relative translation on four oriented box axes, clips the contact patch, solves coupled normal and friction impulses with mass and yaw inertia, applies spring kicks, then advances the remaining fraction of the step. Walls use separate geometry and prop sweeps. The boxes hold orientation fixed within the sweep. High angular velocity and multi-car piles remain approximations. |
| Street contact | `street-rival.js` steers a physical opponent toward the sampled racing line and shares event car positions with the renderers. `street-bodies.js` separates vehicles and sidewalk pedestrians, applies a speed-dependent impulse and blends a sideways recovery back into the walking route. The player can stumble or tumble when struck. |
| AI | `river-traffic.js` handles queues, pedestrians, skid recovery and signals. `city-traffic.js`, `street-driver.js`, `pedestrian-awareness.js`, `traffic-worker.js` and `city-pursuit.js` handle the remaining road network, hazards and pursuit escalation. |
| Characters and interiors | `character-state.js`, `gait.js`, `balance.js` and `foot-camera.js` handle locomotion, IK, recovery and obstruction. `atlas.js` switches to room-local coordinates. `interiors.js`, `venue-services.js`, `room-life.js` and `indoor-sync.js` handle rooms, counter actions and peers. |
| Activities | `aurora-series.js` samples routes and defines five original chapter briefs. `city-director.js` owns selection → lineup → gates → finish or failure → checkpoint retry. Records store up to 320 position and heading samples. `director.js` controls driving replays. `net-crew.js`, `net-rally.js` and `net-meet.js` contain shared activities. The chapter briefs are text-based. |
| UI and sound | `base.html`, `shell.css`, `garage.js`, `handset.js`, `character-wheel.js`, `city-director.js` and `vector-map.js` implement menus, phone, wheel, HUD and radar. `sound.js` and `field-audio.js` handle engine, radio and spatial effects. The three existing radio tracks are served on demand. |
| Online | `room-worker.js` and `worker-handler.js` back the room and save endpoints. `live-wire.js` uses a WebRTC data channel where available and polling fallback. `shared-city.js`, `net-state.js`, `street-snapshot.js` and `convoy-link.js` maintain authority, remote interpolation and bounded prediction. Traffic x coordinates now allow 2,200,000 cm. Optional direct voice starts disabled. |
| Persistence | `save.js` restores and validates three garage slots. `cloud.js` provides optional encrypted snapshots on this site's own DB. Keep the recovery code private. The GitHub Pages backend remains separate. |

## Graphics implementation

The outdoor game uses Three.js and WebGL 2. It combines forward materials with a deferred screen-space lighting pass. It uses simplified object bounds for a limited set of software ray queries. It does not implement a hardware triangle ray tracer, full multi-bounce RTGI, a separate albedo/metalness G-buffer, AI inference or a guarantee of native 4K quality. The original circuits keep their own renderer. The Canvas fallback uses simplified top-down art.

### Order of operations

1. **Simulation and weather.** Update the clock, steering, animation and road film. Five moving elliptical cells in `climate.js` sample player position in world metres. Radii span 1,680–3,120 m. Smooth overlap drives cloud cover, visibility, wind, rain, lightning and wetness. Aurora menu launches and Cycle enable cells. Explicit weather choices and network authority take priority. The local sky follows the sampled cell. Distant storms are not individually simulated volumes.
2. **Visibility, pose and jitter.** Cull the world, sample the 13-joint pose and wheel state, then draw the sky probe, district lights, instanced scenery and road meshes. Save the unjittered view-projection matrix. Apply an eight-frame Halton sequence in bases 2 and 3, with each axis bounded to half an internal pixel. Rebuild the projection inverse before rendering the main view.
3. **Light cameras.** `city-lighting.js` selects a 768 × 768 directional depth map with four comparison taps in dry sunlight, or a mirrored camera for sufficiently wet roads. The reflection texture is capped at 512 pixels on the long edge and can update less often. Its camera sees the nearby scene layers, including characters. A sky probe and façade approximation cover missing or distant samples.
4. **Scene buffers and materials.** The scene writes linear RGBA16F when EXT_color_buffer_float is available, with a packed 24-bit depth and 8-bit stencil texture. Otherwise the colour target uses sRGB storage with spatial reconstruction. The compact deferred inputs are shaded colour and depth. World position is reconstructed with the inverse matrix. Position derivatives supply an approximate normal. The wetness and rain scalars are shared with materials. Sky, atmospheric scattering approximations, cloud layers and distance fog are composed during scene shading.
5. **Player skin and hair.** `driver-model.js` groups garment, skin and groom triangles in a shared index buffer. The hero makes separate draws with stencil references 1 for skin and 2 for hair on depth pass. Shading uses material IDs in a shared shader, with wrapped colour diffusion, procedural detail, wet highlights and directional hair glints. The stencil serves as a surface tag. Hair is animated geometry with strand-like shading. NPCs reuse the combined fast draw.
6. **Motion and BVH.** `reach-bvh.js` transforms boxes around the car, four wheels, visible driver joints, nearby cars and walkers. A full-output-resolution pass tests reconstructed scene positions against these volumes, storing previous UV displacement in RG, previous view depth in B and actor coverage in A. Static geometry uses camera reprojection directly. The ray tree adds nearby towers and the active gate. At most 48 boxes yield 95 nodes. Refit bounds each frame and rebuild median partitions on count changes or every 16 frames. A 3 × 96 RGBA32F texture holds bounds, escape links and tint.
7. **Deferred ray supplement.** Ultra in the east runs `aurora-resolve.js` at one quarter of internal width and height. Trace a directional occlusion ray, a reflection ray on selected surfaces and one diffuse gather against the tree. Use a 0.13 m origin offset and a 120 m maximum hit distance. The supplement fades from 33 to 72 m of view distance and rejects incompatible depths when enlarged. Off-screen boxes can contribute, but their silhouettes and colours are approximations. Water, glass and car paint also retain their raster or probe shading.
8. **Temporal spatial resolve.** Fetch the jitter-corrected source. Reproject static or moving pixels to unjittered history. Each of two output-sized half-float targets contains exposed linear colour and view depth in metres. Undo previous exposure, clamp RGB to the centre and four immediate neighbours, and blend at most 69% history. Add the depth-checked ray contribution. Exposure follows daylight and lightning with an exponential rate of 2.8/s. This is a deterministic temporal filter.
9. **Cinematic display.** `city-resolve.js` handles distance-aware ambient contact, mild edge smoothing and detail recovery, optional focus blur or highlight bloom, shadow comparison, filmic compression, local grade and display conversion. Cockpit, lens rain and the separate HUD come after history. UI is independent of the 3D internal scale, subject to device pixel and memory limits. Rooms bypass outdoor temporal history.

### Parameters and fallback guards

| Parameter | Value or rule |
| --- | --- |
| Base asphalt RGB | Linear (0.063, 0.073, 0.092) before aggregate, grime, tyre tracks and paint. |
| Water and roughness | Film = 0.045 + 0.89 × wetness. Blend roughness from 0.81 to 0.115 with film × (0.38 + 0.62 × pools). A procedural Fresnel term and perturbed planar UVs control reflections. These are artistic approximations to PBR. |
| Displacement | Six-tap asphalt occlusion march with 22 mm relief. Fade between 9 and 24 m. Refined near-road strips use eleven lateral vertices and up to 16 mm crown. Distant strips use six. Brick and stone retain the existing surface shaders. |
| Rain | Animated radial ripples within 38 m on higher tiers. Residual wetness dissipates more slowly at night. Wet contact lowers friction by up to 24% in the collision solver. |
| Driver rig | Torso 0, head 1, upper arms 2–3, forearms 4–5, thighs 6–7, shins 8–9, feet 10–11, waist 12. Pose and motion proxy share matrices. IK lengths stay fixed. |
| Body | `lifestyle.js` stores weight, target, muscle, fatigue and sweat per driver, bounded to [0,1]. Food and drinks change target. Weight approaches it with a 33 s time constant. Sprinting trains muscle. Impacts and police heat raise fatigue. Rest reduces fatigue and sweat. Garage → Driver offers workout, rest and styling. Shape adjusts trunk, limbs and cheeks. Fatigue affects posture and eye shadows. Clothing and cap changes select packed geometry immediately. Ray volumes track coarse pose, trunk size and cap state. |
| Scaling | High-Upscale starts at 0.90 and Ultra-Ref at 1.00, subject to settings. In roaming the normal adaptive floors are 0.75 and 0.82 respectively. Lower user settings, memory pressure or low tiers can reduce scale further. Capable desktop Ultra can output up to 3840 × 2160 and 2× device scale. |
| Bypass | Mobile, low tier, insufficient float support, stress, memory pressure, replay, previews and some special views use spatial processing. Auto may choose a lower preset. P reports Spatial, Temporal or Temporal + BVH. |

### Reprojection checklist and artifact diagnosis

1. Save the previous unjittered transform and exposure before changing the projection. Update pose, wheel and camera matrices together. Clear the history on the first frame. After resolving the jittered scene, restore the unjittered projection.
2. Use actor motion for coverage above 0.5 and camera displacement elsewhere. Reject old samples at nonpositive expected depth, depth above 0.99998 in the current depth texture, previous UV outside [0.001, 0.999], or depth difference greater than 0.075 m + 1.1% of expected view depth.
3. Compute reactivity as the maximum of 0.88 × actor coverage, edge smoothstep from 0.25 to 1.18, 0.67 × rain and 0.84 × colour disagreement smoothstep from 0.16 to 0.78. Multiply the history weight by (1 − reactivity) and by (1 − 0.92 × motion smoothstep from 2 to 34 source pixels).
4. Reset after a change of view or resolution, a camera cut, a frame longer than 83 ms, more than 6 m camera displacement, absolute quaternion dot below 0.976, landing pulse above 0.16 or impact pulse above 0.2.
5. For trails behind people or wheels, compare Auto against FXAA on the same road. Check for a missing motion volume, wrong previous pose or unexpected history retention during a cut. For exposed background leaking through edges, inspect reprojection depth and the history clamp. For fence or leaf sparkle, start at full resolution, turn down sharpening and check texture minification. For a hitch, compare P's upper percentiles before and after the district boundary and check target reallocations, shader compilation and instance uploads.
6. Reactive detection for glass, hair, vegetation, reflected highlights and fog is partly heuristic. There is no independent, exact velocity buffer for every transparent fragment. The display post-process includes a spatial edge pass. Browser scaling, sample density, animation, performance budgets and motion can introduce artifacts.

## Pause menu and configuration

Open **Esc → Settings**. When the browser owns the mouse, the first Esc may release capture. From the Game tab, Q moves one tab left to Settings. On a narrow screen swipe the category strip. The Map tab opens the world map, Info links to controls and night runs, Game offers resume, replay, restart and exit, and Online opens the existing lobby flows.

| Input | Action |
| --- | --- |
| Q / E or LB / RB | Change top tab |
| Up / Down, W / S, D-pad | Move within the sidebar or the current list |
| Enter, Space, A on a gamepad | Open a category, advance an option or activate an action |
| Left / Right or A / D | Adjust a value or choose a confirmation button |
| Esc, B on a gamepad | Cancel a dialog, leave a category, then back out |
| Mouse | Click a category or row, use either arrow, or click along a segmented bar |

**Settings files.** The source archive contains the complete implementation. `pause-menu.js` owns tabs, focus, binding capture, row rendering, and timed transactions. `pause-menu.css` supplies the responsive layout, selected states, transitions and reduced motion rules. `settings-schema.js` is the runtime catalogue and calculator. Generate the machine-readable defaults, types, ranges, enum values and categories with `node scripts/options-schema.mjs`. `settings.schema.json` describes the settings object. Unknown keys are preserved for compatibility.

**Engine bindings.** `main.js` applies a change to the current game, reconfigures the relevant renderer and inputs, and saves preferences to `vesper.afterglow.racing.v2`. Output resolution, internal scale, graphics preset, aspect, refresh cap, full screen and AA changes use a 15-second preview. Keep confirms and persists. Cancel, timeout or leaving during a pending preview restores old values. Browser rules can prevent re-entering fullscreen without a gesture. The refresh setting caps frames. Physical refresh and presentation synchronization remain under browser control.

**Steering.** In Free Roam and circuit races, `mouse-steering.js` adds horizontal travel once per simulation step. At 100% sensitivity, 155 CSS pixels of movement give full steering. The first 1.2% around centre filters small movements. After 85 ms without movement, the wheel returns smoothly with a time constant of about 105 ms. The response curve softens small corrections at high speed and retains full steering for larger turns. The existing steering rack and tyre model handle the resulting input. The small bar on the Free Roam status panel shows steering position. In a window that restricts pointer capture, move back from the edge or use A/D to keep turning.

**Input.** `controls.js` polls button edges and stick direction. The controller adapter maps shoulder commands to Q and E. Configuring keyboard and mouse swaps occupied keys, supports middle and side buttons, and keeps primary click, secondary drag, Esc, OS shortcuts and system keys available. The main car and door prompts use the binding map. Some help strings still show defaults. The optional vehicle auto-center is off by default. When enabled it starts after two seconds at speeds above 3 m/s. Standard yaw gain is 0.005 radians per CSS pixel, vertical gain is 0.0035 in the car or 0.004 on foot. Mouse acceleration defaults to off. Embedded window look is limited to the browser window. Use click or backtick to switch modes. Release the mouse to reposition at an edge.

**Audio and voice.** `sound.js` controls effects gain, radio playback, speech volume and ambient gain. Headphones use stronger compression. Surround routes delayed ambience to the back channels only if the device exposes six outputs. The music source remains stereo. Phone notifications affect GPS changes. Voice is off by default. Enable it only when you want to communicate with nearby direct convoy peers. Hold the period key to talk, or explicitly choose toggle mode and tap again to stop. The live mic button stops transmission. The browser may ask for microphone permission. Pausing or losing focus stops capture. `convoy-voice.js` and `convoy-link.js` reuse nearby WebRTC links, up to four peers. Audio fades over 9–65 m and uses no HTTP voice fallback or recording. Rooms, unsupported WebRTC devices and incompatible peers may have no voice. A voice connection can remain silent if the host blocks microphone permissions or autoplay.

**Startup and saves.** Choose the main menu, the Aurora story run board, Free Roam or the online lobby. Direct invites and launch links win. Autosave governs the garage profile in `vesper-garage-v5`. Manual Save now checkpoints it. Wallet, leaderboard records and configuration keep their own persistence. Keep existing browser site data. The first migration to this control revision selects Free look. Players may switch back to Hold to drag. The deployment does not transfer or replace GitHub Pages saves.

### Memory estimator

The estimate predicts a working set for the requested settings. The adjacent **tracked** figure uses allocation hooks in `telemetry.js` for buffers, textures and renderbuffers. Driver overhead, shader binaries and private caches are omitted. Neither value reports physical VRAM capacity.

Let P be the aspect-fitted output pixel count divided by 1,048,576, after the output limit, pixel density and maximum width. Let R = P × internal scale². Use 384 MiB on limited devices and 768 MiB otherwise. Green is below 80%, amber is 80–100%, red is over budget.

- Surface estimate in MiB = 12R + 24R for multisampling when selected + 32P for the temporal path or 8P for the spatial path. The temporal prediction requires Auto or TAA, a capable device and a preset above eco or multiplayer.
- Light estimate = shadow level × (11 for high resolution, otherwise 3) + reflection level × 1.5 + 0.5R for predicted Ultra ray passes.
- Asset estimate = 46 + max(16, texture count) × (0.32, 0.78 or 1.45) + 0.063 × max(30, geometry count) + 0.33 × population + 18 × grass level + 10 × tessellation level + 0.36 × (distance percentage + 0.1 × extension percentage). Quality levels run from 0 to 2. Round up the sum of the three estimates.
- These coefficients are heuristics. Presets, scene content, dynamic quality and hardware may cap features. Texture quality changes road mip bias, water affects rain perturbations, and tessellation selects refined road strips. Shadow sizes are 512, 768 or 1,536 on supported devices. Medium proxy reflection and GI range is limited to 32 m. Some settings are specific to Aurora or outdoor play.

### Crosshair component

`crosshair.js` is a standalone ES module with its own CSS. It reads the settings object by reference. `settings-schema.js` includes `reticleSetting` in the catalogue and Display section. During startup `main.js` instantiates one overlay, then calls its update after rendering the world. This simplified integration illustrates the lifetime.

```js
import {crosshair, reticleSetting} from './crosshair.js'
const [key, label, values, names] = reticleSetting
const settings = {crosshair: 'simple'}
const sight = crosshair(settings)
function setTargetMode(index) {
  settings[key] = values[index] ?? values[0]
  // The game calls persist() in the Settings change handler.
}
function afterScene(game, menuOpen) {
  sight.update(game, menuOpen)
}
// At application teardown, call sight.dispose().
```

The DOM overlay is centered with fixed positioning and auto margins. It uses a 4 CSS px gradient dot, 1 px dark outline, frosted highlight and no pointer hit testing. Simple is the default. Complex adds four ticks that move in by 2 px on focus. Exploration opacity is 92%, cockpit 68%, third-person driving 36%, and prompt focus 100%. On entering focus the dot peaks at 106.5% over 190 ms. Reduced-motion preferences disable the pulse. Interaction feedback follows actual prompt availability, including the parked vehicle within 4 m and indoor service, exit, conversation and connector prompts. It uses proximity and prompt context without performing a separate aim raycast. Menus, garage, photos and replay hide the overlay. Rendering it outside the 3D targets avoids temporal trails on the UI. The browser still performs composition.

## Local build and verification

Use Node.js 22.22 or newer and a Bash shell. Run from the extracted Afterglow directory.

```sh
npm ci
npm run export
npm run worker
npm test
node scripts/night-run.mjs 35 29
npm start
```

Open [localhost](http://127.0.0.1:9112/) and choose Aurora Reach. The local server uses a temporary database. The packaged Worker at `site/dist/server/index.js` uses the existing D1 binding DB and migrations `site/drizzle/0000_rooms.sql` and `site/drizzle/0001_chemical_wasp.sql`. The editable source is in the ES modules. Rebuild after changes.

The automated suite covers 407 tests, including mouse steering in both directions at 7, 24 and 52 m/s, circuit driving, input overrides, focus loss and camera separation. Contact tests cover all six street rival routes, repeated impacts at 30, 60 and 120 Hz, parked event cars, front and side hits, a passing car striking the walking player, shoulder contact, and pedestrian recovery. Camera tests project the car’s corners through both views on all nine circuits and their lap seams at 0.8 and 16/9 aspect ratios. They also check timed dissolves at 24, 30, 60 and 120 Hz, close passes, restarts and changing views mid-transition. The opt-in route driver uses steering, throttle and brake with actual fixed simulation steps. In a heavy-rain Daybreak Express run at a 29 m/s target, it cleared 65 gates, recovered once, finished in 241.4 seconds of simulated time and checked late playback of the resulting ghost. This test disables ambient traffic. Physics tick time varied under concurrent test load. The independent run measured 0.066 ms median, 0.265 ms p95, 0.517 ms p99 and a 57.1 ms maximum including cold-start frames. It excludes the renderer.

The in-browser benchmark samples the paused scene for five seconds after a half-second warm-up. A 2560 × 1440 Ultra-Ref test collected 300 frames at 60.0 FPS and 18 ms p95. This single view cannot predict high-speed streaming under heavy rain. Separate browser checks exercised real traffic, a race with a checkpoint restart, fast travel at 390 × 844, crosshair focus, AA changes, controls, memory updates, rollback and persistence. The embedded browser offered window look. Pointer-lock success, physical gamepad edges and mic release were tested with simulated interfaces. Two-device voice, physical controllers, hardware-specific fullscreen and low-end GPU behavior remain unverified.
