# Add-on packs

Windy Palms is a skate and roam game that runs in a phone browser: plain ES modules, no build step, three.js, a 120 Hz
physics loop. A **pack** is one file under `src/packs/` that adds places, vehicles or kinds of trouble, without touching
the core. `src/packs/isles/lolly.js` is a complete, working example island: read it first, then `stream.js` (what a place
is given), `terrain.js`, `herd.js`, `things.js`, `view.js`.

## Rules

- Original content only: nothing from any existing game, film, book or brand (characters, names, designs, music), no real
  people, no song lyrics. Playful, weird, friendly. No gore. **No em dashes** in any text a player can read.
- Only write the files you were given. `src/packs/index.js` gets one import line per pack file: leave that to the lead
  unless you were told otherwise (to test before then, import your file in a scratch script).
- Never run `rm` or anything else that deletes (it is blocked here). For scratch space use `mktemp -d`.
- No `git` commands that change anything, no publishing. The lead commits.
- Phones: see the budgets at the end.

## The world

Metres and seconds. +X east, +Y up, +Z south. **Yaw** in degrees in definitions: 0 faces +Z (south), 90 faces +X (east).
In code, `yaw = atan2(dx, dz)` in radians. Gravity 13 m/s². The sea's surface is at **y = -6** (`WATER_Y`), and the open
sea bed lies around y = -88 (+/- 6). The city is at the middle (0, 0); the chart covers x -2900..4400, z -4500..3650.

The player skates (up to about 27 m/s down a long drop), walks, swims, dives and drives. Rideable angles: kickers 18-30°,
quarter pipes with R 2.2-4, rails 0.5-1.2 m above the ground, ledges 0.35-0.6 m high. A spawn must stand on something:
its `p[1]` within a metre above the ground there.

## Places

```js
import { definePlace } from '../registry.js';
export const THING = definePlace({
  id: 'dino', name: 'Chompwood', sub: 'One line under the banner', tag: 'Two words for the map', kind: 'island' | 'sky' | 'deep',
  look: ['#fill', '#inner'],                 // chart colours
  chart(g, S, disc) {},                      // optional: draw landmarks on the chart (world coords; S = the island's LANDS entry; disc(x, z, r, colour))
  labelAbove: 0,                             // optional: metres above the middle to print the name on the chart
  chaos: ['bounce'],                         // trouble that happens here by itself (ids, see below)
  whales: [90, 150],                         // optional: it rains whales here every so many seconds
  spawns: [{ id: 'dino-top', name: 'Ridge', desc: 'What you can do from here', p: [x, y, z], yaw: 0 }],   // local x, z; world y
  dives: [{ id: 'x', name: 'Name', desc: '...', x, z, y: -40, yaw: 0 }],   // "over the side" list: local x, z, world y
  land: (kit) => ({ height, flats, blend, colour, sand, mat, surf }),     // islands only, see Ground
  build(b, kit) {},                          // the place itself. May be a generator (yield now and then) if it is slow.
  far(b, kit) {},                            // optional: a few hundred triangles seen from far off (islands already get their ground)
  // sky and deep places only, instead of lands.js:
  x, z, r, floor,                            // world middle and radius; sky: its zone applies above y = floor
});
```

Islands take `x, z, r` from `lands.js` (already there, do not edit it). Inside `build`, all coordinates are **local**:
(0, 0) is the place's middle, y is world height. The builder `b` is already translated. A place is built when the player
comes near (within r + 600 m for islands, r + 500 sky, r + 320 deep) and thrown away when far behind.

### Kit (second argument)

`kit.x, kit.z, kit.r` (world), `kit.rand()` (seeded), `kit.ground(x, z)` (island ground, local), `kit.shore(angle)` (radius
of the beach at angle atan2(z, x)), `kit.onLand(x, z, inland)`, `kit.scatter(n, {inland, from, keep(x,y,z)})` → `[[x,y,z]]`.

