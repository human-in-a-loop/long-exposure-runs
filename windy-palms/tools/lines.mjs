// Finds good runs for the other skaters in town: tries hundreds of random riders from every start point, keeps the best, breeds from them,
// throws out whatever does not survive a slightly different start, and writes the winners to src/world/lines.js.
// node tools/lines.mjs [--only dome,spillway] [--tries 260] [--per 2] [--jobs 2] [--dry]
// Run it again after changing the city or the physics. tests/locals.test.mjs says when that is needed.
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildWorld } from '../src/world/index.js';
import { Rider, TENTH } from '../src/core/rider.js';
import { STEP } from '../src/core/physics.js';
import { rng } from '../src/core/math.js';
import { BOUNDS } from '../src/world/layout.js';

const A = process.argv.slice(2), one = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; }, FILE = fileURLToPath(new URL('../src/world/lines.js', import.meta.url));
const TRIES = Number(one('tries', 260)), PER = Number(one('per', 2)), sec = (s) => Math.round(s / STEP), hash = (s) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const FLICKS = [['D', 'UL'], ['D', 'UR'], ['D', 'L'], ['D', 'R'], ['DL', 'U'], ['DL', 'UL'], ['DR', 'UL'], ['DR', 'UR'], ['DL', 'L'], ['DR', 'U'], ['DL', 'UR'], ['D', 'UU']].slice(0, 11), GRAB = ['C', 'U', 'D', 'L', 'R', 'UL', 'DL', 'DR', 'UR'];

/** A free, level place to stand near a start point. */
function stand(w, s, r) {
  const a = s.yaw * Math.PI / 180, f = [Math.sin(a), Math.cos(a)], l = [Math.cos(a), -Math.sin(a)], h = {};
  for (let k = 0; k < 30; k++) {
    const x = r.pick([-1, 1]) * r.range(1.3, 4.2), z = r.range(-1.2, 2.2), p = [s.p[0] + l[0] * x + f[0] * z, s.p[1], s.p[2] + l[1] * x + f[1] * z];
    if (!w.raycast(p[0], p[1] + 1.2, p[2], 0, -1, 0, 3, h) || Math.abs(h.y - s.p[1]) > 0.12 || h.ny < 0.995) continue; const y = h.y; let free = true;
    for (let i = 0; i < 8; i++) if (w.raycast(p[0], y + 0.7, p[2], Math.sin(i * 0.785), 0, Math.cos(i * 0.785), 0.7, h)) free = false;
    const d = Math.hypot(p[0] - s.p[0], p[2] - s.p[2]); if (free && !w.raycast(s.p[0], y + 0.7, s.p[2], (p[0] - s.p[0]) / d, 0, (p[2] - s.p[2]) / d, d, h)) return [+p[0].toFixed(2), +y.toFixed(3), +p[2].toFixed(2)];
  }
  return null;
}

