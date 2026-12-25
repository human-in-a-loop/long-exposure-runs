# Windy Palms: how the pieces fit

An original free-roam skateboarding game for phone browsers. Plain ES modules, three.js r187 vendored in `vendor/three.min.js`, no build step, no other dependencies.

**Windy Palms** is an invented city on **Lake Pacifigan**: a steel-and-brick midwestern downtown with an elevated railway and a river, dropped onto a west-coast beach with palms, canyons and a concrete flood channel. The tone is cheeky, sunny and a little ridiculous.

## House rules

- **Everything is original.** Our own names, characters, art, look, levels, logos and music. Do not reproduce any real game, brand, character, song, sculpture, sign or logo. Landmarks are inventions with their own name, shape and colours (the plaza sculpture is a giant chrome skate wheel; the hill letters are fat coral and turquoise deco blocks on stilts that say WINDY PALMS). Generic things are fine: palms, trains, deep-dish pizza, donuts, ordinary trick names.
- Family friendly. No real people, no real brands.
- Runs at 60 fps on a phone. Budgets are below; they matter as much as looks.
- One owner per file. Only edit files you own. If something shared is broken, work around it and report it.
- Comments say why, in plain words. No model or tool names anywhere in the repository. No third-party downloads.
- Anything under `src/world` and `src/core` must run in plain Node: no `document`, `window`, or canvas. Use `rng(seed)` from `src/core/math.js`, never `Math.random`, so the city is the same every time.

## Coordinates

Metres and seconds. **+X east, +Y up, +Z south.** Yaw 0 faces +Z (south), positive yaw turns left: 90° = east, 180° = north, 270° = west. Builder angles are in degrees, physics angles in radians.

An obstacle's local frame: the rider approaches along **+Z**, +Y is up, **+X is the rider's left**.

## World building

Each piece of the world is a module listed in `src/world/parts.js`. It exports `build(b)` and draws with the shared `Builder` from `src/world/kit.js`. Whatever is solid is exactly what the wheels touch. Read the comments in `kit.js`, `materials.js`, `props.js` and `layout.js` before you start: they are the reference. In short:

- `b.at(x, y, z, yaw, () => ...)` nests transforms, `b.with({ c, mat, ... }, () => ...)` nests styles.
- Style: `{ c: hex, mat: MAT.x, surf: SURF.x, solid, vis, aux, ao, detail }`. `detail: true` for small dressing (hidden beyond about 170 m). Thin rails, coping, posts and tubes are fine detail by themselves; `detail: false` keeps one in sight for good. `solid: false` for anything thin, high up or purely decorative: it saves physics memory and avoids snags. `vis: false` for invisible collision helpers.
- Ramps: `bank kicker quarter half spine loop funbox profile stairs bowl channel pipe`; grindables: `rail ledge coping edge`; `track()` draws long side profiles; `guide()` adds a soft steering line for loops, snake runs and long drops; it works up to 5 m above and below the line unless you give it `h`, and where two of them overlap the stronger one wins. Onlookers keep off guide lines, so one with `k: 0` keeps people out of a bowl.
- `b.sign`, `b.glow`, `b.spawn`, `b.gap`, `b.zone`, `b.lift`, `b.waters.push`.
- Shared plants and furniture are in `src/world/props.js`: `palm tree bush lamp bench planter bin hydrant cone fence lights flag post blob`.

Rules that keep it skateable:

1. Curved rideable surfaces need true normals (the kit does this; for `grid()` return normals when you know them). Facets under about 9° or 1 cm.
2. No gaps, no T-junction steps higher than 1 cm on rideable ground, no two solid surfaces at the same height on top of each other (they flicker and confuse the wheels). Layer paint and markings 1-2 cm above with `solid: false`.
3. Every plot in `PLOTS` is flush with the road at y = 0 along its border, and the park draws its own ground across the whole plot.
4. Leave run-up and run-out: pushing tops out at 9.6 m/s, gravity is 13 m/s² (a drop of h metres gives about sqrt(26 h) m/s), an ollie clears about 0.9 m, a flat landing hurts above 13.6 m/s straight down (7.1 m of free fall), so every big drop needs a sloped landing. A transition of radius R feels right from R 2 (tight) to R 8 (huge); at 20 m/s use R 8 or more.
5. A rider who falls anywhere must be able to roll out: give deep places a way up (transition, bank or `lift`).
6. Every park needs: one `spawn` with a good view of its headline feature and a clean first 10 m (`order` as given in the brief), named `gap`s, a `zone`, a sign with its name, lamps with `glow` so it reads at night, and somewhere mellow for beginners.

### Budgets (triangles added to the builder)

City 60k · buildings 70k · dressing 60k · a big park 25k · a small park 15k · whole world about 450k. Signs share one 2048² atlas: keep to the count in your brief. Glows: at most 60 per part, city 250.

### Tools

