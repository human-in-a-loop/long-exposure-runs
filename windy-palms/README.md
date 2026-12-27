# Windy Palms

An original free-roam skateboarding game that runs in a phone browser. No timer, no missions you have to do: one open city, eight islands round it, a sea floor to dive to, twenty-seven places to start, and a lot of very large ramps.

Windy Palms is an invented city: a steel-and-brick midwestern downtown with an elevated railway and a river, dropped onto a west-coast beach with palms, canyons and a concrete flood channel. Name, city, parks, characters, art, sounds and music were all made for this project.

## Play

Open `index.html` through any static web server (JavaScript modules do not load from `file://`):

```sh
npm run serve        # prints a local address; open it on the computer or on a phone in the same network
```

Needs WebGL 2: Safari on iOS 15 or newer, or any current desktop browser. On an iPhone, "Add to Home Screen" gives a full-screen version.

### Touch

| | |
|---|---|
| Left thumb | up pushes, down brakes and powerslides, sideways steers and spins in the air |
| Right thumb, pull down and flick up | ollie; the direction you pull from and flick to picks the trick |
| Right thumb, rest on the ground | manual |
| Right thumb, put down in the air and hold | grab; lean it to pick which one |
| Right thumb, hold near an edge | choose the grind |
| Right thumb, rest behind a moving car | hold on to it; lean out and let go to be flung past |
| Round button, when you stand still | get off the board: one thumb walks, the other looks around, a tap jumps, walking into a ledge climbs it |
| Horse button, next to a horse | climb on: one thumb gallops and steers, a tap on the other side jumps, the round button gets off |
| Car button, next to a car | get in: one thumb drives and steers, back brakes and then reverses, a tap on the other side makes it hop, the round button gets out |
| Helicopter button, next to a helicopter | climb in: slide the right thumb up to climb and down to land, the other one flies; the round button up there jumps out onto the board, with a parachute |
| Falling from a great height | one thumb steers the dive; **tap the parachute button**. Nothing opens it for you |
| Glider button, next to a hang glider | pick it up: run off an edge, then push up to dive and pull back to float |
| Walking, rolling or falling into water | swim: one thumb steers, a tap is a big stroke, pushing into a low bank climbs out, the round button goes back to land |
| Down and up arrows, in the water | dive, and come back up; let go and you hang at that depth, and a tap is a big kick |
| Boat button, next to a boat | climb aboard: one thumb steers and throttles, a tap on the other side hops a wave |
| Rod button, with a fishing pole, near water | cast; tap again when something bites |
| On the squid | one thumb steers, slide the other down to dive and up to rise, a tap squirts ink, the round button takes you up and off |

The game shows all of this in a short tutorial and in the trick book in the pause menu. Keyboard and gamepads work too; the menu lists the keys.

### Things to find

- **Big Shoulders**: a 58 m roll-in that throws you over a street.
- **The Spillway**: 50 m of curved dam, then 600 m of flood channel to use the speed on.
- **The Serpent, Gravity Ave and Skyline Drive**: three ways down from the hilltop observatory.
- **The Elevator Shaft**: a vertical drop down the side of a building.
- **Deep Dish** and **The Glazed**: a pizza and a donut, both far too big.
- **The other skaters**: whoever you are not playing is out riding too. Follow one and they show you a line; they have opinions about yours.
- **On foot**: carry the board up stairs, over walls and onto roofs, then drop in from there. Hop on in mid-air if you like.
- **Pocket ramps**: put your own kicker, rail or quarter pipe down anywhere flat.
- **Replay**: the last 12 seconds from five cameras, with slow motion.
- **The traffic**: a loaf of bread on wheels, a marlin, a bus in sunglasses. Rest your right thumb behind one and it pulls you along; they stop for you if you fall.
- **Horses**: eleven of them stand around the city (`src/horses.js`), shown on the map. *Ride a horse* on the map page takes you to the nearest. A horse stays where you leave it and goes home once you are far away.
- **Cars**: six lowrider convertibles that hop on their springs, take ramps and float (`src/rides.js`, physics in `src/core/drive.js`). One is parked right beside the very first start. *Drive a car* on the map page takes you to the nearest.
- **Helicopters**: four bumblebees with skateboards for skids (`src/core/fly.js`). They land on roofs, hills and water. Jump out up there and you drop onto your board, then pull your own parachute; the bee comes down by itself.
- **Skyscrapers and helipads**: five towers between about 170 and 480 m. Each has a lift from the street, or use *Skyscraper helipad* on the map page. Jump off, drop onto the board and pull your own parachute.
- **On every roof** (`src/core/gear.js`, `src/core/jet.js`): a rocket suit that flies at 200 mph; bounce boots (ninety seconds of big jumps, and a fall only bounces); a human cannon that fires you at one of five islands; a box of fireworks; as well as a wing and a fishing pole. Stand in the cannon for a moment to fire it.
- **The parachute is manual**: a red PULL! warning flashes on the way down. Ignore it and you hit the ground.
- **Eight islands** (`src/world/isles.js`, `src/life/tribes.js`): each has its own land, plants, animals and something to ride. Travel from the *Islands* chart on the map page, or go by boat, swimming, helicopter or glider. A boat is tied up at every jetty.
  - **Frostpeak**, the Longscarf Clan: the biggest but one, a 150 m snow mountain with pine woods and igloos, goats, penguins and woolly tuskers, a rim of ice teeth and a ship frozen far up the beach. An ice run goes from the summit into the sea.
  - **Mossgrove**, the Fernfolk: the biggest, a giant forest with treehouses and rope bridges, deer, frogs and enormous snails, pitcher plants, and a wood of glowing mushrooms tall as houses. A spiral ramp winds down the mother tree.
  - **Emberhead**, the Cinder Cooks: a smoking volcano with tortoises, crabs and salamanders, black glass spikes, flowers that stay lit, and four hot spouts that throw you in the air. Skate the crater (the lava throws you out too) and the black lava run.
  - **Red Kite Mesa**, the Kite Riders: red buttes, cacti, balloon plants and balancing rocks, kites and windmills, llamas, long-legged striders and giant beetles. A slickrock ramp drops into a winding halfpipe.
  - **Shellback**: a small island that is a turtle, fast asleep. Roll down its shell, among puff bushes and hopping drumbles.
  - **Glimmer Key**: violet rock, crystals you can see from the city, crystal crabs, and a geode bowl to drop into.
  - **The Boneyard**: a sand bar with a rib cage to skate the length of, a half pipe made from an old boat, and crabs wearing skulls.
