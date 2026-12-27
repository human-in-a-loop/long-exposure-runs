// What goes on where. The city keeps its falling whales, rubber streets, rockets, road rage and the duck. The twisters,
// burning rocks, visitors and thin air have each moved out to an island of their own. Out on open water the sea makes
// its own trouble (core/predators.js and world/seas.js).
import { PLACES } from '../packs/registry.js';
import { LANDS } from '../packs/lands.js';
import { ISLES, isleBeyond, offshore } from '../world/isle.js';
import { BOUNDS } from '../world/layout.js';
import { WALK } from '../world/farsea.js';
import { REACHES, reachAt, reachX } from '../world/reaches.js';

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
  ...Object.fromEntries(REACHES.map((R) => [`reach-${R.id}`, { name: R.name, tag: 'The Long Walk', sub: R.sub, chaos: [] }])),
};
const REACH = 90;                                                           // this far out from a shore still counts
const BOX = Object.fromEntries(ISLES.map((I) => [I.id, [I.x - I.r - 40, I.z - I.r - 40, I.x + I.r + 40, I.z + I.r + 40]]));
for (const R of REACHES) BOX[`reach-${R.id}`] = [reachX(R.to), WALK.z - 90, reachX(R.from), WALK.z + 90];
const HERE = Object.fromEntries(Object.entries(ZONES).map(([id, z]) => [id, { id, ...z, box: id === 'city' ? BOUNDS : BOX[id] }]));

/** The ground an add-on place covers: whatever troubles it keeps stay inside it. */
const packBox = (P) => { const S = P.kind === 'island' ? LANDS.find((l) => l.id === P.id) : P, r = S.r + 40; return [S.x - r, S.z - r, S.x + r, S.z + r]; };
/** An add-on place's zone, made the first time it is asked for. */
const packZone = (P) => HERE[P.id] || (HERE[P.id] = { id: P.id, name: P.name, tag: P.tag, sub: P.sub, chaos: P.chaos || [], ...(P.whales ? { whales: P.whales } : {}), box: packBox(P), pack: P });
/** The add-on place round (x, y, z): an island's shore, a realm in the sky while you are up there, or one on the sea floor while you are down there. */
function packAt(x, z, y) {
  for (const P of PLACES) {
    if (P.kind === 'island') { const S = LANDS.find((l) => l.id === P.id); if (Math.hypot(x - S.x, z - S.z) < S.r * 1.2 + REACH * 0.7) return packZone(P); }
    else if (Math.hypot(x - P.x, z - P.z) < P.r + 40 && (P.kind === 'sky' ? y > P.floor : y < -9)) return packZone(P);
  }
  return null;
}

/** The zone at (x, z) and height y, or null out on open water. Always the same object for the same zone. */
export function zoneAt(x, z, y = 0) {
  const pack = packAt(x, z, y); if (pack) return pack;
  for (const I of ISLES) if (Math.hypot(x - I.x, z - I.z) < I.r * 1.25 + REACH && isleBeyond(I, x, z) < REACH) return HERE[I.id] || null;
  const walk = y > -30 && reachAt(x, z); if (walk) return HERE[`reach-${walk.id}`];       // out along the Long Walk
  return offshore(x, z) < REACH ? HERE.city : null;
}