- `node tools/check.mjs parks/deepdish --plot deepDish --riders 40` prints size, holes, seams, bad normals, and how random riders fare (bails, stuck spots, airs). Aim for no `problems`, no `stuck`, no `lost`.
- `node tools/shots.mjs --parts terrain,parks/deepdish --cam "x,y,z>tx,ty,tz" [--cam ...] [--tod golden|noon|dusk|night] --out <scratch>/name` saves pictures. **Look at them.** Software 3D is slow and shared: at most a few pictures per run, never leave a browser open.
- `node tools/play.mjs --parts terrain,parks/deepdish --at spawnId --keys "w:0-3,space:2-2.4" --secs 6 --every 1 --out <scratch>/run` plays the real game with keys and saves pictures.
- `node tools/thumbs.mjs --at spawnId --plan "push 0-6; turn 0.5 2-3; flick U 1.6; grab L 4-4.6" --shots 1.8,4.3 --out <scratch>/run` plays the real game with two real fingers at true speed, saves pictures and lists every event the player would see. `--size 390x844` turns the phone.
- `node tools/seat.mjs --port 7101 --out <scratch>/me` keeps the real game open; every `curl -s localhost:7101 -d "push 0-2; flick U 1.4 | 3"` plays on for three seconds and answers with a strip of pictures and the events. Moves for both tools: `tools/plan.mjs`.
- `node tools/tour.mjs --out <scratch>/tour` photographs every start point; `--numbers` prints draw calls and triangles instead, `--spin` the worst of eight directions.
- `node tools/city.mjs --riders 40 --holes --flicker --who` checks the whole city: start points, holes, random riders, and faces that overlap, with the source lines that made them.
- `--extra src/dev/scratch-<yourname>.js` on `shots.mjs` adds a scratch scene (exports any of `build(b)`, `setup({ renderer, data })`, `step(dt, t)`). Delete it when you finish.
- `tools/stage.mjs` boots the real game in Node with nothing drawn or heard: `boot`, `run`, `frame`. `tests/game.test.mjs` uses it to try everything in every state.
- `tools/bot.mjs` has `makeWorld`, `ride`, `flickAt`, `masher` for scripted riders in Node. The way to prove a jump works is to ride it with a script.

## Simulation

`src/core/physics.js` steps at 120 Hz. Input object: `{ steer −1..1 (+ right), drive −1..1 (+ push, − brake), padOn, padX, padY (+ up), padT (seconds held), flick: null | { load, dir, power }, mx, my, yaw, jump, hop }`; the last five are for walking: the thumb as seen on the screen (`mx` right, `my` away from the camera), the way the camera faces, and two one-shot buttons, jump and board on/off. Holding the pad down crouches; letting go upwards pops; resting on the pad on the ground is a manual; holding it in the air is a grab; holding it near an edge picks the grind; resting it within two metres of a moving car's back bumper takes hold of the car (`sk.near` is a car that could be grabbed now; while it tows somebody its box carries `tow: true`). `load` is where the thumb was pulled to (`N D DL DR U UL UR`), `dir` where it went (`U UL UR L R`, or `D DL DR` after an upward pull). `src/core/tricks.js` holds the trick book.

`snapshot()` fields used for drawing, sound and the HUD:
`q p v up f n mode('ground'|'air'|'grind'|'bail'|'foot') speed dir(±1) goofy steer surf time crouch squash push(−1 or 0..1) brake slide sketch airT groundT popped vert landIn height spinV wind trick trickT flip shove nollie grab grabK manual(1 tail, −1 nose, 0) manualT grind grindKind grindSide grindBack grindT tow(0|1) towD(metres so far) towX(−1.5..1.5, across the bumper, + left) bailT wet wallride liftT`, and on foot `walk(0..1 through a stride) footAir(seconds off the ground) skid climb(0..1) climbH`.
`q` turns local axes (+Z nose, +Y up, +X rider's left) into the world. `flip` (about the board's long axis) and `shove` (about its up axis) are extra radians for the board alone. A regular rider stands left foot forward with the chest towards −X; goofy mirrors that; `dir −1` means rolling tail first.

Events: `push slideOn slideOff{dist} manualOn manualOff{dist} bump{speed} curb{h,speed} wall{speed} land{speed,tricks,grabs,spin,spinSide,height,drop,airTime,vert,sketchy,sw,surf,onGrind} settle launch{speed,vert} pop{power} stall dropin wallrideOn wallrideOff trick{id,name} catch grab{name} grabOff grindOn{name,side,kind,surf} grindOff{dist,name} towOn{name,kind} towOff{name,kind,dist,time,speed} gap{name,pts} bail{why,impact,speed,p,v} respawn splash{p,v,speed,after} lost bonk{kind} lift{label} hopOff{speed} hopOn{speed,high} step{speed,surf,side} footJump{speed,surf} footLand{speed,surf,height} climb{h,surf}`, and from the game: `area{name,sub} marker placed`. Combo changes: `add{name,pts,kind} bank{value,count,isBest,items} lose{value}`.