- **Diving** (`src/core/swim.js`): in any water deep enough, hold the down arrow (Q or Shift on a keyboard) and you go under in a bubble helmet, with as much air as you like.
- **The sea floor** (`src/world/seafloor.js`, `src/life/floor.js`): the *Sea floor* chart on the map page shows it and drops you over the side. Candy Reef with its blue hole, the Long Crack with its black chimneys and a whale skeleton, three drowned mountains with old stones on the tallest, and the Mirror Pools, lakes of brine on the bottom. The water is in layers in places: a yellow cloud in the hole, a salt line over the pools, a cold blue one among the mountains and a violet one in the crack.
- **Life out at sea** (`src/life/ocean.js`): patches of jellyfish (two kinds sting), shoals of squid, and thirty-five kinds of creature to meet, from seahorses to a blue whale, a few rare ones and a few invented ones. The sea log on the *Sea floor* page keeps count.
- **An island**: a rounded, natural coast with beaches, coves and rocks, and open sea on every side that you can walk into and swim (`src/world/isle.js`, `src/world/coast.js`).
- **The dock and boats**: four speedboats at the dock on the west beach. *Take a boat out* on the map page goes there. Head as far out to sea as you like (`src/world/dock.js`, `src/core/boat.js`).
- **Fish**: ten kinds, from sardines and clownfish to jellyfish, rays, sharks and dolphins (`src/life/fish.js`).
- **Wild islands** (`src/world/wilds.js`): Frostpeak, Red Kite Mesa and Tumblewater are bigger and farther out, with peaks, crevasses, a frozen lake, canyons and sea stacks. The mesa has rattlesnakes (`src/core/snakes.js`) and a wild herd: a horse bucks until you have answered five times, then it is yours.
- **The Drake Passage** (`src/world/seas.js`): the band of long swell between the city and Frostpeak, with icebergs, spray and now and then a rogue wave.
- **More boats** (`src/core/hulls.js`): a fast boat, a slow yacht that the sea can lay over, a tanker stacked with freight that nothing moves, and kayaks that can flip (tap to roll).
- **Northreach** (`src/world/north.js`, `src/core/war.js`, `src/life/war.js`): Port Sunflower, far to the north. Every few minutes, while somebody is near, a Russian attack comes in from the sea with cruise missiles, drones and a landing, and Ukrainian defenders see it off with drones of their own. Nobody is shown hurt. Switch it off under Invasions, or call one with "Invasion up north".
- **Tumblewater** (`src/world/stream.js`, `src/life/river.js`): one river, three big waterfalls and deep fresh pools, from the Spring to the sea.
- **Surfing** (`src/core/surf.js`): take a board from Emberhead, paddle out and wait. A wave comes; the left thumb carves and a tap jumps off the lip.
- **Fishing**: take a pole from the barrel on any skyscraper roof, stand by water or sit in a boat, and tap the rod button to cast. Tap again when something bites (`src/fishing.js`). C on a keyboard, Y on a gamepad.
- **Spearfishing** (`src/core/spear.js`): while diving, tap the sword button (C on a keyboard) to take small fish. It is no defence against anything with teeth: mostly it makes them cross.
- **Rough water and currents** (`src/world/seas.js`): a gale off Frostpeak, a tide race with a whirlpool west of Emberhead, glassy lagoons elsewhere. Currents push swimmers, divers and boats sideways, up or down.
- **Predators** (`src/core/predators.js`): grey sharks, needlejaws, crevice eels and The Grinner, which rams boats. Three hearts; they mend when you are left alone. Boiling chimneys in the Kettle and at the vents scald. The colossal squid keeps everything off, swims twice as fast as it did and keeps you company when you dive. *Sharks* can be turned off in the menu.
- **The colossal squid**: *Summon the squid* on the map page. You ride its head in a bubble helmet. Leave the sticks alone and it swims down to a glowing cave off the east coast; steer and it is yours. The round button takes you back up (`src/core/squid.js`, `src/life/deep.js`).
- **Tsunamis**: every few minutes a wave about 25 m high crosses the island from a random side. In the street you are swept away, a boat rides over it, a rooftop stays dry. *Call a tsunami* on the map page starts one; there is a switch in Settings (`src/tsunami.js`).
- **Chaos by place** (`src/core/zones.js`, `src/chaos.js`): the city keeps falling whales, rubber streets, rocket boards, road rage and the duck. Twisters are on Red Kite Mesa, burning rocks on Emberhead, visitors on Glimmer Key, moon gravity on Frostpeak, and Shellback gets whales far more often. Each card says where you are. *Cause some chaos* still starts any of them anywhere.
- **Hang gliders**: one waits on each helipad (`src/core/glide.js`).
- **Whale rain**: now and then sixty to ninety whales, a couple of them giants, pour onto the city (or Shellback) in about five seconds. Whatever is within 16 m of the ground where one lands is pressed flat, then they swim about in the street and the water, and the city rebuilds itself after 45 seconds or so. *Make it rain whales* on the map page starts one; there is a switch in Settings (`src/whales.js`, `src/core/crater.js`).
- **Water**: the sea, the river and the reservoir can be swum in. *Go for a swim* on the map page takes you to the nearest good spot.
- **Shirt**: everybody wears a printed red holiday shirt until you choose their own clothes on the Skater page.
- **Dares**: 56 optional goals. Tap one in the pause menu and you stand where it starts. Nothing is locked behind them.

