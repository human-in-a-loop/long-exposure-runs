// Static triangle world with a uniform XZ grid, smooth-normal raycasts, sphere push-out and grindable edges.
import { clamp } from './math.js';

const CELL = 4;

export class CollisionWorld {
  constructor() {
    this.triCount = 0;
    this.edges = [];        // [{ax,ay,az,bx,by,bz,ex,ey,ez,len,kind,mx,mz,prev,next,line,s0}]
    this.lines = [];        // polylines the segments belong to
    this.stamp = 0;
    this.boxes = [];        // moving boxes (cars, trains), each with x y z hx hy hz yaw vx vz kind ref
    this.waters = [];       // {x0,x1,z0,z1,y}
    this.hasGuides = false;
    this.extra = [];        // small add-on worlds (ramps the player has put down); same rays and spheres see them
  }

  /**
   * @param {{pos:Float32Array,nrm:Float32Array,idx:Uint32Array,surf:Uint8Array}} g
   *   pos and nrm hold xyz per vertex; idx three vertex ids per triangle; surf one surface id per triangle.
   */
  setGeometry(g) {
    const n = g.idx.length / 3;
    this.triCount = n;
    this.surf = g.surf;
    const T = this.tri = new Float32Array(n * 12);   // v0, e1, e2, geometric normal
    const N = this.tn = new Float32Array(n * 9);     // three vertex normals
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    const { pos, nrm, idx } = g;
    for (let i = 0; i < n; i++) {
      const a = idx[i * 3] * 3, b = idx[i * 3 + 1] * 3, c = idx[i * 3 + 2] * 3, o = i * 12, q = i * 9;
      const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
      const ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az;
      const wx = pos[c] - ax, wy = pos[c + 1] - ay, wz = pos[c + 2] - az;
      T[o] = ax; T[o + 1] = ay; T[o + 2] = az;
      T[o + 3] = ux; T[o + 4] = uy; T[o + 5] = uz;
      T[o + 6] = wx; T[o + 7] = wy; T[o + 8] = wz;
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz) || 1;
      T[o + 9] = nx / l; T[o + 10] = ny / l; T[o + 11] = nz / l;
      N[q] = nrm[a]; N[q + 1] = nrm[a + 1]; N[q + 2] = nrm[a + 2];
      N[q + 3] = nrm[b]; N[q + 4] = nrm[b + 1]; N[q + 5] = nrm[b + 2];
      N[q + 6] = nrm[c]; N[q + 7] = nrm[c + 1]; N[q + 8] = nrm[c + 2];
      x0 = Math.min(x0, ax, ax + ux, ax + wx); x1 = Math.max(x1, ax, ax + ux, ax + wx);
      z0 = Math.min(z0, az, az + uz, az + wz); z1 = Math.max(z1, az, az + uz, az + wz);
    }
    if (!n) { x0 = z0 = 0; x1 = z1 = CELL; }
    this.x0 = Math.floor(x0 / CELL) * CELL - CELL; this.z0 = Math.floor(z0 / CELL) * CELL - CELL;
    this.nx = Math.ceil((x1 - this.x0) / CELL) + 2; this.nz = Math.ceil((z1 - this.z0) / CELL) + 2;
    const cells = this.nx * this.nz, count = new Uint32Array(cells + 1);
    const visit = (fn) => {
      for (let i = 0; i < n; i++) {
        const o = i * 12, ax = T[o], az = T[o + 2], bx = ax + T[o + 3], bz = az + T[o + 5], cx = ax + T[o + 6], cz = az + T[o + 8];
        const i0 = Math.floor((Math.min(ax, bx, cx) - 1e-3 - this.x0) / CELL), i1 = Math.floor((Math.max(ax, bx, cx) + 1e-3 - this.x0) / CELL);
        const j0 = Math.floor((Math.min(az, bz, cz) - 1e-3 - this.z0) / CELL), j1 = Math.floor((Math.max(az, bz, cz) + 1e-3 - this.z0) / CELL);
        const big = (i1 - i0) > 1 && (j1 - j0) > 1;
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
          if (big && !triHitsCell(ax, az, bx, bz, cx, cz, this.x0 + k * CELL, this.z0 + j * CELL)) continue;
          fn(j * this.nx + k, i);
        }
      }
    };
    visit((c) => { count[c + 1]++; });
    for (let c = 0; c < cells; c++) count[c + 1] += count[c];
    const fill = count.slice(0, cells), list = new Uint32Array(count[cells]);
    visit((c, i) => { list[fill[c]++] = i; });
    this.cellStart = count; this.cellList = list;
    this.marks = new Uint32Array(n);
    this.edgeCells = new Map();
    return this;
  }

  /**
   * Nearest front-facing hit. `d` must be unit length. Fills `out` and returns true on a hit.
   * out: {t, x,y,z, nx,ny,nz (smooth), gx,gy,gz (geometric), surf, tri}
   */
  raycast(ox, oy, oz, dx, dy, dz, max, out) {
    let ok = this._ray(ox, oy, oz, dx, dy, dz, max, out);
    for (const w of this.extra) if (w._ray(ox, oy, oz, dx, dy, dz, ok ? out.t : max, _x)) { Object.assign(out, _x); ok = true; }
    return ok;
  }
  _ray(ox, oy, oz, dx, dy, dz, max, out) {
    const T = this.tri, marks = this.marks, st = ++this.stamp, start = this.cellStart, list = this.cellList;
    let best = max, bi = -1, bu = 0, bv = 0;
    let i = Math.floor((ox - this.x0) / CELL), j = Math.floor((oz - this.z0) / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const adx = Math.abs(dx), adz = Math.abs(dz);
    let tx = adx > 1e-9 ? ((this.x0 + (i + (dx > 0 ? 1 : 0)) * CELL) - ox) / dx : Infinity;
    let tz = adz > 1e-9 ? ((this.z0 + (j + (dz > 0 ? 1 : 0)) * CELL) - oz) / dz : Infinity;
    const ddx = adx > 1e-9 ? CELL / adx : Infinity, ddz = adz > 1e-9 ? CELL / adz : Infinity;
    let tin = 0;
    while (tin <= best) {
      if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) {
        const c = j * this.nx + i;
        for (let k = start[c], e = start[c + 1]; k < e; k++) {
          const id = list[k];
          if (marks[id] === st) continue;
          marks[id] = st;
          const o = id * 12;
          const nd = dx * T[o + 9] + dy * T[o + 10] + dz * T[o + 11];
          if (nd >= -1e-7) continue;                       // back face or parallel
          const sx = ox - T[o], sy = oy - T[o + 1], sz = oz - T[o + 2];
          const t = -(sx * T[o + 9] + sy * T[o + 10] + sz * T[o + 11]) / nd;
          if (t < 0 || t >= best) continue;
          const e1x = T[o + 3], e1y = T[o + 4], e1z = T[o + 5], e2x = T[o + 6], e2y = T[o + 7], e2z = T[o + 8];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-14 && det < 1e-14) continue;
          const inv = 1 / det;
          const u = (sx * px + sy * py + sz * pz) * inv;
          if (u < -1e-4 || u > 1.0001) continue;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < -1e-4 || u + v > 1.0001) continue;
          best = t; bi = id; bu = u; bv = v;
        }
      }
      const tout = Math.min(tx, tz);
      if (tout >= best || tout === Infinity) break;
      if (tx < tz) { i += si; tx += ddx; } else { j += sj; tz += ddz; }
      tin = tout;
    }
    if (bi < 0) return false;
    const o = bi * 12, q = bi * 9, N = this.tn, w = 1 - bu - bv;
    let nx = N[q] * w + N[q + 3] * bu + N[q + 6] * bv, ny = N[q + 1] * w + N[q + 4] * bu + N[q + 7] * bv, nz = N[q + 2] * w + N[q + 5] * bu + N[q + 8] * bv;
    const l = Math.hypot(nx, ny, nz) || 1;
    out.t = best; out.x = ox + dx * best; out.y = oy + dy * best; out.z = oz + dz * best;
    out.nx = nx / l; out.ny = ny / l; out.nz = nz / l;
    out.gx = T[o + 9]; out.gy = T[o + 10]; out.gz = T[o + 11];
    out.surf = this.surf[bi]; out.tri = bi;
    return true;
  }

  /** Height of the highest upward-facing surface at (x, z) at or below `from`. Returns -Infinity when there is none. */
  heightAt(x, z, from = 400, out = _h) {
    return this.raycast(x, from, z, 0, -1, 0, from + 200, out) ? out.y : -Infinity;
  }

  /**
   * Deepest push-out of a sphere against front-facing triangles. Returns true when touching.
   * out: {x,y,z (push direction), depth, surf}
   */
  sphere(cx, cy, cz, r, out) {
    let ok = this._ball(cx, cy, cz, r, out);
    for (const w of this.extra) if (w._ball(cx, cy, cz, r, _x) && (!ok || _x.depth > out.depth)) { out.x = _x.x; out.y = _x.y; out.z = _x.z; out.depth = _x.depth; out.surf = _x.surf; ok = true; }
    return ok;
  }
  _ball(cx, cy, cz, r, out) {
    const T = this.tri, marks = this.marks, st = ++this.stamp;
    const i0 = Math.floor((cx - r - this.x0) / CELL), i1 = Math.floor((cx + r - this.x0) / CELL);
    const j0 = Math.floor((cz - r - this.z0) / CELL), j1 = Math.floor((cz + r - this.z0) / CELL);
    let best = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
      const c = j * this.nx + i;
      for (let k = this.cellStart[c], e = this.cellStart[c + 1]; k < e; k++) {
        const id = this.cellList[k];
        if (marks[id] === st) continue;
        marks[id] = st;
        const o = id * 12, ax = T[o], ay = T[o + 1], az = T[o + 2];
        const px = cx - ax, py = cy - ay, pz = cz - az;
        const h = px * T[o + 9] + py * T[o + 10] + pz * T[o + 11];
        if (h < 0 || h > r) continue;
        closestOnTri(px, py, pz, T[o + 3], T[o + 4], T[o + 5], T[o + 6], T[o + 7], T[o + 8]);
        const qx = px - _c[0], qy = py - _c[1], qz = pz - _c[2], d = Math.hypot(qx, qy, qz);
        if (d >= r) continue;
        const depth = r - d;
        if (depth > best) {
          best = depth;
          if (d > 1e-5) { out.x = qx / d; out.y = qy / d; out.z = qz / d; } else { out.x = T[o + 9]; out.y = T[o + 10]; out.z = T[o + 11]; }
          out.depth = depth; out.surf = this.surf[id];
        }
      }
    }
    return best > 0;
  }

  /**
   * Register grindable polylines.
   * @param {Array<{pts:number[][], kind:string, closed?:boolean, inward?:number[][]}>} lines
   *   kind: 'rail' | 'ledge' | 'coping' | 'curb'. inward: per-point horizontal unit vector towards the rideable face (copings).
   */
  setEdges(lines) {
    // A stretch that was there before keeps the same object, so that a grind under way stays on its own rail when
    // other places come and go and everything is numbered again.
    const was = new Map(); for (const e of this.edges || []) was.set(`${e.ax},${e.ay},${e.az},${e.bx},${e.by},${e.bz}`, e);
    this.lines = lines; this.edges = []; this.edgeCells = new Map();
    lines.forEach((L, li) => {
      const first = this.edges.length, n = L.pts.length;
      let s = 0;
      for (let i = 0; i < n - (L.closed ? 0 : 1); i++) {
        const a = L.pts[i], b = L.pts[(i + 1) % n];
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
        if (l < 1e-4) continue;
        const m = L.inward ? L.inward[i] : null, m2 = L.inward ? L.inward[(i + 1) % n] : null;
        const key = `${a[0]},${a[1]},${a[2]},${b[0]},${b[1]},${b[2]}`, edge = was.get(key) || {}; was.delete(key);
        this.edges.push(Object.assign(edge, {
          id: this.edges.length, line: li, kind: L.kind, surf: L.surf ?? 3, drag: L.drag || 0,
          ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2], ex: dx / l, ey: dy / l, ez: dz / l, len: l, s0: s,
          mx: m ? m[0] : 0, mz: m ? m[2] ?? m[1] : 0, nx: m2 ? m2[0] : 0, nz: m2 ? m2[2] ?? m2[1] : 0, prev: -1, next: -1,
        }));
        s += l;
      }
      L.length = s;
      const last = this.edges.length - 1;
      for (let i = first; i <= last; i++) {
        this.edges[i].prev = i > first ? i - 1 : (L.closed ? last : -1);
        this.edges[i].next = i < last ? i + 1 : (L.closed ? first : -1);
      }
    });
    for (const e of this.edges) {
      const i0 = Math.floor((Math.min(e.ax, e.bx) - 1) / CELL), i1 = Math.floor((Math.max(e.ax, e.bx) + 1) / CELL);
      const j0 = Math.floor((Math.min(e.az, e.bz) - 1) / CELL), j1 = Math.floor((Math.max(e.az, e.bz) + 1) / CELL);
      const long = e.len > CELL * 2;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (long) {
          const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL;
          const t = clamp(((cx - e.ax) * e.ex + (cz - e.az) * e.ez) / Math.max(1e-6, e.ex * e.ex + e.ez * e.ez), 0, e.len);
          if (Math.hypot(e.ax + e.ex * t - cx, e.az + e.ez * t - cz) > CELL * 0.71 + 1.1) continue;
        }
        const k = i * 4096 + j;
        let a = this.edgeCells.get(k);
        if (!a) this.edgeCells.set(k, a = []);
        a.push(e);
      }
    }
    return this;
  }

  /** Visit grind segments whose cells are near (x, z). Radius is about 1 m beyond the segment. */
  edgesNear(x, z) {
    return this.edgeCells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || NONE;
  }

  /**
   * Register soft steering guides: [{pts:[[x,y,z],...], r (reach in metres), k (0-1 strength), closed?}].
   * They are never drawn or touched; they only nudge the heading of riders already travelling along them.
   */
  setGuides(list) {
    this.guideCells = new Map(); this.hasGuides = list.length > 0;
    for (const G of list) for (let i = 0; i < G.pts.length - (G.closed ? 0 : 1); i++) {
      const a = G.pts[i], b = G.pts[(i + 1) % G.pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < 1e-4) continue;
      const e = { ax: a[0], ay: a[1], az: a[2], ex: (b[0] - a[0]) / l, ey: (b[1] - a[1]) / l, ez: (b[2] - a[2]) / l, len: l, r: G.r, k: G.k, h: G.h ?? Math.min(G.r, 5) };
      for (let x = Math.floor((Math.min(a[0], b[0]) - G.r) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + G.r) / CELL); x++) for (let z = Math.floor((Math.min(a[2], b[2]) - G.r) / CELL); z <= Math.floor((Math.max(a[2], b[2]) + G.r) / CELL); z++) { const k = x * 4096 + z; let c = this.guideCells.get(k); if (!c) this.guideCells.set(k, c = []); c.push(e); }
    }
    return this;
  }
  /** Nearest guide in reach; where two lie on top of each other, the stronger one. Fills out {ex,ey,ez (direction), dx,dy,dz (offset to the line), k} or returns null. */
  guideNear(x, y, z, out) {
    if (!this.hasGuides) return null;
    const c = this.guideCells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (!c) return null; let best = null, bd = Infinity;
    for (const e of c) { const t = clamp((x - e.ax) * e.ex + (y - e.ay) * e.ey + (z - e.az) * e.ez, 0, e.len), dx = e.ax + e.ex * t - x, dy = e.ay + e.ey * t - y, dz = e.az + e.ez * t - z, d = dx * dx + dy * dy + dz * dz; if ((d < bd - 0.01 || (d < bd + 0.01 && e.k > best.k)) && d < e.r * e.r && Math.abs(dy) < e.h) { bd = d; best = e; out.dx = dx; out.dy = dy; out.dz = dz; } }
    if (!best) return null; const a = out.dx * best.ex + out.dy * best.ey + out.dz * best.ez; out.dx -= a * best.ex; out.dy -= a * best.ey; out.dz -= a * best.ez; // past an open end it only lines you up, it never pulls you back
    out.ex = best.ex; out.ey = best.ey; out.ez = best.ez; out.k = best.k; return out;
  }

  /** First moving box containing the point grown by `r`; returns it or null. */
  boxHit(x, y, z, r) {
    for (const b of this.boxes) {
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx) > b.hx + b.hz + r || Math.abs(dz) > b.hx + b.hz + r || Math.abs(y - b.y) > b.hy + r) continue;
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;        // into box space (local +Z is its heading)
      if (Math.abs(lx) < b.hx + r && Math.abs(lz) < b.hz + r) return b;
    }
    return null;
  }

  waterAt(x, z) {
    if (this.stream) { const r = this.stream(x, z); if (r) return r.y; }      // a river lies above the sea under it
    for (const w of this.waters) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return w.y + (this.surge ? this.surge(x, z) : 0) + (this.swell && w.y < 0 ? this.swell(x, z) : 0);
    return -Infinity;
  }
}