- `kit.bounce({p, r, power})` pad that throws you up (power 12-24 m/s)
- `kit.boost({p, r, yaw, speed})` strip that shoves you along
- `kit.updraft({p, r, h, power})` rising air (skydiving, gliders)
- `kit.talk({p, name, lines: [...], r})` somebody to chat with (walk up slowly)
- `kit.secret(id, p)` a golden doughnut to find (p: its middle, about 1 m above the ground)
- `kit.add(object3d)` a mesh of your own, positions in **world** coordinates (local + kit.x, kit.z); disposed with the place
- `kit.onLife((dt, t, c) => {})` every drawn frame, c = `{eye, p, sk, night, game}` (p, eye in world coordinates)
- `kit.onStep((dt, c) => {})` every physics step (c.sk is the skater; `c.sk.p`, `c.sk.v`, `c.sk.mode`, `c.toast(text)`, `c.sound(name)`, `c.kick(k)`)
- `kit.onDispose(fn)` free what you made

Sounds by name that already exist: `boing`, `lift`, `splash`, `gap`, `crash`, `squeak`, `horn` (read `src/audio/engine.js`
and `sfx.js` for the list before using one).

### Ground (islands)

`land(kit)` returns `{ height(x, z, d) → y, flats: [{x, z, r, y}], blend: [from, to], colour(x, y, z, ny) → hex, sand: hex,
mat, surf }`. Height is brought down to the beach near the shore automatically. `blend` is metres inland over which it
rises. Steep faces (normal y < 0.66) are rock underfoot. The ground is all skateable.

### The builder (`src/world/kit.js`)

`b.at(x, y, z, yawDeg, () => {...})` local frame; `b.tilt(pitch, roll, fn)`; style objects `{c: 0xrrggbb, mat: MAT.x,
surf: SURF.x, solid, ...}`.

- `b.box(x0,y0,z0, x1,y1,z1, style, {faces:'xXyYzZ' to keep, grind:'xXzZ' top edges})`
- `b.cyl(x, y0, z, r0, y1, r1, seg, style, {cap, base, grind})`, `b.revolve([[r,y],...], seg, style, {side:'out'|'in'})`
- `b.prism(outline[[x,z]], y0, y1, style, {grind})`, `b.deck(outer[[x,z]], holes, y, style)` (flat slab top)
- `b.quad(a,b,c,d, style)`, `b.poly(pts, style)` (counter-clockwise from the front), `b.leaf(pts, style)` (two-sided, not solid)
- `b.grid(nu, nv, (u,v) => [x,y,z, nx,ny,nz], style)`, `b.tube(points, r, style, {seg, closed, caps})`, `b.sweep(frames, profile, style)`
- Skate furniture, all built along +Z from the local origin: `b.kicker({w,h,angle,style})`, `b.bank({w,len,h,deck,style})`,
  `b.quarter({w,R,h,deck,style})`, `b.half({w,R,h,flat,deck})`, `b.spine(...)`, `b.funbox(...)`, `b.loop({R,w,drift})`,
  `b.stairs({w,n,rise,run,rails:[{x}]})`, `b.ledge({w,h,len,grind,style,trim})`
