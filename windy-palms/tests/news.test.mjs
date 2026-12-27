// The "What's new" list: every entry has somewhere real to take you, so none is silently left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEWS } from '../src/news.js';
import { buildWorld } from '../src/world/index.js';
import { DIVES } from '../src/world/seafloor.js';
import { PLACES, TROUBLES, RIDEKIT } from '../src/packs/registry.js';
import '../src/packs/index.js';
import { COURSES } from '../src/races.js';
import { LOOKS } from '../src/skater/index.js';

const city = (await buildWorld({ strict: true })).spawns;
const spawns = new Set([...city, ...PLACES.flatMap((p) => p.spawns || [])].map((s) => s.id).concat(COURSES.map((c) => `race-${c.id}`)));
const dives = new Set([...DIVES, ...PLACES.flatMap((p) => p.dives || [])].map((d) => d.id));
const items = NEWS.flatMap((g) => g.items);

test('every entry on the list leads somewhere that exists', () => {
  const lost = items.filter(({ go }) => !(go.spawn ? spawns.has(go.spawn) : go.dive ? dives.has(go.dive) : go.game ? go.game === 'palms' : go.ride ? !!RIDEKIT[go.ride] : go.look ? LOOKS.some((l) => l.id === go.look && !l.unlock) : go.walk !== undefined ? go.walk >= 0 && go.walk <= 20 : go.drake ? go.drake === true : !!TROUBLES[go.chaos]));
  assert.deepEqual(lost.map((n) => n.title), []);
});

test('each entry has a title and a line about it, and no two share a title', () => {
  for (const n of items) assert.ok(n.title && n.text && /[.!?]$/.test(n.text), n.title);
  assert.equal(new Set(items.map((n) => n.title)).size, items.length);
});
