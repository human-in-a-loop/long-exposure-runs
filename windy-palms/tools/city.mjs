// Health check for the whole city at once: what check.mjs cannot see, because parts meet here.
// node tools/city.mjs [--parts a,b] [--riders 34] [--time 40] [--flicker [--who]] [--holes] [--json]     (no flags: spawns, budgets, riders)
// --who names the source lines that made each pair of overlapping faces.
import { buildWorld } from '../src/world/index.js';
import { Builder } from '../src/world/kit.js';
import { CITY, BOUNDS, DITCH_FLOOR } from '../src/world/layout.js';
import { SERPENT, SKYLINE, CONNECTOR, GRAVITY } from '../src/world/parks/hills/lines.js';
import { CollisionWorld } from '../src/core/collision.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { masher, ride } from './bot.mjs';
import { rng } from '../src/core/math.js';

const A = process.argv.slice(2), has = (k) => A.includes(`--${k}`), opt = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; }, r1 = (v) => +v.toFixed(1), at = (p) => p.map(r1).join(',');
const made = [];
if (has('who')) {          // remember which line of which part asked for every triangle
  const tri = Builder.prototype.tri; Error.stackTraceLimit = 14;
  Builder.prototype.tri = function (...a) { const n = this.vis.n, r = tri.apply(this, a); if (this.vis.n > n) { const at = new Error().stack.split('\n').filter((l) => /src\/world\//.test(l) && !/world\/kit\.js/.test(l)).slice(0, 2).map((l) => l.replace(/^.*src\/world\/([^:]+):(\d+):(\d+).*$/, '$1:$2:$3')).join(' < '); for (let k = n; k < this.vis.n; k++) made[k] = at; } return r; };
}
const t0 = performance.now(), d = await buildWorld({ only: opt('parts')?.split(',') }), w = d.world, out = {}, bad = [], h = {};
const count = (list) => list.reduce((a, c) => a + c.idx.length / 3, 0);
out.build = { ms: Math.round(performance.now() - t0), parts: d.report.map((p) => (p.missing ? `${p.id} MISSING` : `${p.id} ${p.tris} tris ${p.ms} ms`)), tris: count(d.chunks), detail: count(d.chunks.filter((c) => c.detail)), chunks: d.chunks.length, solid: d.b.collision().idx.length / 3, edges: d.b.edges.length, signs: d.signs.length, glows: d.glows.length, lifts: d.lifts.length, zones: d.zones.length, atlasFull: !!d.b._atlas?.full, atlasRows: d.b._atlas?.y };
if (d.b._atlas?.full) bad.push('sign atlas is full: some signs are blank'); if (out.build.tris > 480000) bad.push(`${out.build.tris} triangles`);

// spawns: unique, on the ground, room to start, and a push straight ahead does not end in tears
const ids = new Set(), orders = new Set(); out.spawns = [];
for (const s of d.spawns) {
  if (ids.has(s.id)) bad.push(`spawn id ${s.id} used twice`); ids.add(s.id); if (orders.has(s.order)) bad.push(`spawn order ${s.order} used twice (${s.id})`); orders.add(s.order); if (!s.name || !s.desc) bad.push(`spawn ${s.id} lacks a name or description`);
  if (!w.raycast(s.p[0], s.p[1] + 1, s.p[2], 0, -1, 0, 3, h)) { bad.push(`spawn ${s.id} hangs in the air at ${at(s.p)}`); continue; } const drop = s.p[1] - h.y; if (Math.abs(drop) > 0.35) bad.push(`spawn ${s.id} is ${drop.toFixed(2)} m off the ground`);
  const go = (drive, secs) => { const sk = new Skater(w, { lifts: d.lifts, gaps: d.gaps, bounds: BOUNDS }); sk.reset([...s.p], s.yaw * Math.PI / 180, 0); return ride(sk, secs, (t, k, i) => { i.drive = drive; }); };
  const a = go(1, 6), bail = a.has('bail')[0]; out.spawns.push(`${s.order} ${s.id} "${s.name}" ${at(s.p)} yaw ${s.yaw}: ${r1(a.maxV)} m/s top, ${bail ? `bail (${bail.why}) after ${bail.t} s` : 'clean'}${a.has('lift').length ? ', took a lift' : ''}${a.has('lost').length ? ', LOST' : ''}`); if (a.has('lost').length) bad.push(`pushing straight from ${s.id} leaves the world`);
}
{ const names = {}; for (const g of d.gaps) (names[g.name] ||= []).push(g); out.gaps = Object.keys(names); }

if (has('holes')) {
  const miss = (x0, x1, z0, z1, step, y) => { let n = 0; const ex = []; for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) { const wx = x + 0.0137, wz = z + 0.0211; if (!w.raycast(wx, y, wz, 0, -1, 0, y + 70, h) && w.waterAt(wx, wz) < -50) { n++; if (ex.length < 12) ex.push(`${r1(wx)},${r1(wz)}`); } } return { n, ex }; };
  out.holes = { city: miss(CITY.x0, CITY.x1, CITY.z0, CITY.z1, 0.7, 250), beach: miss(-425, -303, -207, 287, 1.3, 60), hills: miss(-420, 460, -550, -207, 2.1, 300), east: miss(287, 460, -207, 460, 2.1, 300), ditch: miss(-380, 296, 287, 387, 0.9, 120), south: miss(-372, 300, 387, 466, 1.7, 120) };
  for (const k in out.holes) if (out.holes[k].n) bad.push(`${k}: ${out.holes[k].n} samples without ground, e.g. ${out.holes[k].ex.slice(0, 5).join(' | ')}`);
  const runs = { serpent: SERPENT, skyline: SKYLINE, connector: CONNECTOR, gravity: GRAVITY.pts.filter(([z]) => z > -430).map(([z, y]) => [GRAVITY.x, y, z]) };
  let rib = 0, ex = null; for (const k in runs) for (const p of runs[k]) if (!w.raycast(p[0], p[1] + 3, p[2], 0, -1, 0, 4.5, h)) { rib++; ex ??= `${k} ${at(p)}`; } if (rib) bad.push(`${rib} points of the hill roads without a road, e.g. ${ex}`); void DITCH_FLOOR;
}

if (has('flicker')) {
  // drawn faces that lie on top of each other within 6 mm and face the same way fight for the same pixels
  let nv = 0, ni = 0; for (const c of d.chunks) { nv += c.pos.length / 3; ni += c.idx.length; } const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), idx = new Uint32Array(ni), who = new Uint32Array(nv); let v = 0, i = 0;
  for (const c of d.chunks) { pos.set(c.pos, v * 3); for (let k = 0; k < c.pos.length / 3; k++) { for (let q = 0; q < 3; q++) nrm[(v + k) * 3 + q] = c.nrm[k * 4 + q] / 127; who[v + k] = c.col[k * 4] << 16 | c.col[k * 4 + 1] << 8 | c.col[k * 4 + 2]; } for (const q of c.idx) idx[i++] = q + v; v += c.pos.length / 3; }
  const W = new CollisionWorld(), n = ni / 3; W.setGeometry({ pos, nrm, idx, surf: new Uint8Array(n) }); const seen = new Map(), g = {}; const probe = (ox, oy, oz, dx, dy, dz, max) => { let t = 0; for (let k = 0; k < 24 && t < max; k++) { if (!W.raycast(ox + dx * t, oy + dy * t, oz + dz * t, dx, dy, dz, max - t, g)) return; const hit = t + g.t, tri = g.tri, c0 = who[idx[tri * 3]]; if (W.raycast(ox + dx * (hit + 1e-4), oy + dy * (hit + 1e-4), oz + dz * (hit + 1e-4), dx, dy, dz, 0.006, h) && h.tri !== tri && who[idx[h.tri * 3]] !== c0) { const key = [g.x, g.y, g.z].map((q) => Math.round(q / 6) * 6).join(','); const e = seen.get(key) || { n: 0, q: [g.x, g.y, g.z], p: at([g.x, g.y, g.z]), dir: dy ? 'flat' : 'wall' }; e.n++; seen.set(key, e); } t = hit + 0.02; } };
  const step = Number(opt('step', 0.9)); for (let x = -425; x < 460; x += step) for (let z = -300; z < 460; z += step) probe(x + 0.017, 180, z + 0.023, 0, -1, 0, 200); for (let y = 0.35; y < 60; y += y < 8 ? 0.45 : 2.3) { for (let z = -205; z < 390; z += step * 1.4) { probe(-425, y, z + 0.031, 1, 0, 0, 880); probe(455, y, z + 0.031, -1, 0, 0, 880); } for (let x = -420; x < 390; x += step * 1.4) { probe(x + 0.031, y, -210, 0, 0, 1, 660); probe(x + 0.031, y, 455, 0, 0, -1, 660); } }
  const list = [...seen.values()].sort((a, b) => b.n - a.n);
  if (has('who')) {
    const P = d.b.pos.a, I = d.b.idx.a, V = d.b.vis.a; for (const e of list) e.who = new Set();
    for (let t = 0; t < d.b.vis.n; t++) {
      if (!V[t]) continue; const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      for (const e of list) {
        const q = e.q; if (q[0] < Math.min(P[a], P[b], P[c]) - 0.01 || q[0] > Math.max(P[a], P[b], P[c]) + 0.01 || q[2] < Math.min(P[a + 2], P[b + 2], P[c + 2]) - 0.01 || q[2] > Math.max(P[a + 2], P[b + 2], P[c + 2]) + 0.01 || q[1] < Math.min(P[a + 1], P[b + 1], P[c + 1]) - 0.01 || q[1] > Math.max(P[a + 1], P[b + 1], P[c + 1]) + 0.01) continue;
        const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v2 = [0, 1, 2].map((k) => P[c + k] - P[a + k]), m = [u[1] * v2[2] - u[2] * v2[1], u[2] * v2[0] - u[0] * v2[2], u[0] * v2[1] - u[1] * v2[0]], l = Math.hypot(...m) || 1, off = Math.abs((q[0] - P[a]) * m[0] + (q[1] - P[a + 1]) * m[1] + (q[2] - P[a + 2]) * m[2]) / l;
        if (off < 0.009) e.who.add(made[t]);
      }
    }
  } out.flicker = { spots: list.length, worst: list.slice(0, has('who') ? 400 : 25).map((e) => `${e.p} ${e.dir} x${e.n}${e.who ? ` : ${[...e.who].join(' | ')}` : ''}`) }; if (list.length) bad.push(`${list.length} places where two drawn faces overlap`);
}

// random riders from every spawn
const riders = Number(opt('riders', 34)), secs = Number(opt('time', 40)), st = { seconds: 0, bails: 0, lost: 0, stuck: 0, maxAir: 0, maxSpeed: 0, why: {}, lost_at: [], stuck_at: [] }, where = {}, areas = {};
if (riders && d.spawns.length) {
  const rnd = rng(4242), t1 = performance.now();
  for (let k = 0; k < riders; k++) {
    const s = d.spawns[k % d.spawns.length], sk = new Skater(w, { lifts: d.lifts, gaps: d.gaps, bounds: BOUNDS }), plan = masher(k * 97 + 11, { calm: 0.65 }), inp = emptyInput(); sk.reset([...s.p], (s.yaw + rnd.range(-25, 25)) * Math.PI / 180, 1); let pad = -1, still = 0, last = [...sk.p]; const A1 = (areas[s.id] ||= { bails: 0, lost: 0, stuck: 0, secs: 0 }); A1.secs += secs;
    for (let i = 0; i < secs / STEP; i++) {
      const t = i * STEP; inp.flick = null; plan(t, sk, inp); if (inp.padOn) { if (pad < 0) pad = t; inp.padT = t - pad; } else { pad = -1; inp.padT = 0; } sk.step(STEP, inp); if (!sk.p.every(Number.isFinite)) { bad.push(`rider from ${s.id} went NaN near ${at(last)}`); break; }
      for (const e of sk.drain()) { if (e.type === 'bail') { st.bails++; A1.bails++; st.why[e.why] = (st.why[e.why] || 0) + 1; const c = e.p.map((q) => Math.round(q / 5) * 5).join(','); where[c] = (where[c] || 0) + 1; } else if (e.type === 'lost') { st.lost++; A1.lost++; st.lost_at.push(`${s.id}: ${at(last)}`); } else if (e.type === 'land') st.maxAir = Math.max(st.maxAir, e.height); }
      if (sk.mode !== 'bail') st.maxSpeed = Math.max(st.maxSpeed, sk.speed); if (i % 120 === 0) { const m = Math.hypot(sk.p[0] - last[0], sk.p[1] - last[1], sk.p[2] - last[2]); still = m < 0.35 && sk.mode === 'ground' && inp.drive > 0 ? still + 1 : 0; if (still === 5) { st.stuck++; A1.stuck++; st.stuck_at.push(`${s.id}: ${at(sk.p)}`); } last = [...sk.p]; }
    } st.seconds += secs;
  }
  out.riders = { ...st, maxAir: r1(st.maxAir), maxSpeed: r1(st.maxSpeed), bailsPerMinute: r1(st.bails / st.seconds * 60), usPerStep: r1((performance.now() - t1) * 1000 / (st.seconds / STEP)), worst: Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} x${n}`), bySpawn: areas }; if (st.lost) bad.push(`${st.lost} riders fell out of the world: ${st.lost_at.slice(0, 5).join(' | ')}`); if (st.stuck) bad.push(`${st.stuck} riders got stuck: ${st.stuck_at.slice(0, 5).join(' | ')}`);
}
out.problems = bad; console.log(has('json') ? JSON.stringify(out) : JSON.stringify(out, null, 1));
