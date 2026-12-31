# Afterglow vehicle tuning

## Find a service bay

In free roam, pull into a marked **Pitlane** box and stop for half a second. The nearest one to Neon Row is one street west, opposite the workshop at **−124.45, 66**. The orange rails and mint arrows mark the center. Steer clear of the traffic lane, then release the throttle. Leave the bay after service to reset its sensor. The doors behind the roadside signs still lead to the workshop on foot.

Use **G** for the garage anywhere. Drive-in service opens the **Mods** tab and leaves the car in place. The bay stays closed during jobs, drag runs and pursuits. The 422 pads use the workshop addresses in the original city grid. The overhead signs and lane markings use WebGL.

## Build a car

- **Garage** lets you select a vehicle, custom RGB paint, finish, decals, Street / Track / Drift setup, transmission and assists. Wet gloss keeps sharp reflections even in sunshine. Metallic and pearl finishes respond to changing light.
- **Mods** has a boost switch, steering lock, spring stiffness, wheels, aero, ride height, final drive, engine and brake stages. Larger steering lock gives tighter turns for the same input. Start with 100% stiffness. Try a softer setting on bumps or a firmer one to control body roll.
- **Wash** clears road dirt for free. **Repair** clears panel deformation, localized scratches, tire wear and dirt. The button quotes the price before you spend. **Bays** also provides insurance and towing.
- The current save slot stores these settings separately for each vehicle. Old saves default to 100% steering lock and armed boost.

## Drive

| Action | Controls |
| --- | --- |
| Start a burnout | From rest in first gear, hold W and Space together. Release Space to launch. |
| Initiate a slide | Turn at speed and tap Space. Ease off and countersteer as the rear steps out. |
| Boost | Arm boost in Mods. Hold Shift or X on the ground without braking. |
| Trim airborne pitch | W lowers the nose and S raises it. |
| Trim airborne roll | A banks left and D banks right. Release as the body approaches level. |
| Step out or board | Stop and press F. Return within four metres to board again. |

Air controls change attitude without adding altitude or speed. On the ground, surface water affects braking, steering and aquaplaning even after the rain stops. Damp sand packs down, wet grass slides readily and loose dirt throws dust. Burnouts heat and wear the rear tires. Severe body damage reduces power and can produce smoke. Reduced motion and performance settings can suppress particles.

## Delivery and implementation

A phone delivery replaces a stationary vehicle in place. On foot it looks for a clear curb nearby, including along the curved river roads. You stay on foot and board with F. Move away from intersections or obstacles if the dispatcher cannot find space. Pursuits, active events, indoor rooms and moving vehicles restrict deliveries.

- `vehicle-service.js` handles delivery, workshop positions and the stop sensor. The shared marker queries are `serviceZones()` and `nearbyBays(x,z,radius,visit)`.
- `service-bays.js` streams signs and road markings in two instanced draws. `garage.js`, `shop.js` and `save.js` manage tuning and per-vehicle storage.
- `sandbox-physics.js` calculates engine, grip and heat. `tire-forces.js` resolves wheel forces. `vehicle-contact.js` controls flight and landing. `impacts.js`, `roam-cars.js` and `street-contact-fx.js` handle damage and visual effects.

Run the focused checks from the source folder with `node --test vehicle-service.test.js handling.test.js tire-forces.test.js chassis-response.test.js impacts.test.js street-contact-fx.test.js save.test.js`.

## Wheel contact and grip

The four probes in vehicle-contact.js sample vertical support at the wheels. Resolve the road surface from the current elevation first to keep the car on its own level at a crossing. For heading a, longitudinal wheel offset f and track offset r, sample at (x + f sin a + r cos a, z − f cos a + r sin a). Subtract the height under the body to obtain h at each corner.

- Pitch gradient equals (front left + front right − rear left − rear right) divided by twice the wheelbase.
- Bank gradient equals (front right + rear right − front left − rear left) divided by twice the track.
- Each wheel takes the residual h − f × pitch − r × bank. This separates compression from the sustained incline. A wheel beyond a ramp lip can orient the body but carries no tire force while unsupported.

Suspension code integrates hub motion, spring compression and damping per corner. It removes twist from the rigid body and redistributes load during braking or steering. The tire model limits combined acceleration, braking and cornering using vertical load at each contact.

In sandbox-physics.js the normalized water film w ranges from 0 to 1. These multipliers scale available rubber grip before load, vehicle class and edge corrections.

| Ground | Base multiplier | Water response |
| --- | ---: | --- |
| Asphalt | 1.000 | 1 − 0.175w − speed-dependent aquaplaning |
| Dirt | 0.741 | 1 − 0.23w |
| Grass | 0.630 | 1 − 0.42w |
| Sand | 0.680 | 1 + 0.11w − 0.17w² |
| Gravel | 0.710 | 1 − 0.06w |
| Red rock | 0.790 | 1 − 0.06w |
| Shore | 0.810 | 1 − 0.06w |

The normalized asphalt loss from aquaplaning is clamped between zero and 0.48. Its input is (speed in m/s − 37 / (0.42 + w)) × 0.013w. Run `node physics-run.mjs` to measure stopping, acceleration and a repeatable handbrake maneuver on the simulated flat skidpad.
