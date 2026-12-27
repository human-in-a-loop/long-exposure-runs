// What goes on where. The city keeps its falling whales, rubber streets, rockets, road rage and the duck. The twisters,
// burning rocks, visitors and thin air have each moved out to an island of their own. Out on open water the sea makes
// its own trouble (core/predators.js and world/seas.js).
import { ISLES, isleBeyond, offshore } from '../world/isle.js';
import { BOUNDS } from '../world/layout.js';

/** tag: what the place is known for. chaos: what can happen there on its own. whales: seconds between showers, if any. */
export const ZONES = {
  city: { name: 'Windy Palms City', tag: 'Whale weather', sub: 'Whales, rubber streets and road rage', chaos: ['bounce', 'rocket', 'riot', 'duck'], whales: [90, 150] },
  falls: { name: 'Tumblewater', tag: 'White water', sub: 'One river and three big drops. Mind the rocks', chaos: [] },
  north: { name: 'Northreach', tag: 'Front line', sub: 'Port Sunflower. Peaceful between invasions', chaos: [] },
  spud: { name: 'Spudmore', tag: 'Potato country', sub: 'Potatoes, and then more potatoes', chaos: [] },
  mesa: { name: 'Red Kite Mesa', tag: 'Tornado Alley', sub: 'Tornado Alley. Hold on to your hat', chaos: ['twister'] },
  ember: { name: 'Emberhead', tag: 'Ash skies', sub: 'Ash skies. Burning rocks come down here', chaos: ['meteors'] },
  frost: { name: 'Frostpeak', tag: 'Thin air', sub: 'Thin air. The gravity comes and goes', chaos: ['moon'] },
  glim: { name: 'Glimmer Key', tag: 'Visitor country', sub: 'Visitor country. Do not stand under the saucer', chaos: ['ufo'] },
  moss: { name: 'Mossgrove', tag: 'The big bounce', sub: 'The big bounce. Springy ground and a very large duck', chaos: ['bounce', 'duck'] },
  shell: { name: 'Shellback', tag: 'Whale Sound', sub: 'Whale Sound. It rains them here far more often', chaos: [], whales: [35, 55] },
  bones: { name: 'The Boneyard', tag: 'Graveyard shift', sub: 'Graveyard shift. Visitors, and nothing weighs much', chaos: ['ufo', 'moon'] },
};
const REACH = 90;                                                           // this far out from a shore still counts
const BOX = Object.fromEntries(ISLES.map((I) => [I.id, [I.x - I.r - 40, I.z - I.r - 40, I.x + I.r + 40, I.z + I.r + 40]]));
const HERE = Object.fromEntries(Object.entries(ZONES).map(([id, z]) => [id, { id, ...z, box: id === 'city' ? BOUNDS : BOX[id] }]));

/** The zone at (x, z), or null out on open water. Always the same object for the same zone. */
export function zoneAt(x, z) {
  for (const I of ISLES) if (Math.hypot(x - I.x, z - I.z) < I.r * 1.25 + REACH && isleBeyond(I, x, z) < REACH) return HERE[I.id] || null;
  return offshore(x, z) < REACH ? HERE.city : null;
}
