# Afterglow V5.1 · Multiplayer · Release 26

> GitHub edition · The [public game](https://adhvik2608.github.io/Afterglow/) supports online multiplayer and encrypted saves through an independent [Supabase server](server/README.md). Downloaded HTML supports solo play. Earlier release notes describe the original hosted version.

[Host a convoy](https://adhvik2608.github.io/Afterglow/?drive=convoy) · [Main game](https://adhvik2608.github.io/Afterglow/)

## Release 26 · Reconnecting during play

The host can negotiate a replacement WebRTC path during an existing duel. The server checks the offer generation before clearing the stored description. Motion sequence numbers and score audits stay in the original room. After a drop, the host retries after 0.55, 2.7, 9.5 and 26 seconds, then waits for an online event. Nearby convoy peers also retry with increasing delays. HTTPS carries movement while a direct path is unavailable. The public site has no configured TURN provider.

## Release 25 · Unequal network delays and one-way loss

The server chooses the freshest eligible peer sequence across parallel motion and regular sync. A fast driver can stay on regular sync while a slow driver requests extra poses. A sync response advertises support again, so an invitation created on an older deployment can acquire the feature. A rejected motion endpoint backs off for 12 seconds on HTTP 400 or 404. Requests that reach the audit rate limit retry with the newest frame. No extra channel can record a finish.

The sender reports estimated upload time plus time spent waiting locally. The guest combines that bounded hint with server dwell and half the receiving request duration to estimate the remaining countdown. The server ignores these hints for scoring. Convoy movement similarly accounts for each peer’s uplink and time spent waiting on the server. Turns and unexpected displacements clear the additional straight-line prediction.

If direct movement updates stop for 440 ms, the next heartbeat asks the peer to publish HTTP updates as well. The control tuple uses sequence −2. A connection probe alone cannot declare direct movement healthy. A newer valid direct pose restores the fast path. This keeps a stalled direction from freezing the remote car while acknowledgments still arrive.

Use `node wire-game-test.mjs --wan --asymmetric`, then add `--rollout` to inject unsupported motion responses. For two Chrome clients use `node duel-check.mjs reports/link --handoff` or `node duel-check.mjs reports/relay --relay --jitter`.

## Release 23 · Relay timing

During a race, an HTTP request taking over 145 ms on the smoothed path can activate a second lane for motion. The server advertises support on create and join. The lane uses the existing authenticated room, at most four in-flight requests per client, a 90 ms minimum send interval, an 1800 ms timeout and a retry delay up to five seconds. It pauses during sync errors or direct play. The regular sync still owns the seat heartbeat, score, splits and finish. This adds requests on slower networks and is intended for small groups.

A `race.pulse` request includes the code, host flag, private seat token and a complete v3 frame capped at 1800 characters. The endpoint checks frame dimensions and values, requires two live seats and stores the latest sequence, receipt time and frame for each seat with a conditional update. Stale or duplicate motion cannot replace a newer pulse. The client compares sequence numbers across every transport. Parallel motion expires after 1.1 seconds and does not keep a seat alive. The guest refines the countdown using server dwell and measured request duration, freezing adjustments in the final 950 ms. One-way delays can differ.

Convoy drivers use the same contact authority as before. A parked pair sends fewer extra motion requests. When recent samples agree on a straight trajectory, the client gradually reduces buffering. Braking, a turn or an unexpected displacement restores the conservative target. Periodic world updates require one outstanding request at most. The 8 Hz scheduler subtracts time already spent waiting for the server.

TURN needs a configured provider. The public tests cover direct WebRTC and HTTPS. See **TURN setup.md** for provisioning.

## Competition play · Release 21

[Play solo](https://adhvik2608.github.io/Afterglow/?drive=rush) · [Open multiplayer](https://adhvik2608.github.io/Afterglow/?drive=duel) · [Explore Aurora Reach](https://adhvik2608.github.io/Afterglow/?drive=aurora)

**For a live demo**, start in landscape, hold gas through the countdown and boost past the first gate. Follow the cyan marker and steer gently. Draft behind a rival on the straights. A car directly ahead yields the strongest tow. Brake before turning and let the suspension settle after a kerb. A perfect gate triggers a firework. After the lap, open **Watch highlight**.

**For a two-player race**, choose **Multiplayer → Neon Rush Duel**. Pick a driver name and copy the invite to one friend. They can choose **Join race**, then you both press **Ready**. The first gate is centered between the starting lanes. Race six computer cars, watch your rival’s live score and keep the race open until both finishes are confirmed. Highest score wins. A tie goes to the faster confirmed time. The two humans can draft each other. Their cars are non-contact in circuit modes. Choose Free roam for physical multiplayer collisions.

**For a challenge across time zones**, finish a solo sprint and choose **Share ghost challenge**. Send the full URL including the fragment. It carries the target score and a compact racing line. A friend sees a cyan ghost and a time gap on the 3D course. The ghost fades when it overlaps their car. Old score-only links still work. Use Settings → Personal best ghost to chase a newly saved best locally. A link can be edited, so use it for friendly challenges.

## Drive together

Open the host link once. Press F2, enter a display name and choose Copy link. Send the resulting private link to the other drivers. The game joins them in the street. The host link itself starts a new session. F2 reopens the panel for invites, navigation, name changes and leaving. A guest joining a distant host in Cruise gets a one-time arrival near the rendezvous if still stationary. Use manual codes for the older Join flow. Support for the existing heist, shops, weather, maps, garage and solo save slots continues.

Keep invites private. A guest link grants access to that room. Player names, vehicle appearance and motion are visible to nearby peers. WebRTC can reveal network addresses to peers. Never share a seat token or save code. The server does not send private seat tokens to other players. Closing a room removes the shared prop row. A seat can be resumed for 45 seconds after a connection loss. Rooms last at most an hour.

## Run a localhost room

1. Extract the source ZIP. In a terminal open the Afterglow directory. Use Node 22.13 or newer with npm and built-in SQLite support.
2. Run `npm ci`, then `npm run build`. This produces the standalone Afterglow.html.
3. Run `npm run preview`. Keep the terminal open. The preview uses an in-memory database. Stopping it drops local rooms and test backups.
4. Visit [localhost](http://127.0.0.1:9112/?drive=convoy) and copy the invitation into another browser profile on that computer. Loopback URLs point to the device opening them. For other computers use the hosted site.
5. For the deployment artifact, run `npm run worker`. The bundled Worker needs the existing DB binding and migrations in site/drizzle. The preview server binds only to loopback. An HTML-only static server supports solo play.

## Replication and ownership

| Layer | Code | Responsibility |
| --- | --- | --- |
| Lifecycle | net-meet.js, shared-city.js | Create, join, resume, poll, release and settle the in-flight request before leaving. Each session receives a generation number. |
| Room | room-worker.js | Authenticate each seat, reject stale sequences, reconcile the room, persist the prop revision and distribute targeted offers and answers. |
| Visibility | room-worker.js, convoy-link.js | A 96 m cell with two neighboring cells on each side covers at least 192 m. Near car and foot samples use a 170 m radius. Distant markers update every eighth relay tick. Street groups split at 200 m. |
| Transport | convoy-link.js, net-state.js | Up to four nearby direct links per driver. The lower seat offers an unordered WebRTC data channel with zero retransmissions. Same-machine preview needs no STUN. Hosted connections use the existing Cloudflare STUN service. The relay stays active when a direct link is unavailable. |
| Motion | net-state.js, motion-window.js, relay-motion.js | Advance one sender timeline for all three routes. Use a bounded sample history, interpolate poses and limit corrections. |
| Contact | player-contact.js, impacts.js, prop-sync.js | Predict impact against an oriented proxy and settle the impulse pair through a shared server record. Dents and scratches each use four bytes. |
| Props | cone-flight.js, workzone-contact.js, prop-sync.js | Both the relay and clients evaluate the same trajectory at room age. The server verifies the previous cone hit and resolves changes using compare-and-swap. Each cone keeps its latest launch until struck again. Clients retry unacknowledged contacts. |
| Scenes | foliage-response.js, gardens.js, river-scene.js, street-contact-fx.js, city-canvas.js | The last 40 recorded foliage contacts recover over 18 seconds. Up to 24 harder contacts leave debris for 30 seconds. Nearby geometry uses up to eight brush influences and 128 deterministic fragment slots. |
| Simulation | street-snapshot.js, indoor-sync.js, room-peers.js | A neighborhood source simulates local traffic and NPCs. Players in the same venue share an interior cast. Existing heist objectives and payment receipts stay with the server. |

## Relay selection

See **TURN setup.md** for activation. The Worker advertises TURN when configured. `turn-issuer.js` checks active seats and issues temporary credentials. `ice-path.js` shares the lookup across connection attempts and checks the selected candidate pair. Both `live-wire.js` and `convoy-link.js` allow ICE to select a direct or relayed path. The public deployment started with no TURN provider.

## Cross-network playback

The direct channel targets one pose every 31, 64 or 122 ms as distance increases. After 235 ms without a new direct sample, the nearby relay takes over. Ordinary city updates continue to carry a slower baseline. Direct handshakes can gather candidates for up to 3.2 s while the game remains playable.

The authenticated `convoy.pulse` endpoint carries session ID, a timestamped pose, optional walker, car elevation, sideways speed, angular velocity and vertical speed. It can include a short collision hint addressed to one seat generation. One conditional database statement accepts increasing timestamps, rate-limits writes and returns up to 12 nearby poses within 170 m. The client schedules requests every 94, 146 or 244 ms across the 55, 100 and 170 m bands. It caps concurrent requests at four and backs off on failure. Pulses cannot advance missions, change traffic ownership or hold a seat open.

If poses stop arriving in one direction, the affected peer sends an eight-byte request carrying marker 1702 and the target generation. The recipient keeps publishing HTTPS poses for 820 ms even when inbound WebRTC is healthy. Requests repeat at most every 240 ms until recovery.

Each peer keeps 18 samples. The playback cursor estimates clock offset from arrival times and never replays an older sample after switching routes. The delay target ranges from 28 to 99 ms on a direct link and 75 to 215 ms over HTTPS. These are buffer targets, not round-trip times. Position uses cubic Hermite interpolation with limited tangents. Rotation follows the short arc. During gaps, prediction uses velocity and turn rate with decaying motion beyond the horizon. For delayed HTTPS motion the cursor gradually recovers a fraction of measured latency, capped at 125 ms. Long outages or deliberate fast travel can still require reacquisition.

## Crash confirmation

The initiating client sends a contact immediately with up to two extra copies on the unreliable channel. A 430 ms fallback hint can carry the same event number. The normal room request retries the event and submits the corresponding paired impulses for confirmation. Spatial, time, generation and elevation checks reject stale reports. While the players remain in contact, local suppression prevents a second impact from delayed overlap.

The server accepts the first valid type 25 proposal in a 950 ms window for a pair of seat generations. The ordinary ten-integer prop write gains nine fields, in order, for target seat, sender and target generations, then X/Z velocity change in cm/s and yaw change in mrad/s for each car. The confirmed record inserts the authenticated seat just before wetness. Nearby clients read the same sequence, point, room time and impulse pair. Each participating driver subtracts its prediction before blending a capped residual over at most 280 ms. The correction never writes a position. Particle timing and damage can differ between drivers.

## Binary layout

The direct pose is a big-endian DataView. Each sample stands alone so a lost datagram does not invalidate the next. A car uses 32 bytes. On foot it uses 52 bytes including the parked car. The send interval is at least 31 ms within 48 m, 64 ms within 105 m and 122 ms further out. Browser scheduling can lower the actual rate.

| Byte offset | Type | Meaning |
| --- | --- | --- |
| 0 | u32 | Sender monotonic milliseconds in release 18, sequence for legacy peers |
| 4, 8, 12 | i32 | Car X, Z and elevation in cm |
| 16, 18 | i16 | Heading in mrad and speed in cm/s |
| 20 | u32 | RGB paint |
| 24, 25 | u8 | Model and flags for brake, on foot, slip, inside |
| 26, 28, 30 | i16 | Side velocity in cm/s, yaw rate in mrad/s and vertical speed in cm/s |
| 32, 36, 40 | i32 | Walker X, Z and floor in cm |
| 44, 46 | i16 | Walker heading in mrad and speed in cm/s |
| 48 | u16 | Jump height in cm |
| 50, 51 | u8 | Character, outfit and hat bits, then one reserved byte |

A direct contact is a separate 56-byte Int32Array. Its marker is 1701 followed by the 13 integers in the relay impact record. The HTTP relay uses the eight-field pose in netcode.json, delta masks relative to an acknowledged keyframe, a new key at least every 16 sequences and a maximum target of eight polls per second. Prop writes carry object or contact type, sequence, room milliseconds, XYZ in centimetres ordered X/Z/Y, direction in mrad, signed speed or strength, previous cone sequence and wetness. The server adds the authenticated seat. Unchanged revisions and cells suppress duplicate prop snapshots.

## Verification and limits

Run `npm test`. With Chrome installed, run `node convoy-check.mjs`, then repeat with `--mixed`, `--mixed --relay` and `--mixed --relay --wan`. Also run `node world-check.mjs --river --mixed` and `node net-heist-check.mjs`.

This is a client-predicted game for private groups. Network delay, input timing, camera position, graphics quality and brief speculative effects can cause differences. The relay safeguards shared events but does not run a fully authoritative rigid-body simulation. Opposite ends of a collision can estimate slightly different impulses. Foliage recovery and fragments use capped histories. Buildings and permanent barriers remain solid. Very restrictive networks may block direct links, and the live site still needs a provider key to enable TURN. Performance with 60 physical devices has not been measured.
