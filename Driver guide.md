# Afterglow / Vesper Bay GP

> GitHub edition · The [public game](https://adhvik2608.github.io/Afterglow/) supports online multiplayer and encrypted saves through an independent [Supabase server](server/README.md). Downloaded HTML supports solo play. Earlier release notes describe the original hosted version.

[Play online](https://adhvik2608.github.io/Afterglow/)

## Release 26 · Movement and contact

Move the mouse over the game to look around without clicking. The camera responds more gently at driving speed. **Home** recenters the outdoor view. **← / →** still steer the car or turn on foot. **0 → Settings → Mouse look** restores Drag if preferred. Older saves switch to Hover once. Touch controls still use swipes and a joystick.

Walk up to the café chairs or waterfront benches to try the new contact physics. Approach at an angle to slide past a corner. Press **Space** to jump onto a clear seat.

## Release 25 · Waterfront lights

[Drive After Hours](https://adhvik2608.github.io/Afterglow/?drive=afterhours) · [Race a friend](https://adhvik2608.github.io/Afterglow/?drive=duel) · [Start a convoy](https://adhvik2608.github.io/Afterglow/?drive=convoy)

**For the first drive**, choose Aurora Reach in landscape. The light show plays over the water at night while the sky is clear. Cross the bridge to see the cables light up. The fireworks respect the device’s reduced-motion preference.

**On touchscreens**, keep steering with one thumb. Slide the other thumb from Gas to Brake and back without lifting it. You can still steer and use both pedals independently. The stick now ignores more accidental vertical movement while you turn sharply. Arrow controls remain in Settings.

**Playing across networks**, open a fresh invitation on the live site. Direct WebRTC and HTTPS fallback work automatically. Both players should refresh before starting. Circuit races are non-contact. Use a convoy to collide with another car. The offline page supports solo play.

## After Hours · Release 23

[Drive Prism Bridge at night](https://adhvik2608.github.io/Afterglow/?drive=afterhours) · [Catch sunrise](https://adhvik2608.github.io/Afterglow/?drive=aurora) · [Host a convoy](https://adhvik2608.github.io/Afterglow/?drive=convoy)

For a short demo, choose **Aurora Reach** in the main menu. Start in landscape on a phone. Wait for the signal, cross the illuminated span and use **C** or **View** to change perspective. After stopping, use **F** or **Exit** to explore. In solo Free roam, **9** visits the bridge while keeping the current weather. The phone’s Weather app lets you change the time and rain.

For online play, have both drivers reload before joining a fresh invitation. On restrictive networks the game can use HTTPS. Keep the game in the foreground. Pick Free roam for contact between players or Neon Rush Duel for a scored race. Use the public site for multiplayer. The standalone HTML is for offline play.

## Competition play · Release 21

[Play solo](https://adhvik2608.github.io/Afterglow/?drive=rush) · [Open multiplayer](https://adhvik2608.github.io/Afterglow/?drive=duel) · [Explore Aurora Reach](https://adhvik2608.github.io/Afterglow/?drive=aurora)

**For a live demo**, start in landscape, hold gas through the countdown and boost past the first gate. Follow the cyan marker and steer gently. Draft behind a rival on the straights. A car directly ahead yields the strongest tow. Brake before turning and let the suspension settle after a kerb. A perfect gate triggers a firework. After the lap, open **Watch highlight**.

**For a two-player race**, choose **Multiplayer → Neon Rush Duel**. Pick a driver name and copy the invite to one friend. They can choose **Join race**, then you both press **Ready**. The first gate is centered between the starting lanes. Race six computer cars, watch your rival’s live score and keep the race open until both finishes are confirmed. Highest score wins. A tie goes to the faster confirmed time. The two humans can draft each other. Their cars are non-contact in circuit modes. Choose Free roam for physical multiplayer collisions.

**For a challenge across time zones**, finish a solo sprint and choose **Share ghost challenge**. Send the full URL including the fragment. It carries the target score and a compact racing line. A friend sees a cyan ghost and a time gap on the 3D course. The ghost fades when it overlaps their car. Old score-only links still work. Use Settings → Personal best ghost to chase a newly saved best locally. A link can be edited, so use it for friendly challenges.

**On a phone**, tap **Auto** in races to hold the gas. Use Brake or pull the stick down to slow, then release to accelerate again. Tap **Gas on** to disengage. Pausing or rotating the device also resets it. Settings includes steering hand, touch sensitivity, joystick or arrows, and vibration on supported browsers. Drag on the side opposite the movement stick to look around in Free roam. The stable camera option suppresses the new aerial bursts and boost trails.

## Neon Rush · Release 20

[Race one lap](https://adhvik2608.github.io/Afterglow/?drive=rush) on the wet Vesper circuit against seven computer drivers. The first gate lines up with the starting car. Hold gas and aim for its orange center. Follow the cyan marker toward the next opening. Spend boost on the straights and lift before changing lanes.

- **Phone** — Push the left stick up for gas and slide sideways to steer. For finer control, hold the separate Gas pedal with your right thumb and use the stick only for steering. Brake takes over from the stick too. Pause and open **Settings → Touch steering** to use arrows. In Free roam, the pedals include Drift. On foot use the movement stick, Run and Jump, and drag the right side to look around.
- **Keyboard** — Hold W or ↑, steer with A/D or the arrow keys, brake with S or ↓ and boost with Shift. C changes view. Esc pauses.
- **Scoring** — A gate is worth 180 points plus speed. A perfect center pass adds 120. The streak bonus rises by 25 per successive gate up to 125. Missing a gate resets the streak. Contact costs up to 250 clean-driving points. A fast lap and a high finishing position also earn points.
- **Medals** — Bronze starts at 1,550, Silver at 2,550, Gold at 3,650 and Platinum at 4,800.
- **Finish** — Watch the highlight in 3D, retry against your best splits, or share your score as a target for a friend. Each challenge is a solo lap. Use **Multiplayer** for a live race.

## City Drive · Release 19

[Start a private convoy](https://adhvik2608.github.io/Afterglow/?drive=convoy) to go straight into the city. Press **F2**, set your driver name and select **Copy link**. Send that private invitation to your friends. Their link takes them into your session. Opening the start link separately creates another convoy. The regular **Multiplayer → Free roam** menu and manual codes still work.

- A cyan seat number marks the driver above a car. Park and press **F**. The car stays parked while the name follows the person with an amber badge. Names are shared with nearby players. Leave the field blank to use the character name.
- **F2** shows the selected connection. **Direct** uses a peer connection, **TURN** uses a configured WebRTC relay, and **Relay** uses HTTPS. The server reading measures city updates. The peer reading, when available, shows the slowest active peer round trip. Public TURN requires the provider settings described in **TURN setup.md**.
- Refresh on all devices before hosting. Different Wi-Fi networks work through the same invitation. If direct traffic stalls, nearby players exchange smaller updates through the server automatically. A very slow link can still make another car appear behind its actual position.
- Cars can bump, spin and damage each other. Slowing down and stopping bumper to bumper is a good first test. Watch for dents and scrapes, then repair them at the garage.
- Try the hedge beside Aurora Reach and the cones at Gantry Works with a friend. Displaced cones persist in that room, even if the original driver leaves. A second driver can kick a settled cone again. Plants gradually recover. Scattered fragments fade.

Keep invitations private. WebRTC connections can expose network addresses to other participants. Only play with people you trust. A private room lasts up to one hour. The host closing it ends the session.

**Try the new collisions.** [Start at Prism Bridge](https://adhvik2608.github.io/Afterglow/?drive=aurora). Follow the road off the bridge and skim a low hedge with one front corner, then cross it head-on. Clipping the edge pulls the nose slightly toward that side. A straight pass costs more speed. Leaves bend and scatter in 3D, and the hedge itself leaves no dents. Watch for the solid palm trunks among the leaves.

Choose **T → Featured destinations → Gantry Works** and approach the cones at an angle. A cone tumbles away. The concrete dividers are solid. Hitting one with a corner loads that side of the suspension and turns the car. Approaching a curb diagonally lets you feel the wheels climb one at a time. Use **G** for the garage if you want to repair damage.

Nearby players share the impact location, material, car damage, foliage compression and displaced cones. Short-lived sparks, sound and some particles vary with the camera and graphics settings. The 2D fallback runs the contact physics with simpler visuals.

To try the controls in **Free roam**, drive with the arrow keys, stop and press **F**. Hold **↑** to walk and tap **←** or **→** to steer around a corner. The mouse can stay still the whole time.

| Action | Control |
| --- | --- |
| Drive | **WASD** or the arrows. Both left and right steer. Hold **Shift** for boost and **Space** for the handbrake. |
| Walk outside in 3D | **W/S** or **↑/↓** move relative to the camera. **←/→** turn in place or while moving. **A/D** move sideways. **Shift** sprints and **Space** jumps. |
| Look | Move the mouse over the game. **Q/E** turn the view on foot. **Home** centers it outdoors. Press **C** to cycle views. |
| Continuous look | Press the **backtick** key to request mouse capture. Press it again or use **Esc** to release. If the browser blocks capture, look works inside the window. Ordinary clicks never request capture. |
| Previous controls | Press **0 → Settings**. Choose **Mouse look → Drag** for button-held look or **On-foot arrows → Sideways** for lateral arrow movement. Each choice saves independently in this browser. |
| Tune movement | **Settings → Movement and view** includes turn speed, stick deadzone, steering response, rumble strength, optional mouse acceleration and individual sensitivity and field of view for four walking cameras. |
| Gamepad | Left stick to move or steer, right stick to look, triggers to drive. **R3** enters or exits. On foot the left face button sprints and the right face button jumps. |
| Touch | Left thumb moves. Push beyond the rim to sprint. Swipe with the right thumb to look. |

### Try the new roads and stunts

Open **8** to inspect the streets and choose a GPS destination. The turquoise curves in the parks are shortcuts. The map, radar and 3D city share the new street bends. Some familiar intersections remain, and the low-power 2D fallback keeps a simpler overhead layout. Shops, jobs and previous destinations retain their addresses.

For the three ramps choose **Free roam → T → Featured destinations → Triple launch**. Approach eastbound in the right lane. Once airborne, trim pitch with **W/S** or **↑/↓**, and roll with **A/D** or **←/→**. Let go to settle the car. For an optional tracking shot, enable **Solo stunt camera** in Settings and use Chase or Wide with Steady camera off. The shot needs a launch around 58 km/h or faster. It eases back after landing. Convoys run at normal speed.

For a deliberate bailout, double-tap **F** or **Exit** within 420 ms while driving on the ground at 29 km/h or faster. Leave space beside the car. Active heist escapes prevent exits. The vehicle parks at the release point. The character can stumble, roll and recover automatically. A single tap at speed keeps you in the car.


## Living World

Start **Aurora Reach** to see Prism Bridge at night. Press **0** or tap the phone on the right. Choose **Weather**, select Heavy Rain, set the clock to 23:59 and pick **Hold time**. Watch the headlights reflect on the bridge. Switch back to Clear and look for spray while the road dries. In a shared Free roam room the host controls the weather.

| Control | What you can do |
| --- | --- |
| 0 | Open or close the phone. Weather, Camera, Delivery, Map, Floors and Settings live here. |
| 8 | Open the detailed map. Drag or use WASD to pan. Scroll or use − and + to zoom. World shows the districts and Locate brings you home. |
| Click a street or door | Choose **Set GPS**, or **Floor plan** at an indoor venue. Zoom in for individual building markers. **Travel** takes you to a selected entrance during solo Free roam. |
| T | Open the original Atlas for scenic destinations, quick travel and tours. Inside a venue, open services. |
| G | Open the garage. You can also stop on a marked Pitlane service pad. For directions, open **Delivery → Route to nearest garage**. |
| Y | Enter, shop or speak. At a stair door, go to the indicated level. At the lift, choose a floor. Press Esc to leave the building. |
| Esc | Back out of the current app, close the map, leave photo mode or release captured mouse look. |

### Try a multi-floor route

1. In solo Free roam press **/**, choose **Aurora Reach**, search **Roastery**, and choose **Arrive**. Press **Y** to enter.
2. Press **8** and select **L2 → Rear room**. The green line points to the lift. Look back toward the entrance to see the metal doors and stair symbol. Walk over and use **Y** or open **0 → Floors** from anywhere inside.
3. Go to **L2** and follow the route through the side doorway to the rear counter. Use **B1** for the motor court or **R** for a roof with a clear landing. The floor choices depend on the building. Open the map and pick **Street map → Clear** to cancel.
4. For co-op, create a **Multiplayer → Free roam** room at the main menu and send the private invite. Meet at the same building and floor. The simulation stays live while either player uses a menu. Each player keeps their own purchases and vehicle.

### Phone and controller

**Camera** offers four looks and a 28–88° lens in the outdoor 3D view. **Delivery** changes a stopped car or brings a car to a nearby clear spot while you are on foot. **Settings** changes radar visibility, direction, detail and camera motion. The controls for driving, walking and racing are below.

On a standard gamepad, **View / Select** toggles the phone. Use the D-pad left and right to move focus, up and down to change a selection or slider, **A** to choose and **B** to go back. On the street map use the right stick to pan, shoulders to zoom and **Pin center** to choose a destination. A physical controller may need a first button press for the browser to detect it.

## Aurora Reach

[Start on Prism Bridge at daybreak](https://adhvik2608.github.io/Afterglow/?drive=aurora) or select **Aurora Reach** on the title screen for After Hours. **Free roam** still starts in Vesper Bay. In solo Cruise, press **9** for Prism Bridge, or **T → Aurora Reach** for seven stops. Choose **Drive back to Vesper Bay** in the river map to return to Broadway. You can also drive straight through. The road east from the original waterfront at Z = −132 leads toward Prism Bridge.

| Control | Action |
| --- | --- |
| Mouse | Move the mouse to look. Switch to Drag in phone Settings if preferred. Press Home to center the camera outdoors. |
| Home | Recenter outside. While driving above walking speed the camera also eases forward after you stop looking. |
| WASD or arrows | Drive, or move on foot. Outdoors in 3D, **←/→** turn on foot by default. Shift boosts or sprints. Space applies the handbrake or jumps. |
| F and C | Leave or board a stopped vehicle with F. Cycle the camera with C. |
| / and Y | Use / to open the city guide. Pick Aurora Reach, search Roastery, select Arrive, then press Y to enter. Press T inside to see the counter, shifts, delivery jobs and available roof lifts. |
| T | Open the map outdoors. Set GPS to drive a route yourself. Fast travel is available during solo exploration. |

**A first drive.** Cross Prism Bridge toward the glass towers. At the far bank follow the river, then set GPS to North Arc. Try a different crossing on the return. At night the cable lights change color between spans. To feel the new grip, use the same corner with and without throttle, then try it again during a storm. A wheel on the shoulder has less grip than one on pavement.

**Multiplayer.** Use Multiplayer → Free roam to create or join a convoy. Travel together from the coastal grid, or use the host meeting point. Nearby drivers share traffic, pedestrians and venue activity. The Aurora Reach link starts solo play. Use a private invitation from inside the game to share a particular room.

## V5.1 · Shared city multiplayer

1. Refresh the hosted game on every device. Choose **Multiplayer → Free roam → Create convoy**. Use **Copy link** and send the invitation privately. Your friend opens the invitation to join automatically. As host, choose **Back to drive**.
2. Start side by side on Broadway. Watch a scooter, a pedestrian at the crossing or a car turning at a light. Traffic reacts to drivers and walkers from either device. A collision with traffic can make that same vehicle stop with its hazards on for the rest of the group. Cars driven by two players also make contact.
3. Open the **City guide** with **/** and choose **Ember Café** in Vesper Bay. Select **GPS**. Drive to the same address, stop, press **F** to get out and press **Y** by the entrance. Look for your friend inside. Press **T** to buy a drink or start a shift. A checkout appears for the other visitor and nearby players outside. Your wallet, purchases and earnings remain private.
4. The host chooses **Garage → Session → Atmosphere** and **Traffic & walkers**. Your solo settings return when you leave. If a teammate drives far away, each area runs its own street. Meet at the host’s location or use the Cruise rendezvous to bring your views together again.

Expect small position differences while updates travel across the network. A late arrival may take a few updates to see everyone. If a connection drops, return to the same tab and choose **Resume private room** within 45 seconds. Leaving as the room host closes the convoy.

## V5.1 · Traffic and pedestrians

**Try Broadway at street level.** Open Free roam, press **G**, select **Session**, and look for **Traffic & walkers**. The default is 56. Raise it for a busier street or lower it for a quieter city. At maximum density, the simulation can run up to 60 local vehicles and 48 sidewalk pedestrians. Graphics and CPU budgets can lower those numbers.

* **Watch an intersection.** Lights progress from green to amber, followed by a brief all-red interval. The next junction can be in a different phase. Drivers signal before moving over, leave gaps behind other cars and wait for people to finish crossing. Try the same place during a storm.
* **Get out with F.** Walk toward someone, slow down and then sprint past. Some walkers look up or step aside. Others keep walking together or stop to chat. Crossings take longer than before. People look for an opening before stepping off the curb.
* **Visit Ember Café.** Approach the register, then stand briefly in a customer’s path. Watch the staff turn to the queue and shoppers work around you. Your existing **Y** and **T** interactions are unchanged.
* **After a crash**, watch the nearby drivers and bystanders. A driver who takes a hard hit brakes, pauses with hazard lights and then tries to rejoin the road. A witness can flinch, turn to look, move away or slow down. A passing engine shifts across the stereo field. Short warning horns obey mute settings.

In a convoy, nearby drivers share the same street activity. Player vehicles use the same collision model as local cars.

## V5.1 · Physics update

**Start in Free roam.** Press **G → Session** and select **Day**. Try the same stretch in **Storm**. Rain increases stopping distances and makes it easier to slide at speed.

| Try this | What to look for |
| --- | --- |
| Accelerate with **W**, then brake with **S** | The nose rises slightly on launch and dips under braking. Hold **S** after stopping to reverse. **Shift** or **X** adds boost. |
| Turn with **A** or **D**, tap **Space**, then steer back as you release it | In the city, the handbrake locks the rear progressively. A short tap is usually enough. Ease back onto the throttle as the car straightens. On a GP circuit, **Space** remains a brake. |
| Choose **Garage → Session → Drift** | Watch the slip angle beside the speedometer. The bar shows which way the rear is moving. If telemetry is on, use the signed angle at the top of the telemetry panel. |
| Turn on **Garage → Driver → Driving telemetry** | On a full desktop view, each bar is the load on a wheel. The white mark is one quarter of the car's static weight. Amber means that tire is near its available grip. The G reading combines braking and cornering. |
| Try a ramp or cross a curb diagonally | Watch the wheels extend, compress on contact and settle. Steering in flight cannot change the path of the jump. |
| Glance off a barrier | A shallow scrape keeps more of your speed. A hit to one corner can rotate the car and dent that panel. Service or claim a repair in the garage to clear it. |
| Stop and press **F** | Sprint with **Shift** and release before the edge. Your character carries momentum through a turn or jump. Rain, steep slopes and hard landings change how quickly you recover. |

Keep ABS, traction control and stability enabled while learning. Switch them off individually in **Garage → Assists** to feel how each changes braking, wheelspin and slide recovery. Your garage keeps each car's damage separately.

## Living City

In **Free roam**, press **/** or select **Map → City guide**. The guide starts with nearby places. Search by name or type and choose any of the 25 districts. Look for the **Lift** label on buildings with a tested rooftop landing.

1. Find **Ember Café** in Vesper Bay. Choose **GPS** to drive there, or **Arrive** to start at the door in solo play. If you drive, stop and press **F** to get out.
2. Press **Y** at the door, or tap the prompt. Look for staff, visitors, display shelves and the passage to the back room. Press **Y** beside a customer to talk or at a counter to use its service.
3. Press **T** indoors or tap **Interact**. Pick **Make a drink**, memorize four items and repeat them for $45 in game cash. A new shift unlocks after 40 seconds of play. Try a drink to refill boost, or take a delivery. Other businesses have their own stock and tasks.
4. Follow GPS to deliver the parcel. Enter the named destination and choose **T → Hand over** for $95. Reopen the guide to track or cancel a delivery. The active parcel lasts for this session. Your garage slot records completed shifts, deliveries and visited districts.
5. Try a **Vesper Bay Tower** with a lift. Press **T → Take the lift to the roof**. Return to the landing, press **Y** and leave the lobby for street level. Walking off an edge still invokes normal falling physics.
6. Search **Star Tide Wheel** in Cape Celeste and choose **Interact → Ride the Ferris wheel**. In 3D, **C** cycles cabin, bay and wheel views. Use the mouse, **Q / E** or touch to look around. **Y** or **End ride** gets off early. The overhead version shows a moving wheel with your cabin highlighted.

**Esc** closes the current panel, or leaves the room when the panel is closed. A captured mouse may need a separate **Esc** first. **T** outdoors opens the original world map. Active jobs and competitive modes keep their own controls. Fast travel stays disabled in a live convoy. Crew members can see you head inside and return. The interior, visitors and shop orders run locally on each device.

The 54,745 in-city destinations include the original 3,312 addresses, 48,603 additional entrances and boarding points, 13 scenic stops and 2,817 field locations. That total includes individual cargo stacks, silos and moored boats. Outdoor stops open themed visitor rooms. The game reuses furnished floor plans and generated window views. Entry happens through a prompt, and a tower visit covers its accessible rooms and any available roof. Decorative doors, windows, individual floors and small props can remain scenery.

## Street update

**Start in Free roam on Neon Row.** Stop, press **F** and walk to Ember Café. Look for its lit entrance under the awning. Use **Y** or the prompt near an active door or display. For a close look at your character, open **Garage → Driver → Portrait**.

| Control | Outdoors and indoors |
| --- | --- |
| Keyboard | Outside, use **←/→** to turn and **A/D** to move sideways. Use **Q/E** for the camera. Inside, **W/S** move and **A/D** turn. |
| Mouse | Move the mouse to look. Switch to Drag in phone Settings if preferred. Press Home to center the camera outdoors. |
| Touch | Move with the left joystick. Push it past the rim to sprint. Swipe the right side of the scene to look while moving. **Cam** changes the view. |
| Shop | Use **Y**, **Enter** or the interaction prompt. **Esc** or **Leave** returns to the street. If the pointer is captured, release it first. |

Moving traffic bikes have helmeted riders. A crew member who dismounts leaves their bike parked. Use the marked approach for each venue. The nearest entrance and shop service appear on screen.

## Graphics

For the most detail, select **Settings → Graphics → Ultra-Ref**. Choose **Garage → Session → Atmosphere → Storm** and drive down the central boulevard. Stop and press **F** to see the paint and glass from outside. Switch to **Day** to see the shadows cast by the buildings. The comparison captures use Ultra-Ref at 1280 × 720, with controlled traffic and the same scenarios in each build. The garage portrait camera was repositioned in this update.

Use **Auto** for a first drive on unfamiliar hardware. **High-Upscale** starts at 90% scale. **Balanced-MP** reserves capacity for other drivers. **iGPU-Survival** uses simpler reflections. Leave **Dynamic scale** enabled if a scene feels slow. The game adjusts selected effects with the graphics profile, browser frame timing and current load.

## V5.1 · Exploring both coasts

Start **Free roam** and tap **O** for Copper Ridge or **Shift + O** for Sunset Dunes. Drive forward between the flags. Watch the reflectors at the crest. Sand slows the car more than the rocky trail. The two routes are also under **Map → Featured destinations**. Use GPS in a convoy, since jumping to a stop is limited to solo cruising.

Press **F** when stopped. Turn with the arrows, move the mouse or press Q and E, then use **WASD** or the arrow keys to move relative to that view. The right stick also turns the camera. Sprint with **Shift**, jump with **Space** or **J**, and return within 4 m of the car to board again. The overhead fallback keeps north at the top.

Press **C** or tap **Cam** while on foot in 3D. The camera cycles through third person, over the right shoulder, wide exploration and first person. A plus marks the centre. In first person, move the mouse to look. The camera pulls in around walls. The overhead fallback has separate room views.

Move into a wall to climb. Keep moving to mantle over the lip. Release movement to hang, hold **Shift** to climb faster or press **Ctrl** while hanging to let go. Walk into water to swim and keep moving to reach the next shore. There is no turnaround at the end of the city. The map lists urban destinations. For a quick way back while exploring alone, press **T** and choose a stop. Return to your car on the same level to board.

Use **Y** at a marked entrance. Walk through the lit arch to find the rear room. Return through the shop and walk out the front or press **Esc** to leave. Cars stay outside. Crew members see your parked car and indoor status.

### Routes to try

Open **T → Featured destinations** during solo Free roam and choose a stop. In a convoy, set a GPS marker instead.

| Stop | Drive |
| --- | --- |
| Eastwind Expressway | Drive east up the four-lane viaduct. Stop on the upper deck and use **F** to step out. |
| Beacon Tunnel | Follow the amber lights north through the lower passage. |
| North Quay ramp | Climb to the T junction. Slow down and turn left or right onto the expressway. |
| Gantry Works | Drive north in the left lane over gravel. Look for the crane and scaffold on your right. |
| Triple launch | Keep straight in the right lane. Hold **W** and let the car settle after each jump. Set traffic to zero in the garage for a clear run. |

Try the side lanes between villas or towers. A shortcut through a courtyard can get you across a block, but a heist still requires all its gates.

## First drive

- **Wet night race** — Choose **Race → Vesper GP → P1 · Finale → Start race**. Hold **W** when the lights go out. Press **C** once for the trackside broadcast and again to follow your car.
- **Graphics progression** — Choose **Evolution** for three laps from P20 to P1. On the title screen, use **[** and **]** or the stage selector for a live preview. **Esc** or **Close preview** restores the cover.
- **Explore the city** — Choose **Free roam** to start in chase view. Press **G** at the title screen or in the city to choose a car. For a first event, try **Session → City events → South express**. Accelerate and follow the cyan route.

The standalone HTML works offline. Use the hosted game for live races, convoys and cloud saves. WebGL 2 enables the chase camera and 3D interiors. P20 through P17 use a canvas. If the browser cannot start 3D or loses the graphics context, the city switches to an overhead view. You can still drive, walk, visit shops, choose a car and join a crew. Reload to retry 3D.

## Exploring Two Coasts

Choose **Free roam → Map** or press **T** while in the city. The city directory covers a 13.2 km square. Islands and water extend beyond it. Its footprint includes water, buildings and scenery. The same street grid links 25 districts. The race circuits load separately.

| Try this | What to do |
| --- | --- |
| Explore with friends | Select **Multiplayer → Free roam → Create convoy**. Copy the invite link and send it privately to your friends. Open the online panel from the Session tab to pin a meeting point or travel to the host. |
| See a landmark | In **Map → Featured destinations**, choose Star Tide Pier, Ocean Drive, Celeste Beach, Red Bluff Station or Mistral Heights. Use **Drive here** in solo Cruise or **Set GPS** to navigate. In the garage, choose **Session → Atmosphere → Sunset** or **Night**. |
| Walk to the falls | Select **Featured destinations → Falls Garden → Arrive on foot**. Follow the lamps forward. Hold **Shift** with **W** to run. Return to the parked car or use the map again. |
| Go inside | Choose a district, select a category or tap a marker and use **Arrive on foot**. Press **Y**, **Enter** or the on-screen prompt at the door. Walk with **W / S**, turn with **A / D** or move the mouse to look. Use **Y** at the desk or activity. Select **Leave** or **Esc** to go outside. Press **F** near your car to get in. |
| Meet the locals | On foot, approach someone on the sidewalk and stop. When the local tip prompt appears, press **Y**. A resident can mark a café, store, park, home or service shop on your GPS. |
| Visit a residence | Pick **Home**. Walk straight to the wardrobe for clothes. The bedroom beyond the wooden screen lets you rest and switch the time of day. Breakfast at the kitchen refills boost for free. |
| Shop | A café espresso costs $8. Market provisions cost $14. Both refill boost. The outfitter changes your clothes. The workshop repairs the vehicle. Race or complete city jobs to earn cash. Look for the Vesper Collection showroom and Aurelia Resort lagoon lounge in Featured destinations. |
| Take a long drive | Choose **Grand Tour** at the bottom of the map. Pass within 24 m of each marker in order. The cyan route and chevron show the next leg. Progress is saved at each stop in the current career slot. Select **Pause** on the map to take a break, then **Resume**. Choosing another GPS target or fast travel also pauses your tour. |

The 150-stop route visits six places per district. Street-grid distance between stops totals 364.716 km. A constant average of 80 km/h would take about 4 hours 34 minutes. Real playtime varies with traffic, driving style, stops, and shortcuts. This is a distance calculation. No real-time completion run was used for the estimate. The title-screen **T** shortcut runs the separate GP graphics benchmark.

The original directory includes 1,361 residences, 1,582 businesses and 369 gardens. The new City guide includes these addresses and the expanded destination list. Walk up to a marked entrance at street level. Small decorations may lack collision.

Fast travel from the map is limited to solo Cruise outside active jobs and police searches. In a cruise room use GPS or the host rendezvous. Other drivers outside see your parked vehicle and an indoor marker. Enter the same address to see one another walking among the staff and customers.

## Driving controls

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate | W or ↑ | RT or A |
| Steer | A / D or ← / → | Left stick or D-pad left / right |
| Brake, then reverse in the city | S or ↓ | LT or B |
| Brake on track or slide in the city | Space | — |
| Boost | Shift or X | X |
| Cycle 3D cameras | C | Y |
| Look behind | Hold R | Hold LB |
| Downshift / upshift | Q / E | GP left stick click / RB |
| Clutch | Hold B while shifting | GP right stick click |
| Pause or open the live race leave menu | Esc | Menu |
| Select a menu item / go back | ↑ / ↓ then Enter or Space / Esc | D-pad then A / B |
| Change rival skill on the title screen | ← / → or A / D | LB / RB |
| Controls / performance meter | H / P or F3 | Pause → Controls or Settings |
| Fullscreen / mute | F11 / M | — |

GP views cycle through Driver, Broadcast, Chase and Wide. City views cycle through Chase, Wide and Driver. Touch controls appear on coarse-pointer devices. Landscape gives you more room.

**Settings → Driving keys** lets you reassign acceleration, braking, steering, boost, shifts and clutch. Pick an action, then press an unreserved letter. Occupied driving keys swap. **Esc** cancels and **Reset bindings** restores defaults. Arrow keys stay available.

Select the gearbox and ABS, traction and stability assists separately in **Settings** for racing and **Garage** for free roam. For a wheel, steer with the first axis and choose **Wheel pedals → Triggers**, **Axes 2 + 3** or **Shared axis 2**. Check the mapping before accelerating. Optional dual-rumble requires a compatible controller and browser. Direct wheel force feedback is unavailable.

## Race weekend

**Race** runs three laps against seven computer drivers. All eight cars are single-seaters. Pick a circuit and stage or use the venue’s recommended Day, Dusk, Floodlit or Rain preset.

- **Qualify first · 1 lap** runs a single lap in traffic. Your position at the line sets your starting place. Choose **Start race** or **Qualify again**. Skip qualifying to start eighth.
- **Drafting** restores boost faster. Stay directly behind another car at roughly 6–23 m. Above 101 km/h, DRS opens automatically in marked speed zones while you draft.
- **Pit strategy** — In a solo Race, press **Y** or use **Pause → Pit strategy** to cycle **Wet → Slick → Stay out**. Request a stop before the final section. Entry and braking are automatic. The 2.8-second stop resets tire wear and temperature. Use Wet for P6–P1 and Slick for P20–P7. The wrong compound reduces grip. Stops are unavailable in qualifying, Evolution, auto tours and live races.
- **Visual stages** — Use **[** or **]** during a solo quick race, or **Pause → Visual stages**. Shore Drive stays at P1. The other eight circuits support all 20 stages and Evolution. Changing rival skill during a race restarts it.
- **Ghosts** — Start eighth and keep the stage fixed in Race, or finish Evolution, to set a personal best and unlock **Copy challenge link**. Share it for an asynchronous race against your cyan ghost. A negative gap means you’re ahead. Enable **Settings → Personal best ghost** to chase your own record. [Try the original Legend ghost on Shore Drive](https://adhvik2608.github.io/Afterglow/#legend).

| Circuit | Game lap | Preset | Driving character |
| --- | ---: | --- | --- |
| Vesper GP | 1.75 km | Rain | Stadium and quick changes of direction |
| Shore Drive | 2.42 km | Rain | Street race, causeway and docks |
| Monte Carlo · Monaco | 2.25 km | Dusk | Tight street turns and waterfront |
| Monza · Italy | 3.09 km | Day | Long acceleration zones and chicanes |
| Spa-Francorchamps · Belgium | 3.56 km | Rain | Forest hills and a compressed climb |
| Suzuka · Japan | 3.12 km | Dusk | Figure eight with a two-level crossing |
| Silverstone · Great Britain | 2.94 km | Day | Airfield sweepers |
| Marina Bay · Singapore | 2.73 km | Floodlit | City walls and quick braking zones |
| Interlagos · Brazil | 2.52 km | Dusk | Rolling terrain and hairpins |

The seven international circuits are hand-designed game approximations. Straights, turns, elevation, banking and speed zones are adapted for play. The layouts use no licensed CAD or telemetry.

## Garage and career

Open **G** and choose a tab. Select **Drive now**, **G** or **Esc** to return to the city.

| Tab | What you can do |
| --- | --- |
| Garage | Browse with ← / → or the collection list. Pick from 31 vehicles including 20 showcase tributes, a single-seater, sedan, SUV, pickup, van, motorcycle, Caldera XII, Riot 427, Mariposa 64, Kitsune RS and Dust Devil X. Hold Space while stationary in the Mariposa to lift the front axle. Star favorites. Choose paint, Matte, Metallic or Pearl finish, decals and a Street, Track or Drift setup. |
| Session | Cruise, run a Heist, score drifts on the Boardwalk or launch north for a traffic-free 402 m Drag. Use six central shortcuts or open the world map for all 25 districts. Pick Storm, Night, Sunset, Day or Cycle. Traffic and walkers range from 0 to 100%, up to 60 vehicles and 48 walkers. |
| Driver | Customize either driver’s build, haircut, clothing style, fabric and cap. Use Portrait for a close-up. Toggle driving telemetry. **Export driver** downloads a Vesper 1 JSON card. Edit the exported template to change alias, build, outfit, cap, skin or hair color. **Import driver** replaces the selected preset. Cards are limited to 4 KiB and use the built-in rig. |
| Mods | Preview estimated crank power, torque, gearing, tire wear and temperatures. Buy up to three engine stages and two rotor upgrades. Change wheels, aero, ride height, spring rate and final drive. The dyno estimates exclude drag and speed limits. |
| Career | Select one of three local saves. Each keeps its builds, drivers, settings, stats and unlocks. Cash, circuit records and city event bests are shared. Changing slots returns you to Cruise. |
| Bays | Store, replace or recall a car in Vesper or Afterglow, or recall a favorite. Each bay recalls the car’s latest build. Pay for repairs or insure a car for $500. **Claim** repairs and recovers it at Neon Row. Finish a heist pursuit before claiming. |

Solo races and city jobs earn cash and about **1 RP per $25** for the active slot. Each garage opens with four bays. At **100 RP** both expand to six. At **250 RP** the Club livery unlocks.

## Drivers and quick actions

Stop and press **F** to step out. Return within 4 m of your parked vehicle and press **F** to enter. Finish an active getaway before stepping out.

- **WASD** moves relative to the outdoor camera. Move the mouse to look around. Hold **Shift** to sprint. **J** or **Space** jumps. Face a low hood from the side to vault it. **Ctrl** toggles crouch. **K** takes cover near your car or a curb. Use **A / D** to move along cover and **W / S** to leave it.
- **V** swaps drivers immediately. Hold **Tab** for the driver wheel to pick Kai, Sol or **Focus** for a short orbit around your vehicle.
- Hold **Z** for **Repair**, **Tow**, **Photo**, **Radio**, **GPS**, **Scan**, **Replay** or **Garage**. Repair opens service and insurance. Tow returns you to the start without repairs. Both actions are restricted during events and pursuits. Scan highlights traffic within 90 m for four seconds.
- Aim with the pointer or use arrows, then release the key to select. **Esc** cancels. On a gamepad hold D-pad down for drivers or up for actions, aim with the right stick and release. **A** confirms and **B** cancels. On touch, tap **Slots** or **Actions**, then a segment.

## City events and GPS

**Garage → Session → City events** lines you up at an event. In Cruise, **Z → GPS** cycles available events from your current location. Follow the cyan route to the start. You can also stop on an event marker for about 1.5 seconds. Leave a convoy or finish a getaway before changing activities.

| Event | Objective |
| --- | --- |
| Red Bluff run | Pass each canyon gate before time runs out. |
| South express | Follow the timed waterfront route. |
| Neon sprint | Beat the coral rival through Neon Row. |
| Stranded driver | Park by the disabled car for 3 seconds. |
| Ember radar | Cross the speed camera at 110 km/h or faster. |
| Marina slide | Score at least 150 drift points near the marina in 35 seconds. |
| Pier patrol | Inspect three docks before the timer expires. |
| Boardwalk after dark | Stop near the wheel and save a photo. |
| Cars & coffee | Park beside the gathering for 4 seconds. |
| The casing | Scout the pickup, collect the take, escape and deliver. |
| Skyline study | Save a photo at the marked North Quay spot. |

Reopen **City events** to cancel a route, view medals and records, or retry after a failure. Timed routes support checkpoint retries and personal-best ghosts. Completed events have a short cooldown.

### Police and City Heist

**Session → Police heat** defaults to Off. In Cruise, speeding, driving against traffic, impacts and entering the restricted port can attract patrols. Watch for roadblocks, spike strips and a helicopter searchlight at higher heat. Reduced detail limits patrols to three cars and walkers to 24. The alert level can still reach five stars.

Choose **Session → Heist** for Diamond Run, Black Box, Deep Blue, After Hours and Last Train. The five jobs repeat. Drive to the diamond to collect the cargo. Police respond during getaways even with ambient heat off. Break line of sight, then stay hidden until the search ends. The rail tunnel or garage can help. Changing paint after losing sight of patrols can clear a search. Deliver the take once clear. If the **Pinned** meter fills, you lose the cargo and can retry.

## Photo, replay and radio

- **I** opens Photo while driving or walking. Drag or use arrows to orbit. Scroll or use **+ / −** to zoom. Cycle **Focus** through Deep, Portrait and Macro. Press **Enter** or **Save photo** for a JPEG. **I**, **Esc** or **Exit** returns to play. On a gamepad, orbit with the right stick, save with A and exit with B.
- **L** or **Pause → Instant replay** opens the director after you drive. It holds up to 24 seconds at 20 samples per second. Drag to orbit, scroll to zoom, scrub the timeline, pause or select ¼×, ½× or 1× speed. **Export path** downloads JSON with inputs, vehicle samples and up to 480 camera samples. Replay covers your drive, without a full traffic rewind or video export. Changing vehicles clears the clip. **L** or **Esc** exits.
- **N** cycles stations. **1–3** select the three 98.5 Synth tracks, **4** GP Live, **5** Rain Room, **6** Bay Scanner and **7** Radio Off. **U** toggles subtitles. **M** mutes all sound. Enable **Settings → Station audio** to tune in. Spoken reports require a local English browser voice.

## Online play

### Run a co-op heist

1. Select **Multiplayer → Co-op heist**. The host chooses **Midnight Relay** for a short city job or **Coast to coast** for a 15.8 km getaway. Create the room and send a private invite link or room code. A crew needs two to four people. The guest inherits the host’s route.
2. Use **Back to drive**. Everyone stops inside the first ring. One teammate steps out with **F** and stands by the amber terminal. At least one driver stays in a car. Hold position until the link completes.
3. Board the cars again and stop in the loading zone. Each driver must pass both marked gates before the crew can leave the next checkpoint. If a driver misses one, circle back. The readiness chips show who is missing.
4. Stop together at the final marker. Midnight Relay pays $8,500 per finisher. Coast to coast takes you through Ocean Drive and Mistral Hills to Star Tide Pier for $42,500 each. The long getaway earns gold within 6 minutes or silver within 9 minutes. The escape timer starts after loading.
5. Reopen the crew panel from **Garage → Session → Co-op heist** to copy the invite or regroup. If you reload in the same tab, use **Resume private room** promptly. A connection has a 45-second recovery window. The host closing the room ends the session.

Teammates share the streets, including pedestrians, traffic and weather. Your car build and damage remain your own. The local benchmark uses parked cars and needs no friends.

### Race a friend

1. On the title screen, choose **Novice**, **Racer**, **Pro**, **Elite** or **Legend**. The host sets skill for both players.
2. Choose **Multiplayer → Circuit race**, a circuit and a stage. Select **Create invite → Copy invite**. Send the unique link privately to a trusted friend. The normal game URL opens the menu.
3. Your friend chooses **Join race**. Both select **Ready**. Keep both tabs active until both cars finish.

Two drivers start behind six computer rivals. You’re orange and your friend is teal. You can draft each other without contact. A positive **FRIEND** gap means they’re ahead by that many metres. The host runs the six rivals.

**Direct** uses WebRTC and can reveal your IP address to the other driver. **Relay** sends positions through the site at a lower rate. Both show estimated round-trip time. Positions can briefly differ on close passes. The server checks distance, sector order and finishes without replaying every input. Use live rooms for friendly competition.

Live races keep running in the leave menu. Rooms last up to one hour. Leaving ends the race room. Create a fresh invite for the next race.

### Convoys

**Garage → Session → Online free roam** offers Cruise, Meet, Drag, Drift and Heist. Choose **Create convoy → Copy code** or paste a private code and select **Join**. Choose **Line up** to reset. Rooms support up to 60 seats for one hour. Nearby players appear as cars or pedestrians and distant players as markers. The host leaving closes the room. Keep the tab active. A seat can expire after 45 seconds of inactivity.

## Saves and recovery

Local saves use browser storage. The garage can import older V4 data and recover a previous valid copy if the current save is unreadable. If storage is unavailable, progress lasts only for the session.

1. On the hosted title screen, open **Settings → Cloud saves**. Leave the code blank and select **Back up**. The game encrypts all three slots, race progress, settings, cash, city medals, records and route ghosts together. Uploads are manual.
2. Select **Copy code** and keep the complete 75-character code private. Anyone with it can restore or delete the backup. Back up again with the saved code to update that copy. Clearing the field creates a new code on the next upload.
3. On another device, paste the code and select **Retrieve → Restore and reload**. This replaces local progress. **Local rollback → Restore and reload** returns to the copy held on that device before the last restore. **Delete cloud copy** leaves local progress intact.

## Graphics and performance

Press **P** or **F3** to see base FPS and target, internal dimensions, scale, p50/p95/p99 frame times, draw calls, instances, estimated GPU storage and JS heap where available. In races the meter also shows speed, gear, RPM, slip and temperatures. In the city use **Driver → Driving telemetry**.

| Graphics profile | Starting 3D scale | Guidance |
| --- | ---: | --- |
| iGPU-Survival | 70% | Start here on older Intel graphics or phones. Simulated reflections and a 30 FPS target on heavier stages. |
| Balanced-MP | 80% | Smaller, less frequent circuit reflections. |
| High-Upscale | 90% | Adaptive spatial sharpening and lighting. |
| Ultra-Ref | 100% | Up to a 512 × 288 reflection and 2048 × 1100 output. |

**Auto** uses local hardware hints. **Dynamic scale → Fixed** keeps the selected profile scale within the resolution ceiling. **Game V-Sync cap** limits scheduling to the estimated refresh rate when enabled. It defaults to off for external capture. Under sustained load, optional effects drop and resolution can fall to 35%. Quality returns gradually. For stutter, try a 55% or 70% scale ceiling, lower traffic and disable bloom, volumetric light or visor droplets. Settings also offers steady camera, color vision options and larger HUD text.

**100 FPS Lock** is a target. Physics runs at 60 Hz. Race motion interpolation smooths positions between steps. **Frame pacing → Lossless Scaling** offers base caps of 30, 40, 50 or 60 FPS. Use Windowed for external capture or Borderless preference for fullscreen. The browser and OS control display sync. Enable frame generation separately in the external app. The meter counts game frames only. A 60 Hz display may pace 40 and 50 FPS unevenly.

**T** on the title screen opens a three-lap Vesper GP auto tour. Export a CSV during or after the tour. Steer, accelerate or brake to take over. Tour times are excluded from records. For a local load test, **Online convoy → Local benchmark** adds 59 simulated cars at Neon Row, even offline. Press **P** for costs, then return to the convoy panel and choose **End test**.
