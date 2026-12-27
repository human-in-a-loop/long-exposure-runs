// The spearfishing sword: something to hold under water. It takes small fish out of their schools. Against anything with
// teeth it is mostly a way to make it cross: now and then one thinks better of it.
export const SMALL = {                              // the fish it can take: [name, kg from, kg to]
  sardine: ['Sardine', 0.1, 0.4], clown: ['Clownfish', 0.2, 0.6], tang: ['Blue tang', 0.3, 0.9], angel: ['Angelfish', 0.4, 1.3], puffer: ['Pufferfish', 0.5, 2.1],
  fishA: ['Lemon damsel', 0.1, 0.4], fishB: ['Reef anthias', 0.1, 0.3], fishC: ['Copper wrasse', 0.2, 0.6], squid: ['Market squid', 0.2, 0.9],
  mullet: ['Grey mullet', 0.5, 2.6], flounder: ['Flounder', 0.8, 5], drum: ['Sheepshead', 1, 6], mackerel: ['Mackerel', 0.2, 1.3], cod: ['Cod', 2, 12],
  garibaldi: ['Garibaldi', 0.4, 1.2], rockfish: ['Rockfish', 0.6, 5], shrimp: ['Shrimp', 0.02, 0.1], squidlet: ['Little squid', 0.1, 0.5],
};
export const REACH = 3.4, REARM = 0.55, THRUST = 0.4;

/** Whether a fish at (x, y, z) is in the way of a thrust from `chest` along `f`: close by, or further out and in front. */
export function inReach(chest, f, x, y, z) {
  const dx = x - chest[0], dy = y - chest[1], dz = z - chest[2], d = Math.hypot(dx, dy, dz);
  return d < 1.8 || d < REACH && (dx * f[0] + dy * f[1] + dz * f[2]) / d > 0.45 ? d : Infinity;
}

export class Spear {
  /** waters: things with `spear(chest, f)` -> {kind, p, d, take()} or null. hunters: Predators. */
  constructor(waters, hunters, rand = Math.random) { this.waters = waters; this.hunters = hunters; this.rand = rand; this.wait = 0; }
  /** Whether the diver is in a position to use it. */
  can(s) { const o = s.foot; return !!(o && o.swim && o.dive && !o.horse); }
  step(dt) { this.wait -= dt; }
  /** One thrust. records: speared fish are counted there. Returns what happened. */
  stab(s, records) {
    if (!this.can(s) || this.wait > 0) return [];
    this.wait = REARM; s.stabT = THRUST;
    const f = s.f, chest = [s.p[0] + f[0] * 0.4, s.p[1] + 1, s.p[2] + f[2] * 0.4], tip = [chest[0] + f[0] * 1.5, chest[1], chest[2] + f[2] * 1.5], out = [{ type: 'stab', p: tip }];
    // something big in the way comes first: the blade does not get past it
    for (const q of this.hunters?.list || []) {
      if (Math.hypot(q.x - tip[0], q.y - tip[1], q.z - tip[2]) > 2.6 && Math.hypot(q.x - chest[0], q.y - chest[1], q.z - chest[2]) > 2.6) continue;
      const big = q.kind === 'maw';
      if (!big && this.rand() < 0.25) { q.state = 'flee'; q.t = 0; out.push({ type: 'startled', name: q.name || NAMES[q.kind], p: tip }); }
      else { if (q.state !== 'charge') { q.state = 'charge'; q.t = 0; } out.push({ type: 'bounced', name: NAMES[q.kind], p: tip }); }
      return out;
    }
    let best = null; for (const w of this.waters) { const h = w.spear(chest, f); if (h && (!best || h.d < best.d)) best = h; }
    if (!best) return out;
    best.take(); const [name, a, b] = SMALL[best.kind], r = records.speared || (records.speared = { n: 0, kinds: {} }); r.n++; r.kinds[best.kind] = (r.kinds[best.kind] || 0) + 1;
    out.push({ type: 'speared', name, kind: best.kind, kg: Math.round((a + (b - a) * this.rand()) * 10) / 10, n: r.n, p: best.p });
    return out;
  }
}
const NAMES = { grey: 'The grey shark', maw: 'The Grinner', needle: 'The needlejaw', eel: 'The crevice eel' };