/** Ride once. keep: { line, until } copies the first part of an earlier ride. Fills in a new line and says how good it was. */
function attempt(w, s, seed, keep) {
  const r = rng(seed), R = new Rider(w, { bounds: BOUNDS }), wild = r.range(0.35, 0.9), secs = r.range(11, 21); let line;
  if (keep) { const { line: o, until } = keep; line = { ...o, s: [], t: o.t.filter((q) => q[0] <= until).map((q) => [...q]), h: o.h.filter((q) => q[1] <= until).map((q) => [...q]), stop: 1e9, path: [] }; let n = 0; for (let i = 0; i < o.s.length && n < until; i += 2) { const d = Math.min(o.s[i], Math.ceil((until - n) / TENTH)); line.s.push(d, o.s[i + 1]); n += d * TENTH; } }
  else { const p = stand(w, s, r); if (!p) return null; line = { at: s.id, p, yaw: s.yaw, s: [], t: [], h: [], stop: 1e9, path: [] }; line.s.push(r.int(6, 14), 0); }
  let total = line.s.reduce((a, v, i) => a + (i % 2 ? 0 : v), 0) * TENTH, busy = keep ? keep.until : 0, planned = busy + sec(r.range(1.2, 3)), score = 0, slow = 0, air = 0, loop = false, stopAt = 0, top = 0; const seen = new Set(), say = [], sk = R.sk; R.start(line);
  const again = (k, a, b) => (seen.has(k) ? b : (seen.add(k), a));
  for (let i = 0; i < sec(27); i++) {
    if (i >= total && line.stop > 1e8) { const d = r.int(3, 14), v = r.chance(0.42) ? 0 : r.pick([-1, 1]) * r.pick([2, 3, 4, 5, 6, 8]); line.s.push(d, v); total += d * TENTH; }
    if (line.stop > 1e8 && i > busy) {
      const long = sk.pred ? sk.pred.t : 0;
      if (sk.mode === 'air' && !sk.trick && !sk.grab && sk.airT > 0.05 && sk.airT < 0.3 && long > 0.42) {
        if (long > 0.75 && r.chance(0.5)) { const n = sec(Math.min(long - 0.25, r.range(0.45, 1.3))); line.h.push([i + 8, i + 8 + n, r.pick(GRAB)]); busy = i + 8 + n + 6; say.push('grab'); } else if (r.chance(0.8)) { line.t.push([i, 0, ...r.pick(FLICKS)]); busy = i + 20; }
      } else if (sk.mode === 'ground' && i > planned && sk.speed > 3.5 && sk.up[1] > 0.93) {
        planned = i + sec(r.range(0.8, 3.4)); if (r.chance(wild)) { if (r.chance(0.86)) { line.t.push([i + 34, 28, ...(r.chance(0.35) ? ['D', 'U'] : r.pick(FLICKS))]); busy = i + 40; } else { const n = sec(r.range(0.5, 1.4)); line.h.push([i + 6, i + 6 + n, 'C']); busy = i + n + 12; } }
      } else if (sk.mode === 'grind' && sk.gr.time > 0.5 && r.chance(0.012)) { line.t.push([i + 1, 0, ...r.pick(FLICKS)]); busy = i + 10; }
      if (i > sec(secs) && sk.mode === 'ground' && sk.up[1] > 0.985 && sk.groundT > 0.3) { line.stop = i + 1; stopAt = i; }
    }
    if (i % 120 === 0) line.path.push(sk.p.map((v) => +v.toFixed(1))); R.step(); const was = air; if (sk.mode === 'air') air += STEP; else air = 0; if (sk.up[1] < -0.75 && sk.mode === 'ground') loop = true; top = Math.max(top, sk.speed);
    if (!stopAt && i > 90 && sk.speed < 2.4) slow += STEP; if (slow > 4) return null;
    for (const e of sk.drain()) {
      if (e.type === 'bail' || e.type === 'splash' || e.type === 'lost') return { bad: i, line };
      if (e.type === 'land' && was > 0.45) score += Math.min(3, was) * 2; else if (e.type === 'catch') score += again(e.id, 3, 1); else if (e.type === 'grabOff' && e.time > 0.25) score += again(e.name, 3, 1.2) + e.time; else if (e.type === 'grindOff') { score += Math.min(14, e.dist) * 0.45 + (e.dist > 1.5 ? again(e.name, 2, 0.5) : 0); if (e.dist > 1.5) say.push(e.name); }
      else if (e.type === 'gap') { score += again(e.name, 5, 0); say.push(e.name); } else if (e.type === 'manualOff') score += Math.min(10, e.dist) * 0.2; else if (e.type === 'wall') score -= 3; if (e.type === 'trick') say.push(e.name);
    }
    if (R.done) { const len = i * STEP; if (sk.up[1] < 0.98) return null; line.path.push(sk.p.map((v) => +v.toFixed(1))); return { line, score: score + (loop ? 6 : 0) + (s.p[1] - Math.min(...line.path.map((p) => p[1]))) / 14 + top / 8 - slow * 1.6, say, len, top, loop }; }
  }
  return null;
}

