# The renderer

One scene, one sun, no post-processing. Everything on screen shares the light described in `globals.js` through the same uniform objects (`G`), so changing the time of day is a matter of writing new numbers.

| File | What it does | What to tune there |
|---|---|---|
| `globals.js` | Shared uniforms and the four times of day | Sun, sky, ambient, haze and exposure per time of day (`TIMES`) |
| `glsl.js` | Lighting functions used by every shader | `tone` (contrast, highlight roll-off), `paint` (keeps yellows golden in blue light), `finish` (haze), `lamps`, `footSpot`, shadow bias in `sunShade` |
| `worldMaterial.js` | The city. `ground` draws all MAT ids without windows, `facade` the five with windows, `veil` chain-link and light beams | One `else if` per material |
| `litMaterial.js` | Anything that moves | Rim and fill light |
| `sky.js` | Dome, reflection cube map, water, lamp halos | Clouds are in `glsl.js` (`CLOUDS`) |
| `shadows.js` | Three sun shadow maps | `REACH`, `STEP`, `LEAD` |
| `signs.js` | Paints the sign atlas: lettering, neon, icons | `ICONS`, `one` |
| `textures.js` | Tiling noise, map of lamp pools | |
| `particles.js` | Dust, sparks, splashes, confetti | `KIND` |
| `pacer.js` | Chooses the resolution that holds 60 fps, and thins out the distance when that is not enough | `LEVELS`, `SLOW`, `GOOD` |

## A frame

1. If the light changed: bake the reflection cube map and the whole-city shadow map.
2. If the view moved 15 m: redraw the near shadow map, centred 24 m ahead of the skater. Only the part that is certain to stay valid is used, so nothing pops.
3. Draw the skater's own shadow map, then the city, then moving things, sky, halos and particles.

`await renderer.warm(focus)` behind the loading screen waits for fonts and shaders and draws one frame. `renderer.addChunks(chunks)` adds more static geometry later and returns a function that removes it.

## Rules that keep it fast on phones

- No `discard` in anything big. It switches off hidden-surface removal on phone GPUs. See-through things go in `veil`, blended.
- Fine detail sits behind `if (close > 0.)`; walls facing away from the sun skip shadows; lamp light is skipped by day.
- Reflections are one fetch from the cube map (`envCol`), never a fresh sky calculation.
- Every pattern fades to its average before it gets smaller than a pixel (`box`, `lineAt`, `far`). A new pattern that does not will shimmer.
- Send new data to a texture or buffer before the first pass that reads it, and never into one the last frame may still be using: `Rack` in `src/skater/mesh.js` keeps three and takes turns.
- Keep `smoothstep` edges in rising order: the other way round is undefined and some phones notice.

`style` for `b.sign`: `bg fg border font('block' | 'sans' | 'script' | 'stencil') neon round art`, plus `stripes` (true, a colour or a list of colours) and `weather` (0-1). Icons: pizza donut palm wave train board arrow arrowleft star wheel sun taco coffee crown bolt gull.
