// The passport: a stamp for every place reached, thing ridden, trouble seen, kind of weather met and odd feat done.
// What there is to collect is read from the zones, the rides and the troubles, so add-on packs count by themselves.
import { ZONES } from './core/zones.js';
import { PLACES, RIDEKIT, TROUBLES } from './packs/registry.js';
import { TROUBLE } from './chaos.js';
import { SPECIES } from './wildlife.js';

const RIDES = [['car', 'Car'], ['heli', 'Helicopter'], ['horse', 'Horse'], ['glider', 'Hang glider'], ['jet', 'Flying suit'], ['surf', 'Surfboard'], ['boat', 'Motor boat'], ['speed', 'Speed boat'], ['yacht', 'Yacht'], ['tanker', 'Freight tanker'], ['kayak', 'Kayak'], ['train', 'The L'], ['squid', 'Colossal squid'], ['beluga', 'Giant beluga']];
const EXTRA_TROUBLE = [['whales', 'Whale rain'], ['tsunami', 'Tsunami'], ['invasion', 'Invasion'], ['predator', 'Something big at sea']];
const CITY_LIFE = [['pigeon', 'Pigeon'], ['gull', 'Gull'], ['dog', 'Stray dog'], ['cat', 'Cat'], ['firefly', 'Firefly'], ['dolphin', 'Dolphin']];
const SKY = [['rain', 'Caught in a shower'], ['storm', 'Out in a thunderstorm'], ['mist', 'Lost in sea mist'], ['rainbow', 'Saw a rainbow'], ['snow', 'Snowed on'], ['night', 'Out after dark'], ['sunrise', 'Saw the sun come up']];
/** Odd things worth doing. test(v, game): is it being done right now? */
export const FEATS = [
  { id: 'sky-high', name: 'Above the rooftops', test: (v) => v.p[1] > 300 },
  { id: 'way-up', name: 'Higher than any tower', test: (v) => v.p[1] > 700 },
  { id: 'fast', name: 'Faster than a car', test: (v) => v.speed > 40 },
  { id: 'big-drop', name: 'Took the big drop', test: (v) => v.kind === 'coaster' && !!v.mount && v.speed > 45 },
  { id: 'deep', name: 'Fifty metres under', test: (v) => v.p[1] < -55 && !!(v.dive || v.mount) },
  { id: 'abyss', name: 'Five hundred metres under', test: (v) => v.p[1] < -500 },
  { id: 'far-out', name: 'Ten miles out', test: (v) => Math.hypot(v.p[0], v.p[2]) > 16000 },
  { id: 'pier-end', name: 'End of the boardwalk', test: (v) => v.p[0] < -32400 && Math.abs(v.p[2] - 196) < 30 },
  { id: 'seafood-trail', name: 'A catch from all seven seafood stretches', test: (v, g) => Object.keys(g.records.reaches || {}).length >= 7 },
  { id: 'chute', name: 'Pulled the parachute', test: (v) => !!v.chute },
  { id: 'vert', name: 'Eight metres of air', test: (v, g) => (g.records.bestAir || 0) > 8 },
  { id: 'grinder', name: 'Fifty metre grind', test: (v, g) => (g.records.longGrind || 0) > 50 },
  { id: 'sky-rider', name: 'Rode a sky rail', test: (v, g) => (g.records.skyrides || 0) > 0 },
  { id: 'gate-runner', name: 'Finished a gate run', test: (v, g) => Object.keys(g.records.races || {}).length > 0 },
  { id: 'gate-gold', name: 'Gold on a gate run', test: (v, g) => Object.keys(g.records.golds || {}).length > 0 },
  { id: 'bottle', name: 'Read a message in a bottle', test: (v, g) => Object.keys(g.records.bottles || {}).length > 0 },
  { id: 'digger', name: 'Dug up three treasures', test: (v, g) => Object.keys(g.records.dug || {}).length >= 3 },
  { id: 'hoard', name: 'Dug up every treasure', test: (v, g) => Object.keys(g.records.dug || {}).length >= 12 },
  { id: 'courier', name: 'First delivery', test: (v, g) => (g.records.jobs || 0) > 0 },
  { id: 'tycoon', name: 'Five thousand earned', test: (v, g) => (g.records.cash || 0) >= 5000 },
];
/** Ranks by how much of everything there is to stamp. */
export const RANKS = [[0, 'Day tripper'], [0.08, 'Regular'], [0.2, 'Local'], [0.4, 'Old hand'], [0.62, 'Legend'], [0.85, 'Mayor of Windy Palms']];

