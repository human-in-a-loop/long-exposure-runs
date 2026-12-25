// What a whale leaves behind: whatever stands in the circle is pressed flat, picture and solid alike, until the city puts itself back.
import { lerp, clamp01 } from './math.js';

/** Only what stands between FLOOR and UP metres above the landing is pressed, so tall buildings shrug it off. */
export const FLOOR = 0.3, UP = 16, FLAT = 0.1;
const CELL = 4;

export class Craters {
  /** world: CollisionWorld; chunks: the drawn geometry, whose position arrays are the ones the graphics card reads. */
  constructor(world, chunks = []) {
    this.w = world; this.chunks = chunks; this.list = [];
    this.tris = new Map();                                  // triangle → its own 12 + 9 numbers as built
    this.verts = chunks.map(() => new Map());               // chunk → vertex → its height as built
    this.changed = new Set();                               // position arrays to send to the card again
  }

  /** Where a point built at (x, y, z) stands now. */
  height(x, y, z) {
    let out = y;
    for (const c of this.list) {
      if (y <= c.y + FLOOR || y > c.y + UP) continue; const d = Math.hypot(x - c.x, z - c.z); if (d >= c.r) continue;
      const u = clamp01((d / c.r - 0.55) / 0.45), k = lerp(FLAT, 1, u * u * (3 - 2 * u)); out = Math.min(out, c.y + FLOOR + (y - c.y - FLOOR) * k);
    }
    return out;
  }

  add(x, y, z, r) {
    const c = { x, y, z, r, age: 0, tris: [], verts: [], edges: [] }, inside = (px, py, pz) => py > y + FLOOR && py <= y + UP && (px - x) ** 2 + (pz - z) ** 2 < r * r;
    this.list.push(c); const w = this.w, T = w.tri;
    if (T) {
      const seen = new Set(), i0 = Math.max(0, Math.floor((x - r - w.x0) / CELL)), i1 = Math.min(w.nx - 1, Math.floor((x + r - w.x0) / CELL)), j0 = Math.max(0, Math.floor((z - r - w.z0) / CELL)), j1 = Math.min(w.nz - 1, Math.floor((z + r - w.z0) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = w.cellStart[j * w.nx + i], e = w.cellStart[j * w.nx + i + 1]; k < e; k++) {
        const id = w.cellList[k]; if (seen.has(id)) continue; seen.add(id); const s = this.tris.get(id), o = id * 12, A = s || T, q = s ? 0 : o;
        const hit = inside(A[q], A[q + 1], A[q + 2]) || inside(A[q] + A[q + 3], A[q + 1] + A[q + 4], A[q + 2] + A[q + 5]) || inside(A[q] + A[q + 6], A[q + 1] + A[q + 7], A[q + 2] + A[q + 8]);
        if (!hit) continue; if (!s) { const keep = new Float32Array(21); keep.set(T.subarray(o, o + 12)); keep.set(w.tn.subarray(id * 9, id * 9 + 9), 12); this.tris.set(id, keep); } c.tris.push(id);
      }
    }
    this.chunks.forEach((m, n) => {
      if (m.max[0] < x - r || m.min[0] > x + r || m.max[2] < z - r || m.min[2] > z + r || m.min[1] > y + UP || m.max[1] < y + FLOOR) return; const P = m.pos, keep = this.verts[n];
      for (let v = 0, i = 0; i < P.length; v++, i += 3) { const was = keep.get(v) ?? P[i + 1]; if (!inside(P[i], was, P[i + 2])) continue; keep.set(v, was); c.verts.push(n, v); }
    });
    // nothing flattened can be ground along
    const gone = new Set();
    for (const e of w.edges || []) if (inside(e.ax + e.ex * e.len / 2, e.ay + e.ey * e.len / 2, e.az + e.ez * e.len / 2)) { c.edges.push(e); e.off = (e.off || 0) + 1; if (e.off === 1) { gone.add(e); e.cells = []; } }
    if (gone.size) for (const a of w.edgeCells.values()) for (let i = a.length - 1; i >= 0; i--) if (gone.has(a[i])) { a[i].cells.push(a); a.splice(i, 1); }
    this._press(c); c.level = this._level(c); return c;
  }

  remove(c) {
    const i = this.list.indexOf(c); if (i < 0) return; this.list.splice(i, 1); this._press(c);
    for (const e of c.edges) if (--e.off === 0) { for (const a of e.cells) a.push(e); e.cells = null; }
    // whatever no other crater touches is as built again: forget it
    const tris = new Set(this.list.flatMap((o) => o.tris)); for (const id of c.tris) if (!tris.has(id)) this.tris.delete(id);
    const verts = new Set(); for (const o of this.list) for (let k = 0; k < o.verts.length; k += 2) verts.add(o.verts[k] * 1e7 + o.verts[k + 1]);
    for (let k = 0; k < c.verts.length; k += 2) if (!verts.has(c.verts[k] * 1e7 + c.verts[k + 1])) this.verts[c.verts[k]].delete(c.verts[k + 1]);
  }

  /** How far out the ground stays level, so that rubble is never left hanging over an edge. */
  _level(c) {
    const w = this.w, h = {};
    for (const k of [1, 0.7, 0.45]) {
      let ok = true; for (let i = 0; ok && i < 12; i++) { const a = i * Math.PI / 6, x = c.x + Math.sin(a) * c.r * k, z = c.z + Math.cos(a) * c.r * k; ok = !!w.raycast(x, c.y + 2.5, z, 0, -1, 0, 4, h) && h.y > c.y - 0.4 && h.y < c.y + 2.2 && !(w.waterAt(x, z) > h.y); }
      if (ok) return c.r * k;
    }
    return 0;
  }

  _press(c) {
    const w = this.w;
    for (const id of c.tris) {
      const s = this.tris.get(id), o = id * 12, T = w.tri, x = s[0], y = s[1], z = s[2];
      const a = this.height(x, y, z), b = this.height(x + s[3], y + s[4], z + s[5]), d = this.height(x + s[6], y + s[7], z + s[8]);
      T[o + 1] = a; T[o + 4] = b - a; T[o + 7] = d - a;
      if (a === y && b === y + s[4] && d === y + s[7]) { T.set(s.subarray(0, 12), o); w.tn.set(s.subarray(12), id * 9); continue; }
      const ux = T[o + 3], uy = T[o + 4], uz = T[o + 5], vx = T[o + 6], vy = T[o + 7], vz = T[o + 8], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
      T[o + 9] = nx / l; T[o + 10] = ny / l; T[o + 11] = nz / l; for (let k = 0; k < 9; k += 3) { w.tn[id * 9 + k] = nx / l; w.tn[id * 9 + k + 1] = ny / l; w.tn[id * 9 + k + 2] = nz / l; }
    }
    for (let k = 0; k < c.verts.length; k += 2) {
      const n = c.verts[k], v = c.verts[k + 1], P = this.chunks[n].pos, was = this.verts[n].get(v); if (was === undefined) continue; P[v * 3 + 1] = this.height(P[v * 3], was, P[v * 3 + 2]); this.changed.add(P);
    }
  }
}