- `b.bowl({outline[[x,z]], R, depth, lipY, style, floor, copingStyle})` (cut the same outline as a hole in the deck round it)
- `b.channel(frames(points), {w, R, h, deck, skirt, style, deckStyle, wallStyle, guide})`: a half-pipe channel, the way to
  make long snaking runs and steep chutes (see lolly's). `frames`, `resample`, `spline`, `track(z,y,angle).line(n).arc(toDeg,R).lineToY(y).pts`
  help to lay out the path.
- Grind lines: `b.rail(points, {r, c, posts, ground, closed})` (a metal rail you can grind), `b.edge(points, {kind:'rail'|'ledge'|'coping'})`
  (an invisible grind line on top of something you drew yourself)
- `b.gap({name, pts, a:[x0,y0,z0,x1,y1,z1], b:[...]})` a named jump that scores when you take off in box a and land in box b
- `b.glow({p, c, r, day, pool})` a soft light (additive sprite); pair it with `MAT.GLOW` geometry
- Do **not** use `b.sign` (the sign atlas is full); for lettering use `board()` from `src/world/rail.js` or shapes.

`MAT` and `SURF` are in `src/world/materials.js` (`MAT.PLAIN, CONCRETE, ASPHALT, BRICK, WOOD, GLASS, OFFICE, METAL,
CHROME, GRASS, SAND, PAINT, GLOW, LEAF, TILE, ROCK, LANE, FROST, WATERFALL`; `SURF.CONCRETE, ASPHALT, WOOD, METAL, GRASS,
SAND, BRICK, PAINT, STAIRS, ROCK, SOFT, NORIDE`). Handy props in `src/world/props.js`: `palm, tree, bush, blob, lamp, bench,
planter, fence, lights, flag`; `agave, shrub, rock, pine` in `src/world/parks/hills/bits.js`. Read their signatures.

### Under water (deep places)

The open bed is at about y = -88. A diver is free in the water (hands off and they hang there), walls you build stop them,
and floors you build (anything facing up) hold them up. Keep roofs open or with big holes: nobody likes being stuck. The
water gets dim and blue with distance, so use `MAT.GLOW` and `b.glow(...)` generously, and bright colours. A diver can be
taken straight to your place from the Sea floor tab of the map through `dives` (give one near the best view, y a few
metres above your structures, facing them).

## Living and moving things (`herd.js`)

Model once with `life/shape.js`'s `Shape` (`box, ball(rx,ry,rz,n,m), cyl(y0,y1,r0,r1,n), loft, body(stations [z,halfW,y0,y1,wTop],{r}),
rod, plate, poly, quad`, plus `with({c, part, slot, gloss}, fn)` and `at(x,y,z,{yaw,pitch,roll,sx,sy,sz}, fn)`), facing +Z,
standing on y = 0. Then `new Herd(shape, max, {hip, wing, tail, neck, name, double})` draws up to `max` copies in one go:
`set(i, x, y, z, yaw, {scale, pitch, roll, phase, rate, amp, tint})` in **world** coordinates, then `flush(n)`.
Parts that animate by themselves: `PART.LEG_A / LEG_B` (swing below y = hip), `WING` (flap about y = wing), `TAIL`,
`HEAD` (slow nod of whatever is ahead of z = neck; keep neck near the head's own z), `SPIN`, `PULSE`, `SWIM` (beats behind z = tail),
`FLAP_FIN`. Colour slot 1 (`slot: 1`) takes each copy's `tint`. Keep a creature under about 1,500 triangles.
`things.js` has `person({pants, skin, hat, hair, apron})`, `stall(b, {...})` and `around(n, r, x, z)`.

## Trouble

```js
import { defineChaos } from '../registry.js';
defineChaos({ id: 'crab', title: 'Crabzilla', sub: 'Something large and pinchy', secs: 30, where: ['city', 'dino'] /* or '*' */,
  button: 'Summon Crabzilla',               // optional: a button on the map that starts it anywhere
  update(c, dt) {}, end(c) {} });
```

`c.e` is this happening's own state (starts `{id, t, secs, zone}`; keep yours there), `c.sk` the skater (`sk.p, sk.v, sk.mode`,
`sk.grav`, `sk.fling(vx,vy,vz)` throws them), `c.ground(x, z, fallbackY)` the top of whatever is there, `c.bounds` the area
`[x0,z0,x1,z1]`, `c.rand()`, `c.herd(name, () => shape, max, opts)` → a Herd (set + flush every update), `c.add(object3d)`
(remove it in `end`), `c.toast(text, icon)`, `c.sound(name)`, `c.shake(k)`, `c.say(who, line)`, `c.event({...})`, `c.fx`,
`c.night`, `c.game`. Zone ids: `city, falls, north, spud, mesa, ember, frost, glim, moss, shell, bones`, and every place id.
Core trouble you may list in a place's `chaos`: `bounce` (springy ground), `rocket`, `riot`, `duck`, `twister`, `meteors`,
`moon` (low gravity), `ufo`.

## Vehicles

```js
import { defineRide } from '../registry.js';
defineRide({
  kind: 'balloon', name: 'Hot air balloon', icon: '<svg viewBox="0 0 24 24">...</svg>',   // 24x24, stroke currentColor, like ui/hud.js ICON
  button: 'Fly a balloon',                  // a button on the map that takes you to the nearest one
  summon(game) {},                          // optional: what the button does instead of travelling
  near: ['Climb in', 'R', 'Y', 'Tap the balloon button'],   // banner when close: label, key, pad button, touch hint
  tip: 'One line on how to drive it', arrive: 'Line when you are taken to it', leave: 'Hop out', how: 'heli' | 'boat' | 'car' | 'sky' | 'squid',
  flies: true, floats: false, air: false, under: false, updown: false,   // updown: shows the up/down arrows
  form: { a: -1, b: 1, r: 1.2, top: 2, reach: 3.4, out: [[1.6, 0], [-1.6, 0]] },  // body from z=a to b, radius, height, how near to get in, where to step out [left, ahead]
  step(s, dt, inp) {},                      // the physics while somebody is in it, see below
  dismount(s, h) {},                        // optional; return true/false to override the usual getting out, undefined for the usual
  model: () => shape,                       // a life/shape.js Shape (facing +Z); or view(list) to draw it yourself
  crease: 45, far: 700, lift: 0, shadow: [w, l],
  camera: { dist: 9, portraitDist: 12, height: 2.4, pitch: -0.2 },
  pose: { type: 'drive' | 'boat' | 'car' | 'stand' | 'surf' | 'ride' | 'glide' | 'hide', seat: 0.6, x: 0, z: 0, lean: 0, feet: 0.2, hands: [...] },
  spots: [{ id: 'balloon-park', name: 'Big Stripes', at: [x, y, z, yawDeg], c1: 0xrrggbb, c2: 0xrrggbb }],   // world coordinates
});
```

`step(s, dt, inp)`: `s` is the skater, `s.p` the vehicle's origin (world), `s.v` velocity, `s.f`/`s.up` its facing and up
(unit vectors, set them every step: the drawing uses them), `s.w` the collision world (`raycast(x,y,z,dx,dy,dz,max,hit)`,
`sphere(x,y,z,r,out)`, `waterAt(x,z)`), `s.foot` the ride state (`o.horse` is the vehicle `h`; `o.yaw, o.sp, o.air, o.alt, o.t`;
keep your own fields there). `inp`: `mx, my` thumb (-1..1), `lift` (-1..1 from the up/down arrows), `jump` (a tap, set it
false when used), `yaw` (camera heading). `src/core/foot.js` has `aim(inp)` (thumb to world direction) and `solid()`.
Finish each step with `copy(h.p, s.p); h.yaw = o.yaw`. Read `src/core/fly.js` (helicopter), `drive.js` (car) and `ride.js`
(horse, mounting, dismounting) as worked examples. `s.emit(type, data)` sends an event to the game.

## Checking your work

1. `node --check yourfile.js`, then `node tools/packs.mjs yourplace` (build time, triangles, spawns that miss the ground).
   Import your file in a scratch copy of `packs/index.js` if the lead has not yet: e.g.
   `node -e "import('./src/packs/yourfolder/yours.js').then(async () => { /* then build it with packs/stream.js Places */ })"`.
2. Look at it in the real game (software rendering, so be patient), one browser at a time:
   `bash $KIT/seat.sh PORT OUTPREFIX [spawn-id]` then `export PORT=...; source $KIT/q.sh; setup`; `warp x y z` puts the
   player there (which builds the place), `view ex ey ez tx ty tz` takes a picture from a free camera (read the image it
   names), `Q 'js <expression>'` runs code (the game is `__wp`), `Q 'push 1 | 5'` pushes the thumb and returns a strip of
   pictures. **Quit it when done**: `Q 'quit'`.

## Budgets

An island: under 90,000 triangles and 600 ms to build in node. A sky or deep place: under 60,000. Herds: a few hundred
creatures at most in total per place. Under a dozen meshes added with `kit.add`. Everything should look good from a
chase camera 5-10 m behind a skater, on a 390 px tall phone screen held sideways.