/** Everything there is to stamp: [{ kind, title, items: [[id, name]] }]. */
export function catalogue() {
  const places = [...Object.entries(ZONES).map(([id, z]) => [id, z.name]), ...PLACES.filter((p) => p.kind !== 'town').map((p) => [p.id, p.name])];
  const rides = [...RIDES, ...Object.values(RIDEKIT).map((r) => [r.kind, r.name || r.kind])];
  const trouble = [...Object.entries({ ...TROUBLE, ...TROUBLES }).map(([id, t]) => [id, t.title]), ...EXTRA_TROUBLE];
  return [{ kind: 'place', title: 'Places', items: places }, { kind: 'ride', title: 'Rides', items: rides }, { kind: 'trouble', title: 'Trouble', items: trouble }, { kind: 'sky', title: 'Skies', items: SKY }, { kind: 'life', title: 'Wildlife', items: [...CITY_LIFE, ...Object.entries(SPECIES).map(([id, S]) => [id, S.name])] }, { kind: 'feat', title: 'Feats', items: FEATS.map((f) => [f.id, f.name]) }];
}
export const rankOf = (n, total) => RANKS.reduce((best, [at, name]) => (n >= Math.ceil(at * total) ? name : best), RANKS[0][1]);

export class Passport {
  /** records: the saved ones; stamps go in records.stamps as { 'place:mesa': 1 }. */
  constructor(records) { this.r = records; }
  has(kind, id) { return !!this.r.stamps?.[`${kind}:${id}`]; }
  /** True when this is new. */
  stamp(kind, id) { const k = `${kind}:${id}`, s = (this.r.stamps ||= {}); if (s[k]) return false; s[k] = 1; return true; }
  /** The pages: each section with what is stamped, and the whole count. */
  pages() {
    let got = 0, total = 0;
    const sections = catalogue().map((c) => { const items = c.items.map(([id, name]) => ({ id, name, got: this.has(c.kind, id) })), n = items.filter((i) => i.got).length; got += n; total += items.length; return { ...c, items, got: n }; });
    const up = RANKS.find(([at]) => Math.ceil(at * total) > got);
    return { sections, got, total, rank: rankOf(got, total), next: up ? [Math.ceil(up[0] * total), up[1]] : null };
  }
  /** Look at the game as it stands and stamp what is going on. Returns the names of anything new. */
  look(g) {
    const v = g.view, out = [], put = (kind, id, name) => { if (this.stamp(kind, id)) out.push({ kind, id, name }); };
    const lists = this.names || (this.names = Object.fromEntries(catalogue().map((c) => [c.kind, new Map(c.items)])));
    const known = (kind, id) => { const name = lists[kind].get(id); if (name !== undefined && !this.has(kind, id)) put(kind, id, name); };
    const zone = g.zoneWas; if (zone?.id) known('place', zone.id);
    if (v.mount && v.kind) known('ride', v.kind === 'boat' && v.hull && v.hull !== 'dinghy' ? v.hull : v.kind);
    for (const e of g.chaos?.now || []) known('trouble', e.id);
    if (g.whales?.list?.some((w) => w.state === 'fall')) known('trouble', 'whales');
    const w = g.weather;
    if (w) {
      if (w.k > 0.7 && w.kind !== 'clear') known('sky', w.kind);
      if (w.bow > 0.8 && w.arc?.visible) known('sky', 'rainbow');
      if (w.air === 'frost' && w.snow > 0.9) known('sky', 'snow');
      if (w.base.night > 0.95) known('sky', 'night');
      if (w.moving && w.base.night < 0.5 && w.base.az > 90 && w.base.az < 100 && w.base.el < 14) known('sky', 'sunrise');
    }
    for (const id of g.critters?.seen || []) known('life', id);
    for (const id of g.wildlife?.seen || []) known('life', id);
    if (g.spectacle?.pod?.length) known('life', 'dolphin');
    for (const f of FEATS) if (!this.has('feat', f.id) && f.test(v, g)) put('feat', f.id, f.name);
    return out;
  }
}
