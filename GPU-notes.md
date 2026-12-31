# Geometry and effects audit

## Renderer

- Vesper GP keeps one contiguous interval in a wrapped index buffer for each of six static batches. Forty-nine conservative sector spheres trim the fog-limited interval against the camera. The same interval feeds the tangent-plane reflection. Rival cars share three levels of detail. Distance and camera tests run before instance transforms. City chunks pass a fog distance check, a sphere test and an axis-aligned box test.
- WebGL 2 uses CPU visibility checks and GPU instanced batches. There is no indirect command buffer. Crowd and skyline details use painted atlas surfaces. Distant vehicles use simplified bodies. The engine keeps the full eight-car simulation even when some cars are invisible.
- Static car positions, world transforms and track-space road UVs use FP32. Normal vectors use SNORM16. Linear tints and atlas UVs use UNORM16 for unit data, with half-float fallback for repeated UVs and out-of-range data. Wheel offsets and part IDs use FP16. Screen streaks use two FP32 coordinates and UNORM16 RGB. Road batches omit vertex color. Plain untextured walls omit UVs.
- Road programs use VESPER_CITY, VESPER_FLOODLIGHTS and VESPER_WET_ASPHALT. The wet variant starts at P5. A single low-resolution planar reflection falls back to a scrolling strip with Fresnel and rippled puddles. The fallback skips six road texture reads. Pressure changes uniforms and instance counts without generating a new shader. Further defines include VESPER_BRAKE_GLOW for rivals, VESPER_SPRAY for wake coverage and VESPER_RAIN_STREAKS for projected screen lines. The renderer prepares scene and precipitation programs before driving.
- The nearest visible lamps win a fixed pool. Low, regular and full detail permit 0/12/24 shafts, 0/48/96 broad halos per layer and 0/112/240 small highlights per layer. The fallback retains baked lamps and window glow. Spray shares the internal scene resolution. One instanced plume batch uses size, speed, distance and alpha cutoffs. Rain, sparks and velocity streaks share one line buffer. The lower of the stage and detail ceilings wins. See budgets.js and gpu-packing.js.

## Local measurements

Run `node gpu-cost.mjs` for the P1 Vesper GP chase camera at 640 × 360. The workload uses eight cars, active rain, braking, boost and sparks. Eight warm-up frames precede 36 measured frames. Each frame includes a synchronous one-pixel readback to wait for GPU work. Results below compare the local pre-change and optimized builds, including concurrent renderer updates.

| Profile | Mean draws | Mean triangles | Tracked bytes | p50 ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| iGPU before | 44 | 76,402 | 48,107,323 | 1.5 | 4.1 |
| iGPU after | 44 | 61,799 | 45,614,351 | 1.4 | 4.5 |
| Ultra before | 89 | 204,730 | 49,536,081 | 2.2 | 6.1 |
| Ultra after | 89 | 150,934 | 47,050,701 | 2.4 | 6.2 |

The low profile retained readable light ribbons and thinner spray. Ultra showed reflected pit walls, sharper lights and denser mist. Submitted triangles fell by about 19% and 26%. The short headless Chrome measurements showed no p95 speedup. They cannot predict displayed FPS on an older Intel GPU or a phone.

`node --test gpu-packing.test.js` checks attribute decoding, lamp selection, synthetic demand from 60 simultaneous emitters and repeated spark bursts. Each stage respected its ceilings. The synthetic test exercises the limiter only. Live GP races have eight cars. `node graphics-check.mjs` exercised stage and venue switches plus city unloads. All returned to the renderer baseline of one 4-byte texture with zero geometry buffers and depth surfaces.
