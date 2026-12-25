// Health check for one piece of the world: size, holes, seams, inside-out faces, and what happens when people skate it.
// node tools/check.mjs parks/deepdish [--plot deepDish] [--with terrain] [--riders 40] [--time 25] [--calm 0.6] [--json]
import { Builder } from '../src/world/kit.js';
import { PARTS } from '../src/world/parts.js';
import { PLOTS, BOUNDS } from '../src/world/layout.js';
import { SEA } from '../src/world/index.js';
import { CollisionWorld } from '../src/core/collision.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { masher } from './bot.mjs';
import { rng } from '../src/core/math.js';

const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const ids = A[0].split(','), extra = (opt('with', '') || '').split(',').filter(Boolean), out = {}, bad = [];
const b = new Builder(), run = async (id) => { const p = PARTS.find((q) => q.id === id); if (!p) throw new Error(`unknown part ${id}`); const m = await import(new URL('../src/world/' + p.file.slice(2), import.meta.url)); (m.build || m.buildTerrain)(b); };
b.waters.push(...SEA); for (const id of extra) await run(id); const t0 = b.triCount, sp0 = b.spawns.length, w0 = performance.now(); for (const id of ids) await run(id);
const col = b.collision(), w = new CollisionWorld(); w.setGeometry(col); w.setEdges(b.edges); w.setGuides(b.guides); w.waters = b.waters;
out.tris = b.triCount - t0; out.verts = b.vertCount; out.buildMs = Math.round(performance.now() - w0); out.edges = b.edges.length; out.signs = b.signs.length; out.glows = b.glows.length; out.spawns = b.spawns.slice(sp0).map((s) => s.id); out.gaps = b.gaps.map((g) => g.name); if (b._atlas?.full) bad.push('sign atlas is full');
for (const v of b.pos.view()) if (!Number.isFinite(v)) { bad.push('NaN in vertex positions'); break; }

// solid triangles whose vertex normals disagree with the face, or that are huge slivers
{ const P = col.pos, N = col.nrm, I = col.idx; let odd = 0, ex = null; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, c = I[i + 1] * 3, d = I[i + 2] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], wx = P[d] - P[a], wy = P[d + 1] - P[a + 1], wz = P[d + 2] - P[a + 2]; const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue; for (const q of [a, c, d]) if ((nx * N[q] + ny * N[q + 1] + nz * N[q + 2]) / l < 0.35) { odd++; ex ??= [P[a], P[a + 1], P[a + 2]].map((v) => +v.toFixed(1)); break; } } out.oddNormals = odd; if (odd) bad.push(`${odd} solid triangles with vertex normals far from the face, e.g. at ${ex}`); }

// holes and seams over the plot
const plots = (opt('plot', '') || '').split(',').filter(Boolean), h = {}, H = {};
for (const name of plots) {
  const p = PLOTS[name]; if (!p) throw new Error(`unknown plot ${name}`); let holes = 0, firstHole = null, n = 0, seam = 0, firstSeam = null, flipped = 0, firstFlip = null;
  for (let x = p.x0 + 0.13; x < p.x1; x += 0.47) for (let z = p.z0 + 0.13; z < p.z1; z += 0.47) { n++; if (!w.raycast(x, 300, z, 0, -1, 0, 400, h)) { holes++; firstHole ??= [+x.toFixed(1), +z.toFixed(1)]; } else if (h.gy < 0.02) { flipped++; firstFlip ??= [+x.toFixed(1), +h.y.toFixed(1), +z.toFixed(1)]; } }
  const E = (x, z, i, j) => { if (!w.raycast(x + i * 0.05, 1.5, z + j * 0.05, 0, -1, 0, 3, H) || Math.abs(H.y) > 0.021) { seam++; firstSeam ??= [+x.toFixed(1), +z.toFixed(1), H.y?.toFixed(2)]; } };
  for (let x = p.x0 + 0.2; x < p.x1; x += 0.5) { E(x, p.z0, 0, 1); E(x, p.z1, 0, -1); } for (let z = p.z0 + 0.2; z < p.z1; z += 0.5) { E(p.x0, z, 1, 0); E(p.x1, z, -1, 0); }
  out[name] = { samples: n, holes, notFlushAtEdge: seam }; if (holes) bad.push(`${name}: ${holes} of ${n} samples have no ground, first at ${firstHole}`); if (seam) bad.push(`${name}: border not flush at y = 0 in ${seam} places (fine where a wall or the open side is meant), first at ${firstSeam}`);
}