## The iOS app

`ios/WindyPalms.xcodeproj` wraps the same files in a full-screen native app with haptics. Open it in Xcode 15 or newer, pick your team under *Signing & Capabilities*, change the bundle identifier (`com.example.windypalms`) and run it on a device. A build step copies the web files into the app, so there is nothing to generate first.

## How it is put together

Plain JavaScript modules and three.js. No build step, no other libraries, no image or sound files: the city, its textures, the skaters, the effects and the music are all generated by code when the game starts.

| Folder | |
|---|---|
| `src/core/` | skating simulation (120 steps a second), collision, trick book and scoring |
| `src/world/` | the city: `layout.js` is the map, `kit.js` the ramp-building tools, `parks/` one file per park |
| `src/render/` | shaders, sky, water, shadows, particles |
| `src/skater/` `src/ui/` `src/audio/` `src/life/` | the rider, everything on screen, everything you hear, traffic and people |
| `src/main.js` | boots it all and runs the loop; also `save.js`, `replay.js`, `dares.js`, `horses.js`, `rides.js` (cars, helicopters and hang gliders), `whales.js`, `chaos.js`, `locals.js` (the other skaters), `camera.js`, `effects.js`, `haptics.js` |
| `tools/` | headless checks: scripted riders, hole and seam finder, screenshots |

`CONTRACT.md` describes coordinates, building rules, budgets and the interfaces between the parts. Read it before adding a park.

```sh
npm test                                    # physics, kit, replay, dares and the rest
node tools/city.mjs --holes                 # whole-city check with random riders
node tools/check.mjs parks/deepdish --plot deepDish
node tools/lines.mjs                        # finds new lines for the other skaters; run it after changing the city
node tools/preload.mjs                      # lists every script in index.html, so that they load side by side; run it after adding one
node tools/shots.mjs --parts terrain,parks/deepdish --cam "200,30,120>200,0,160" --out /tmp/dish
node tools/thumbs.mjs --at deepdish --plan "push 0-6; flick UL 3.4" --shots 3.6 --out /tmp/thumbs
node tools/seat.mjs --port 7101 --out /tmp/me   # keeps the game open to be played move by move; the top of the file says how
```

The tools that open the game or take pictures (`shots`, `play`, `tour`, `thumbs`, `seat`) need Playwright with Chromium; nothing else does.

## Licences of bundled files

- `vendor/three.min.js`: three.js, MIT (`vendor/three.LICENSE.txt`)
- `assets/fonts/`: Bungee and Barlow Semi Condensed, SIL Open Font License 1.1 (licence texts beside the files)