## Module interfaces (called by `src/main.js`)

```js
// src/skater/index.js
export const LOOKS = [{ id, name, tag, ... }];
class SkaterView { constructor(renderer, world, { look }); setLook(lookOrId); reset(); event(e, view); update(dt, view); settled(view) /* ragdoll at rest */; wet /* ragdoll in the water */; focus /* [x,y,z] to watch during a bail */ }
// src/ui/index.js
class UI { constructor(game, root); progress(k, label); ready(state); input(inp, dt, view); wantsUp(); event(e); combo(e); frame(dt, view); paused(on); resize(w, h) }
// src/audio/index.js
class AudioEngine { constructor(game); unlock(); suspend(on); duck(on); volumes({ music, sfx }); station(i); event(e, view); combo(e); ui(kind); life(message); update(dt, view, game) }
// src/life/index.js
class Life { constructor(renderer, data); update(dt, view); enable(on); event(e, view) /* crowds react */; onEvent /* set it to hear about cheers, birds, trains */; note(at); rewind(at) /* replay: cars and trains back to where they were at that moment; without one, the present */ }     // keeps data.world.boxes up to date
```

`game` (see `src/main.js`): `state settings records marker spawns combo view cam r world data portrait times`, and `start() pause() resume() place({spawn}|{p,yaw}|{marker:true}) setMarker() set(key, value) stand()`. Settings keys: `time look goofy assist swap music sfx station quality traffic locals tips buzz`.

A `splash` with `after: true` means the slammed body reached the water after the bail. `data.world.boxes` holds the moving cars and trains near the skater, each `{ x y z hx hy hz yaw vx vz kind horn }` (`vx vz` of a towing car are those of its back bumper); the physics reads it, the sound uses `horn` and the speeds.

Extras on `game` that the interface shows and `src/main.js` runs:

- **Pocket ramps**: `game.drops` is `[{ id, name }]`; `game.drop(id)` puts one down in front of the skater (returns false if there is no room), `game.clearDrops()` removes them, `game.dropCount`.
- **Replay** of the last 12 seconds: `game.canReplay`, `game.startReplay()`, `game.stopReplay()`; while running `game.state` is `'replay'` and `game.replay` is `{ t, length, cam, playing, speed }`, with `game.replaySet({ t?, cam?, playing?, speed? })` and `game.replayCams` `[{ id, name }]`. The skater view, sound and effects are fed the recorded snapshots and events again, so they must depend only on those.
- **Walking** lives in `src/core/foot.js` and replaces the rolling part of the step while `sk.foot` is set. It needs slow, fairly level ground to start; a stride takes steps up to about 0.5 m, a ledge up to 1.2 m is climbed by walking into it (1.4 m above the feet out of a jump), and slopes steeper than about 53° slide. The board under the arm is only drawing (`_carry` in `src/skater/solve.js`).
- **The Locals** (`src/locals.js`): three of the characters you are not playing ride recorded lines near you, with the same physics as you, driven by `src/core/rider.js`. The lines are in `src/world/lines.js`, written by `tools/lines.mjs`, which lets scripted riders loose in the parks and keeps the best. They are only good for the city they were found in: `tests/locals.test.mjs` fails when a change to the city breaks one, and running the tool again fixes that.
- **What is remembered** (`src/save.js`): settings and records live in the browser's storage and, where the page is given `claude.use('db')` and `'user'`, in a private document of the player's as well, because Safari empties the storage of framed pages. Nothing is written there before the old copy has been read and merged.
- **Dares**: optional goals, judged in `src/dares.js` from events, positions and gap names, so renaming a gap can break one (`tests/dares.test.mjs` checks the names, and rides the easy ones). `game.dares` is `[{ id, at, place, text, done }]`, where `at` is a start point's id or `[x, y, z, degrees, speed]`; `game.toDare(id)` goes there and sets the marker; finishing one sends the event `dare{text, place, left}`.

Rendering (`src/render/index.js`): `renderer.scene` for moving things, `renderer.actors` for the skater (gets its own crisp shadow), `renderer.particles.burst(kind, p, v, n, opts)`, `litMaterial({...})` for anything that moves so it shares the city's sun, shadows, lamps and haze, `GlowSet` for halos on moving lights, `G` for the shared uniforms (`G.uNight.value` is 0 by day, 1 at night).

## Look

Golden hour is the default and the signature: peach light, violet-blue shadows, saturated paint, deep teal glass, chrome catching the sun. Shapes are chunky and clean, a little toy-like; detail comes from the shader's patterns, not from tiny geometry. Fonts: Bungee for display, Barlow Semi Condensed for text. Colours come from `PAL`; interface colours: ink `#26222e`, paper `#f6f1e6`, mustard `#f2ac2e`, hot pink `#ff4f8b`, turquoise `#25c0b7`, coral `#ee8468`.
