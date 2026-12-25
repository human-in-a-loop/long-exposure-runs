// Small modelling kit for things that move: soup of triangles in, indexed geometry with creased normals out.
import { InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, DynamicDrawUsage, Mesh } from '../../vendor/three.min.js';
import { litMaterial } from '../render/litMaterial.js';
import { TAU } from '../core/math.js';

/** What a surface does with light. Stored per vertex and read by the shader below. */
export const LAMP = { NONE: 0, HEAD: 1, TAIL: 2, LEFT: 3, RIGHT: 4, WINDOW: 5, ALWAYS: 6, BEACON: 7, BULB: 8 };
export const GLASS = { c: 0x24434d, gloss: 0.96 }, CHROME = { c: 0xd8dde2, gloss: 0.9 }, RUBBER = { c: 0x2b2830, gloss: 0 }, DARK = { c: 0x1d1a22, gloss: 0 };

export class Shape {
  /** Style: c hex, ao 0-1, part (which moving bit), slot (0 fixed colour, 1-3 instance colours), lamp, gloss 0-1. */
  constructor(style = {}) { this.t = []; this.S = { c: 0xffffff, ao: 1, part: 0, slot: 0, lamp: 0, gloss: 0.45, ...style }; this.M = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; }
  with(style, fn) { const S = this.S; this.S = { ...S, ...style }; fn(this); this.S = S; return this; }
  /** Move, turn (radians: yaw, then pitch, then roll) and scale everything drawn inside fn. */
  at(x, y, z, o, fn) {
    if (typeof o === 'function') { fn = o; o = {}; }
    const M = this.M, { yaw = 0, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1 } = o, a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), e = Math.cos(roll), f = Math.sin(roll);
    const L = [[a * e + b * d * f, -a * f + b * d * e, b * c], [c * f, c * e, -d], [-b * e + a * d * f, b * f + a * d * e, a * c]], N = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) N.push((M[i * 3] * L[0][j] + M[i * 3 + 1] * L[1][j] + M[i * 3 + 2] * L[2][j]) * [sx, sy, sz][j]);
    this.M = [...N, ...this._p([x, y, z])]; fn(this); this.M = M; return this;
  }
  _p(p) { const M = this.M; return [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[9], M[3] * p[0] + M[4] * p[1] + M[5] * p[2] + M[10], M[6] * p[0] + M[7] * p[1] + M[8] * p[2] + M[11]]; }
  /** Counter-clockwise seen from outside. */
  tri(a, b, c) { const M = this.M, det = M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]); this.t.push({ p: det < 0 ? [this._p(a), this._p(c), this._p(b)] : [this._p(a), this._p(b), this._p(c)], S: this.S }); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  poly(pts) { for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1]); }
  /** Both sides, for thin things. */
  leaf(pts) { this.poly(pts); this.poly([...pts].reverse()); }
  /** Skin over rings of equal length, each counter-clockwise in x, y, going towards +z. */
  loft(rings, { caps = true } = {}) {
    const n = rings[0].length;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]); }
    if (caps) { this.poly(rings.at(-1)); this.poly([...rings[0]].reverse()); }
  }
  /** Body from stations [z, half width, y0, y1, half width at the top?]; r rounds the edges, k steps per corner. */
  body(st, { r = 0.12, rb = r, k = 2, caps = true } = {}) { this.loft(st.map(([z, w, y0, y1, wt = w]) => ring(z, w, wt, y0, y1, Math.min(r, (y1 - y0) / 2, w * 0.9), Math.min(rb, (y1 - y0) / 2, w * 0.9), k)), { caps }); }
  box(x0, y0, z0, x1, y1, z1, caps = true) { const p = (x, y) => (z) => [x, y, z], R = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)]; this.loft([R.map((f) => f(z0)), R.map((f) => f(z1))], { caps }); }
  /** Cylinder or cone between two heights. */
  cyl(y0, y1, r0, r1 = r0, n = 8, { caps = true } = {}) { const R = (r, y) => Array.from({ length: n }, (_, i) => { const a = -TAU * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; }); const A = R(r0, y0), B = R(r1, y1); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (r1 < 1e-4) this.tri(A[i], A[j], B[i]); else if (r0 < 1e-4) this.tri(A[i], B[j], B[i]); else this.quad(A[i], A[j], B[j], B[i]); } if (caps) { if (r1 > 1e-4) this.poly(B); if (r0 > 1e-4) this.poly(A.reverse()); } }
  ball(rx, ry = rx, rz = rx, n = 8, m = 5) { const P = (i, j) => { const a = -TAU * i / n, t = Math.PI * j / m; return [rx * Math.sin(t) * Math.cos(a), -ry * Math.cos(t), rz * Math.sin(t) * Math.sin(a)]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (j === 0) this.tri(a, c, d); else if (j === m - 1) this.tri(a, b, d); else this.quad(a, b, c, d); } }
  /** Skin over level rings of equal length, listed from the bottom up, each running the way cyl() does (clockwise seen from above). */
  stack(R, { low = false, top = false } = {}) { const n = R[0].length; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; this.quad(R[j][i], R[j][k], R[j + 1][k], R[j + 1][i]); } if (top) this.poly(R.at(-1)); if (low) this.poly([...R[0]].reverse()); }
  /** Upright plate: outline [z, y] counter-clockwise seen from the left, t thick, standing at x. */
  plate(pts, t, x = 0) { const a = pts.map(([z, y]) => [x + t / 2, y, z]), b = pts.map(([z, y]) => [x - t / 2, y, z]); this.poly(a); this.poly([...b].reverse()); pts.forEach((_, i) => { const j = (i + 1) % pts.length; this.quad(b[i], b[j], a[j], a[i]); }); }
  /** Straight rod of square section, open at both ends. */
  rod(a, b, r) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); this.at(...a, { yaw: Math.atan2(d[0], d[2]), pitch: -Math.asin(d[1] / l) }, () => this.box(-r, -r, 0, r, r, l, false)); }
  get count() { return this.t.length; }

  /** Indexed geometry. Faces meeting at less than `crease` degrees are shaded smooth. */
  geometry(crease = 42) {
    const T = this.t, cos = Math.cos(crease * Math.PI / 180), spots = new Map(), faces = [], Q = (v) => Math.round(v * 400) + 24000;
    for (const t of T) {
      const [a, b, c] = t.p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = t.l = Math.hypot(nx, ny, nz); if (l <= 1e-10) continue; t.n = [nx / l, ny / l, nz / l];
      t.k = t.p.map((p) => { const k = ((Q(p[0]) * 48000 + Q(p[1])) * 48000 + Q(p[2])) * 64 + t.S.part; let i = spots.get(k); if (i === undefined) { i = faces.length; spots.set(k, i); faces.push([]); } faces[i].push(t); return i; });
    }
    const pos = [], nrm = [], dye = [], part = [], idx = [], made = faces.map(() => []);
    for (const t of T) { if (t.l <= 1e-10) continue; const n = t.n, S = t.S; for (let i = 0; i < 3; i++) {
      let x = 0, y = 0, z = 0; for (const o of faces[t.k[i]]) if (o.n[0] * n[0] + o.n[1] * n[1] + o.n[2] * n[2] > cos) { x += o.n[0] * o.l; y += o.n[1] * o.l; z += o.n[2] * o.l; }
      const l = Math.hypot(x, y, z) || 1, a = Math.round(x / l * 127), b = Math.round(y / l * 127), c = Math.round(z / l * 127); let v = made[t.k[i]].find((q) => q.S === S && q.a === a && q.b === b && q.c === c);
      if (!v) { v = { S, a, b, c, j: pos.length / 3 }; made[t.k[i]].push(v); pos.push(t.p[i][0], t.p[i][1], t.p[i][2]); nrm.push(a, b, c, 0); dye.push(S.c >> 16 & 255, S.c >> 8 & 255, S.c & 255, S.ao * 255); part.push(S.part, S.slot, S.lamp, S.gloss * 255); } idx.push(v.j);
    } }
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Int8Array(nrm), 4, true)); g.setAttribute('dye', new BufferAttribute(new Uint8Array(dye), 4, true)); g.setAttribute('part', new BufferAttribute(new Uint8Array(part), 4)); g.setIndex(new BufferAttribute(new Uint16Array(idx), 1)); g.instanceCount = 1; return g;
  }
}
function ring(z, w, wt, y0, y1, rt, rb, k) {
  const out = [], arc = (cx, cy, r, a0) => { for (let i = 0; i <= k; i++) { const a = a0 + (Math.PI / 2) * i / k; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); } };
  arc(wt - rt, y1 - rt, rt, 0); arc(-(wt - rt), y1 - rt, rt, Math.PI / 2); arc(-(w - rb), y0 + rb, rb, Math.PI); arc(w - rb, y0 + rb, rb, -Math.PI / 2); return out;
}

