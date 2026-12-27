// The Long Walk is not one long sameness: seven stretches, each with its own water, its own scenery and its own seafood.
// Plain numbers, so the planks, the fish, the colour of the sea, the banners, the catches and the map all agree.
import { WALK, MILE } from './farsea.js';
import { lerp } from '../core/math.js';

/**
 * from, to: miles out. water: what colour the sea goes beside the walk. chart: its colour on the map. fish: the schools
 * you see from the planks. things: what stands in the water. catches: [name, kg from, kg to, odds, animal, what to say].
 */
export const REACHES = [
  { id: 'clams', name: 'Clam Flats', from: 0, to: 3, sub: 'Sandbars, giant clams and mullet that jump', water: [0.06, 0.56, 0.44], chart: '#f0d38c',
    fish: ['mullet', 'flounder', 'mullet', 'ray'], things: ['bar', 'clambed', 'bar', 'buoys'],
    catches: [['Steamer Clam', 0.1, 0.4, 28, 'clam', 'It squirted you on the way up.'], ['Grey Mullet', 0.5, 2.6, 24, 'mullet', 'Jumped at the line. Showing off.'], ['Flounder', 0.8, 5, 20, 'flounder', 'Both eyes on one side, both on you.'],
      ['Quahog', 0.2, 0.8, 16, 'clam', 'Will not open. Will not say why.'], ['Stingray', 8, 42, 9, 'ray', 'Like reeling in a rug.'], ['Giant Clam', 80, 230, 3, 'giantclam', 'There is a pearl in it you could sit on.']] },
  { id: 'oysters', name: 'Oyster Reefs', from: 3, to: 6, sub: 'Shell reefs, oyster racks and striped sheepshead', water: [0.13, 0.3, 0.06], chart: '#a9bd8c',
    fish: ['drum', 'mullet', 'drum', 'puffer'], things: ['reef', 'rack', 'reef', 'buoys'],
    catches: [['Oyster', 0.1, 0.4, 30, 'oyster', 'Salty, and very pleased with itself.'], ['Blue Crab', 0.2, 0.7, 22, 'crab', 'That wave is not friendly.'], ['Sheepshead', 1, 6, 22, 'drum', 'Grinning with teeth that look borrowed.'],
      ['Black Drum', 3, 30, 14, 'drum', 'Drums under the boards when annoyed.'], ['Speckled Trout', 0.5, 3, 16, 'mullet', 'Freckled, and proud of it.'], ['Pearl Oyster', 0.2, 0.6, 3, 'oyster', 'A pearl. Finders keepers.']] },
  { id: 'lobster', name: 'Lobster Rocks', from: 6, to: 9, sub: 'Granite heads, stacked pots and very red lobsters', water: [0, 0.07, 0.24], chart: '#e8775f',
    fish: ['mackerel', 'striper', 'mackerel', 'cod'], things: ['rocks', 'pots', 'rocks', 'buoys'],
    catches: [['Lobster', 0.5, 4, 24, 'lobster', 'Straight out of a pot and not happy.'], ['Rock Crab', 0.2, 0.8, 16, 'crab', 'Mostly claw, partly opinion.'], ['Mackerel', 0.2, 1.3, 26, 'mackerel', 'Stripes like a barber pole.'],
      ['Striped Bass', 2, 20, 16, 'striper', 'Fought like you owed it money.'], ['Atlantic Cod', 2, 30, 15, 'cod', 'It would like chips with that.'], ['Blue Lobster', 0.5, 3, 2, 'bluelobster', 'One in two million, and it knows.']] },
  { id: 'urchins', name: 'Urchin Gardens', from: 9, to: 12, sub: 'Kelp mats, purple urchins and floating otters', water: [0.2, 0.07, 0.36], chart: '#a98fd6',
    fish: ['garibaldi', 'rockfish', 'garibaldi', 'jelly'], things: ['kelp', 'spire', 'kelp', 'otters'],
    catches: [['Purple Urchin', 0.2, 0.8, 26, 'urchin', 'Do not sit on it.'], ['Abalone', 0.3, 1.3, 14, 'oyster', 'Rainbows on the inside.'], ['Garibaldi', 0.4, 1.2, 22, 'garibaldi', 'Orange enough to see from space.'],
      ['Rockfish', 0.6, 5, 22, 'rockfish', 'Looks like it has not slept.'], ['Kelp Bass', 1, 6, 14, 'striper', 'Came up wearing a salad.'], ['Octopus', 2, 22, 6, 'octopus', 'It took the bait, then your hat.']] },
  { id: 'shrimp', name: 'Shrimp Banks', from: 12, to: 14.5, sub: 'Trawlers, squid lamps and a pink sea', water: [0.62, 0.17, 0.26], chart: '#f6a0b4',
    fish: ['shrimp', 'squidlet', 'shrimp', 'sardine'], things: ['squidboat', 'pinkbar', 'trawler', 'buoys'],
    catches: [['King Prawn', 0.05, 0.3, 30, 'shrimp', 'Curled up like a question mark.'], ['Market Squid', 0.2, 0.9, 24, 'squidlet', 'Ink. So much ink.'], ['Sardine', 0.1, 0.4, 16, 'sardine', 'It was chasing the shrimp.'],
      ['Shrimp Cocktail', 0.2, 0.4, 5, null, 'Already chilled. Somebody is missing it.'], ['Pink Shrimp', 0.02, 0.1, 15, 'shrimp', 'Small, pink and furious.'], ['Firefly Squid', 0.02, 0.1, 9, 'squidlet', 'Glowing in your hand.']] },
  { id: 'tuna', name: 'Tuna Grounds', from: 14.5, to: 17.5, sub: 'Tuna pens, marlin leaping and deep blue water', water: [0, 0.1, 0.6], chart: '#4c80d6',
    fish: ['tuna', 'mahi', 'marlin', 'tuna'], things: ['pen', 'buoys', 'pen', 'trawler'],
    catches: [['Yellowfin Tuna', 15, 90, 24, 'tuna', 'Somebody with a sushi knife would like a word.'], ['Mahi-Mahi', 4, 20, 24, 'mahi', 'So good they named it twice.'], ['Flying Fish', 0.2, 0.7, 20, 'mackerel', 'Flew straight into the line.'],
      ['Albacore', 7, 40, 16, 'tuna', 'The one in the tin, before the tin.'], ['Bluefin Tuna', 90, 420, 8, 'tuna', 'Worth more than your board. Much more.'], ['Blue Marlin', 80, 500, 4, 'marlin', 'Nobody will believe you.']] },
  { id: 'crab', name: 'King Crab Cold', from: 17.5, to: 20, sub: 'Ice floes, crab pots and the cold deep', water: [0.46, 0.64, 0.8], chart: '#d5ecfa',
    fish: ['halibut', 'cod', 'halibut', 'rockfish'], things: ['floe', 'crabpots', 'floe', 'crabboat'],
    catches: [['Red King Crab', 2, 10, 24, 'kingcrab', 'Legs for days.'], ['Snow Crab', 0.5, 2, 24, 'crab', 'Cold claws, warm heart.'], ['Halibut', 10, 150, 20, 'halibut', 'Flat as a door, and heavier.'],
      ['Arctic Char', 1, 7, 18, 'striper', 'Pink belly, icy manners.'], ['Anglerfish', 5, 30, 6, 'angler', 'It brought its own lamp.'], ['Golden King Crab', 2, 7, 2, 'goldcrab', 'The crab fleet would riot.']] },
];
export const reachX = (mile) => WALK.x0 - mile * MILE;
export const reachMiles = (x) => (WALK.x0 - x) / MILE;
/** The stretch this many miles out. */
export const reachOf = (mile) => REACHES.find((R) => mile < R.to) || REACHES[REACHES.length - 1];
const SHORE = 110;                                              // nearer town than this it is still the city's beach
/** The stretch beside (x, z), or null when you are not out along the walk. */
export function reachAt(x, z, wide = 90) {
  if (Math.abs(z - WALK.z) > wide || x > WALK.x0 - SHORE || x < WALK.x1 - wide) return null;
  return reachOf(reachMiles(x));
}
/** A bite on a line in this stretch. rand: 0..1. */
export function reachCatch(R, rand) {
  const all = R.catches.reduce((a, c) => a + c[3], 0); let q = rand() * all, i = 0; while (i < R.catches.length - 1 && (q -= R.catches[i][3]) > 0) i++;
  const [name, a, b, , kind, say] = R.catches[i]; return { name, kind, say, kg: Math.round(lerp(a, b, rand() ** 1.8) * 100) / 100, reach: R.name };
}
/** Where the gate over the planks stands, and the deck off the north side with the barrel of poles. */
export const gateX = (R) => reachX(R.from || 0.06) - 38;                      // well past the mile's own gate
export const stall = (R) => ({ x: reachX(R.from + 0.14), z: WALK.z - WALK.half - 3.5 });

const f = (v) => v.toFixed(5);
/** `vec4 reachTint(vec2 p)`: the colour of the stretch beside p, and how much of it. */
export const REACH_GLSL = /* glsl */`
vec4 reachTint(vec2 p) {
  float band = 1. - smoothstep(80., 330., abs(p.y - ${f(WALK.z)})), m = (${f(WALK.x0)} - p.x) / ${f(MILE)};
  if (band <= 0. || m < .05 || m > ${f(WALK.miles + 0.5)}) return vec4(0.);
  vec3 c = vec3(${REACHES[0].water.map(f).join(', ')});
${REACHES.slice(1).map((R) => `  c = mix(c, vec3(${R.water.map(f).join(', ')}), smoothstep(${f(R.from - 0.06)}, ${f(R.from + 0.06)}, m));`).join('\n')}
  return vec4(c, band * smoothstep(.05, .22, m) * (1. - smoothstep(${f(WALK.miles)}, ${f(WALK.miles + 0.45)}, m)));
}`;