// random riders from the part's spawns
const riders = Number(opt('riders', 40)), secs = Number(opt('time', 25)), calm = Number(opt('calm', 0.6)), S = b.spawns.slice(sp0);
if (S.length && riders) {
  const r = rng(77), why = {}, where = {}, st = { seconds: 0, bails: 0, lost: 0, stuck: 0, lands: 0, grinds: 0, maxAir: 0, maxSpeed: 0, maxDrop: 0, gaps: {}, lifts: 0, left: 0 }; const spots = [], own = (p) => !plots.length || plots.some((n) => { const q = PLOTS[n]; return p[0] > q.x0 - 1 && p[0] < q.x1 + 1 && p[2] > q.z0 - 1 && p[2] < q.z1 + 1; });
  for (let k = 0; k < riders; k++) {
    const s = S[k % S.length], sk = new Skater(w, { lifts: b.lifts, gaps: b.gaps, bounds: BOUNDS }), plan = masher(k * 31 + 5, { calm }), inp = emptyInput(); sk.reset([s.p[0], s.p[1] + 0.1, s.p[2]], (s.yaw + r.range(-12, 12)) * Math.PI / 180, 1); let pad = -1, still = 0, last = [...sk.p];
    for (let i = 0; i < secs / STEP; i++) {
      const t = i * STEP; inp.flick = null; plan(t, sk, inp); if (inp.padOn) { if (pad < 0) pad = t; inp.padT = t - pad; } else { pad = -1; inp.padT = 0; }
      try { sk.step(STEP, inp); } catch (e) { bad.push(`physics threw at ${sk.p.map((v) => v.toFixed(1))}: ${e.message}`); break; }
      if (!sk.p.every(Number.isFinite)) { bad.push(`rider ${k} went NaN near ${last.map((v) => v.toFixed(1))}`); break; }
      // rolling off the plot into a city that is not loaded here counts as 'left', not as a fall through the world
      for (const e of sk.drain()) { if (e.type === 'bail') { st.bails++; why[e.why] = (why[e.why] || 0) + 1; const c = `${Math.round(e.p[0] / 4) * 4},${Math.round(e.p[1] / 3) * 3},${Math.round(e.p[2] / 4) * 4}`; where[c] = (where[c] || 0) + 1; } else if (e.type === 'lost') { if (own(last)) { st.lost++; spots.push(last.map((v) => +v.toFixed(1)).join(',')); } else st.left++; } else if (e.type === 'land') { st.lands++; st.maxAir = Math.max(st.maxAir, e.height); st.maxDrop = Math.max(st.maxDrop, e.drop); } else if (e.type === 'grindOn') st.grinds++; else if (e.type === 'gap') st.gaps[e.name] = (st.gaps[e.name] || 0) + 1; else if (e.type === 'lift') st.lifts++; }
      if (sk.mode !== 'bail') st.maxSpeed = Math.max(st.maxSpeed, sk.speed); if (i % 120 === 0) { const d = Math.hypot(sk.p[0] - last[0], sk.p[1] - last[1], sk.p[2] - last[2]); still = d < 0.35 && sk.mode === 'ground' && inp.drive > 0 ? still + 1 : 0; if (still === 5) { st.stuck++; spots.push('stuck ' + sk.p.map((v) => v.toFixed(1)).join(',')); } last = [...sk.p]; }
    }
    st.seconds += secs;
  }
  st.maxAir = +st.maxAir.toFixed(1); st.maxSpeed = +st.maxSpeed.toFixed(1); st.maxDrop = +st.maxDrop.toFixed(1); out.riders = { ...st, bailsPerMinute: +(st.bails / st.seconds * 60).toFixed(1), why, worstSpots: Object.entries(where).sort((a, c) => c[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} x${n}`), notes: spots.slice(0, 8) };
  if (st.lost) bad.push(`${st.lost} riders fell out of the world${plots.length ? '' : ' (holes, or past the parts loaded here: name the --plot to tell them apart)'}: ${spots.filter((q) => !q.startsWith('stuck')).slice(0, 5).join(' | ')}`);
}
out.problems = bad; console.log(A.includes('--json') ? JSON.stringify(out) : JSON.stringify(out, null, 1));