const HEAD = /* glsl */`uniform float uNight; in vec4 dye; in vec4 part; out vec4 vDye; out vec3 vEmit; out float vGloss;
vec2 turn2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c + p.y * s, p.y * c - p.x * s); }   // yaw: x and z of a heading a
`;
/** litMaterial that reads the Shape attributes. `head`, `body` are GLSL for the vertex shader; it may edit transformed, objectNormal, vDye, vEmit. */
export function shapeMaterial({ name, head = '', body = '', fragHead = '', fragBody = '', uniforms = {}, double = false, wrap = 0.12, rim = 0.4 }) {
  return litMaterial({ name, double, wrap, rim, gloss: 1, uniforms, vertexHead: HEAD + head, vertexBody: `vDye = vec4(pow(dye.rgb, vec3(2.2)), dye.a); vEmit = vec3(0.); vGloss = part.w / 255.;\n${body}`,
    fragmentHead: `in vec4 vDye; in vec3 vEmit; in float vGloss; ${fragHead}`, fragmentBody: `alb = vDye.rgb; ao = vDye.a; gloss = vGloss; refl = vGloss > .93 ? .42 : vGloss > .8 ? .85 : vGloss * .2; emit = vEmit;\n${fragBody}` });
}

/** Instanced mesh with hand-written per-instance attributes. spec: { name: [size, 'f32' | 'u8'] }. Fill .data[name] and call flush(n). */
export class Batch {
  constructor(geometry, material, max, spec) {
    this.g = geometry; this.max = max; this.data = {}; this.attrs = [];
    for (const k in spec) { const [n, type] = spec[k], a = new InstancedBufferAttribute(type === 'u8' ? new Uint8Array(max * n) : new Float32Array(max * n), n, type === 'u8'); a.setUsage(DynamicDrawUsage); geometry.setAttribute(k, a); this.data[k] = a.array; this.attrs.push(a); }
    this.mesh = new Mesh(geometry, material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.n = 0;
  }
  flush(n) { this.n = n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }
  get tris() { return this.g.index.count / 3; }
}