const NONE = [];
const _h = {}, _x = {};
const _c = [0, 0, 0];

function triHitsCell(ax, az, bx, bz, cx, cz, x, z) {
  // Separating axis test between a triangle's XZ projection and a grid cell.
  const x1 = x + CELL, z1 = z + CELL;
  const e = [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]];
  for (const [px, pz, qx, qz] of e) {
    const nx = qz - pz, nz = px - qx;
    if (Math.abs(nx) + Math.abs(nz) < 1e-9) continue;
    const a = ax * nx + az * nz, b = bx * nx + bz * nz, c = cx * nx + cz * nz;
    const mn = Math.min(a, b, c) - 1e-3, mx = Math.max(a, b, c) + 1e-3;
    const p0 = x * nx + z * nz, p1 = x1 * nx + z * nz, p2 = x * nx + z1 * nz, p3 = x1 * nx + z1 * nz;
    if (Math.max(p0, p1, p2, p3) < mn || Math.min(p0, p1, p2, p3) > mx) return false;
  }
  return true;
}

/** Closest point to p on the triangle (0, e1, e2); result in _c (relative to v0). */
function closestOnTri(px, py, pz, ax, ay, az, bx, by, bz) {
  const d1 = ax * px + ay * py + az * pz, d2 = bx * px + by * py + bz * pz;
  if (d1 <= 0 && d2 <= 0) { _c[0] = _c[1] = _c[2] = 0; return; }
  const qx = px - ax, qy = py - ay, qz = pz - az, d3 = ax * qx + ay * qy + az * qz, d4 = bx * qx + by * qy + bz * qz;
  if (d3 >= 0 && d4 <= d3) { _c[0] = ax; _c[1] = ay; _c[2] = az; return; }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); _c[0] = ax * v; _c[1] = ay * v; _c[2] = az * v; return; }
  const rx = px - bx, ry = py - by, rz = pz - bz, d5 = ax * rx + ay * ry + az * rz, d6 = bx * rx + by * ry + bz * rz;
  if (d6 >= 0 && d5 <= d6) { _c[0] = bx; _c[1] = by; _c[2] = bz; return; }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); _c[0] = bx * w; _c[1] = by * w; _c[2] = bz * w; return; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); _c[0] = ax + (bx - ax) * w; _c[1] = ay + (by - ay) * w; _c[2] = az + (bz - az) * w; return;
  }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  _c[0] = ax * v + bx * w; _c[1] = ay * v + by * w; _c[2] = az * v + bz * w;
}