/** Does it still work from a slightly different start? Small rounding differences between phones must not matter either. */
const SHAKES = [[1e-9, 0, 0], [0, -1e-7, 1e-8], [4e-4, 3e-4, 0], [-5e-4, 2e-4, 2e-5], [2e-3, -1e-3, 0], [-1e-3, -2e-3, -5e-5], [6e-4, -6e-4, 1e-4], [-2e-4, 1e-3, -1e-4]];
export function shaken(w, line, shakes = SHAKES) {
  let ok = 0; const R = new Rider(w, { bounds: BOUNDS }), end = line.path.at(-1);
  for (const [dx, dz, turn] of shakes) { R.start(line, { dx, dz, turn }); let bad = false; for (let i = 0; i < sec(28) && !R.done && !bad; i++) { R.step(); for (const e of R.sk.drain()) if (e.type === 'bail' || e.type === 'splash' || e.type === 'lost') bad = true; } const p = R.sk.p; if (!bad && R.done && Math.hypot(p[0] - end[0], p[1] - end[1], p[2] - end[2]) < 6) ok++; } return ok / shakes.length;
}
const apart = (a, b) => { let s = 0; const n = Math.min(a.path.length, b.path.length); for (let i = 0; i < n; i++) s += Math.min(12, Math.hypot(a.path[i][0] - b.path[i][0], a.path[i][2] - b.path[i][2])); return s / n; };

function search(w, s) {
  const out = []; let seed = hash(s.id);
  for (let n = 0; n < PER; n++) {
    let top = []; const add = (q) => { if (!q || q.bad) return; q.worth = q.score * (out.length ? Math.min(1, Math.min(...out.map((o) => apart(o.line, q.line))) / 5) : 1); if (top.length > 7 && q.worth <= top.at(-1).worth) return; if (top.some((o) => Math.abs(o.score - q.score) < 1e-9)) return; if (shaken(w, q.line, SHAKES.slice(2, 5)) < 1) return; top.push(q); top.sort((a, b) => b.worth - a.worth); top = top.slice(0, 8); };
    for (let i = 0; i < TRIES; i++) { const r = rng(++seed); if (i < TRIES * 0.3 || !top.length) add(attempt(w, s, seed)); else { const o = top[Math.floor(r.range(0, 1) ** 2 * top.length)]; add(attempt(w, s, seed, { line: o.line, until: Math.floor(o.line.stop * r.range(0.12, 0.92)) })); } }
    const best = top.find((q) => shaken(w, q.line) === 1); if (best) out.push(best);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = one('only', '').split(',').filter(Boolean), t0 = Date.now();
  if (process.send) { const d = await buildWorld({ strict: true }); for (const s of d.spawns) if (only.includes(s.id)) process.send({ id: s.id, found: search(d.world, s) }); process.disconnect(); }
  else {
    const d = await buildWorld({ strict: true }), ids = d.spawns.map((s) => s.id).filter((id) => !only.length || only.includes(id)), jobs = Number(one('jobs', 2)), got = new Map();
    await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise((ok, no) => { const mine = ids.filter((_, i) => i % jobs === j); if (!mine.length) return ok(); const c = fork(fileURLToPath(import.meta.url), ['--only', mine.join(), '--tries', TRIES, '--per', PER]); c.on('message', (m) => { got.set(m.id, m.found); for (const q of m.found) console.log(m.id.padEnd(18), `score ${q.score.toFixed(0).padStart(3)}  ${q.len.toFixed(0)} s  top ${q.top.toFixed(0)} m/s ${q.loop ? ' LOOP ' : ' '} ${q.say.join(', ')}`); if (!m.found.length) console.log(m.id.padEnd(18), 'nothing good'); }); c.on('exit', (code) => (code ? no(new Error(`search stopped with ${code}`)) : ok())); })));
    let old = []; try { old = JSON.parse(readFileSync(FILE, 'utf8').match(/LINES = (\[[\s\S]*\]);/)[1].replace(/,\n\]/, '\n]')); } catch { /* first run */ }
    const lines = d.spawns.flatMap((s) => (got.has(s.id) ? got.get(s.id).map((q) => ({ ...q.line, stop: q.line.stop })) : old.filter((l) => l.at === s.id)));
    if (!A.includes('--dry')) writeFileSync(FILE, `// Runs for the other skaters in town, as lists of thumb moves. Found by tools/lines.mjs, not written by hand. What the letters mean: core/rider.js\nexport const LINES = [\n${lines.map((l) => JSON.stringify(l)).join(',\n')},\n];\n`);
    console.log(`${lines.length} lines, ${(JSON.stringify(lines).length / 1024).toFixed(1)} KB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
}
