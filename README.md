# Afterglow — Vesper Bay GP

[**Play on ChatGPT Sites**](https://afterglow-vesper-bay-gp.opalbarracuda256.chatgpt.site/) · [Aurora Reach controls and engineering guide](AURORA.md)

Press **C** during a 3D circuit race to cycle to F1 Special. Press **comma** while driving to toggle mouse steering. Choose Free look or Hold to drag in Pause → Game.

[**Play on GitHub Pages**](https://adhvik2608.github.io/Afterglow/) · [Night drive](https://adhvik2608.github.io/Afterglow/?drive=afterhours) · [Download the game and source](https://github.com/Adhvik2608/Afterglow/archive/refs/heads/main.zip) · [Driver guide](Driver%20guide.md)

![Driving toward Prism Bridge in Aurora Reach with touch controls](docs/after-hours.jpg)

Explore Vesper Bay by car or on foot. Race a circuit, take on a heist, stop at a café or cross Prism Bridge at night. Afterglow runs in a browser with Three.js and supports a keyboard, controller and touch input.

## Play or share

| What you want | How to do it |
| --- | --- |
| Play immediately | Open the **Play** link above. Try Aurora Reach in landscape on a phone. |
| Send a friend one file | Download the ZIP, extract it and send **index.html**. The game, models, fonts and radio are embedded. Open it in a desktop browser with hardware acceleration enabled. |
| Keep an editable copy | Download the ZIP or clone this repository. The source, tests, build tools and multiplayer server are included. |
| Play together | [Start a convoy](https://adhvik2608.github.io/Afterglow/?drive=convoy) or [race a friend](https://adhvik2608.github.io/Afterglow/?drive=duel). In a convoy, press **F2** and choose **Copy link**. Send that private link to the other players. |

Progress is stored in the current browser. Moving between a downloaded file, the original site and GitHub Pages does not transfer a save. Keep any existing progress you care about before removing an old installation.

## Controls

| Input | Driving | On foot |
| --- | --- | --- |
| W / S | Accelerate or brake and reverse | Move forward or back |
| A / D | Steer | Move relative to the camera |
| Left / right arrows | Steer | Turn by default |
| Shift / Space | Boost / handbrake | Sprint / jump |
| Mouse / Home | Look around / center view | Look around / center view |
| F / C | Exit when stopped / change view | Enter a nearby car / change view |
| T / 0 | Map / phone | Map / phone |

The free-roam camera keeps your chosen look angle relative to the car. Steering still changes the direction of travel. Moving the mouse no longer starts a countdown to recenter. The boom shortens for obstacles. Use **0 → Settings** to switch between hover and drag. On a phone, use the joystick, swipe to look and use the pedals with your other thumb.

## Run locally

Use Node.js 22.22 or newer with npm. The preview uses the built-in SQLite module. A warning about experimental SQLite support is normal on Node 22.

```sh
git clone https://github.com/Adhvik2608/Afterglow.git
cd Afterglow
npm ci
npm start
```

Open [localhost](http://127.0.0.1:9112/) and press Ctrl+C in the terminal to stop. The checked-in **index.html** works without installing dependencies. Use **npm run export** to refresh it after editing the source.

## Multiplayer

The public game uses a [dedicated Supabase service](server/README.md). Friends can play over different networks. WebSockets and HTTPS carry game updates when a direct WebRTC connection is unavailable. No local server or ChatGPT site is needed. The [room health check](server/README.md#room-health-check) runs every six hours, even when nobody plays. Supabase can still pause free projects after a week of low activity. Downloaded HTML is for solo play.

For a quick local test, run the local server, open a convoy or duel and paste its invitation into a second browser profile on the same computer. The preview listens on loopback and keeps rooms in memory. Restarting clears preview server data. A localhost invite will not reach a friend on another device.

For your own deployment, follow the [Supabase setup](server/README.md) or run the included same-origin Worker using these steps.

1. Run `npm run export` and `npm run worker` with Bash available. This creates and validates `site/dist/server/index.js`.
2. On a compatible Workers host, create a D1 database and apply `site/drizzle/0000_rooms.sql` and `site/drizzle/0001_chemical_wasp.sql` in order to the new database.
3. Bind the database as **DB**. Publish the generated module with its default fetch handler. Keep the game, radio routes and API on the same HTTPS origin.
4. For networks that restrict direct WebRTC, configure optional [TURN credentials](TURN%20setup.md) as server secrets. The repository includes no provider account or secret values.
5. Open the server URL in two independent browsers, create a fresh room and verify joining, movement and leaving. Share the server invitation for multiplayer.

Read the [network guide](Multiplayer.md) for relay behavior, seats, synchronized objects and limitations.

## Change and export

```sh
npm run export
npm test
npm run worker
```

The export rebuilds **Afterglow.html** and copies it to **index.html**. The latter is the published standalone game. Commit the changed source together with the updated index. GitHub Pages serves the root of **main**. A static mirror needs only index.html. The generated Worker and node_modules stay out of Git.

For further development, share this repository URL and the branch or commit you want to start from. Reproduce a bug with the mode, location, vehicle, camera, input device and steps. Keep examples free of live room codes and credentials.

| Area | Files to start with |
| --- | --- |
| Menu, modes and shell | [main.js](main.js), [base.html](base.html), [shell.css](shell.css) |
| Driving and impacts | [roam-drive.js](roam-drive.js), [vehicle-contact.js](vehicle-contact.js), [solid-contact.js](solid-contact.js), [vehicle tuning](Vehicle%20tuning.md) |
| Walking and camera | [walk-input.js](walk-input.js), [traverse.js](traverse.js), [foot-camera.js](foot-camera.js), [roam.js](roam.js) |
| World and rendering | [surfaces.js](surfaces.js), [river-plan.js](river-plan.js), [climate](Climate.md), [living world](Living%20AI.md) |
| Models and audio | Drivers.blend, make-drivers.py, drivers-asset.js, [audio notes](Audio.md) |
| Multiplayer | [room-worker.js](room-worker.js), [live-wire.js](live-wire.js), [convoy-link.js](convoy-link.js), [wire-preview.mjs](wire-preview.mjs) |
| Build and QA | [build.cjs](build.cjs), [package.json](package.json), [engine notes](Engine%20notes.md), [test report](Release%20tests.md) |

The Blender source is optional for gameplay. Browser checks such as `node drive-input-check.mjs`, `node walk-input-check.mjs` and `node net-heist-check.mjs --queue` need Chrome and the development dependencies. Run the export first.

Third-party font, Three.js and compression library notices are embedded in the HTML build. No additional project-wide license has been selected.
