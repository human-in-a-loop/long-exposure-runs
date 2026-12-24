// Small allocation-free vector helpers. Vectors are plain [x, y, z] arrays.
// World axes: +X east, +Y up, +Z south. Units are metres and seconds.

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
export const set = (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; return o; };
export const copy = (o, a) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; };
export const add = (o, a, b) => { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; };
export const sub = (o, a, b) => { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; };
export const scale = (o, a, s) => { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; };
/** o = a + b * s */
export const addS = (o, a, b, s) => { o[0] = a[0] + b[0] * s; o[1] = a[1] + b[1] * s; o[2] = a[2] + b[2] * s; return o; };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const cross = (o, a, b) => {
  const x = a[1] * b[2] - a[2] * b[1];
  const y = a[2] * b[0] - a[0] * b[2];
  const z = a[0] * b[1] - a[1] * b[0];
  o[0] = x; o[1] = y; o[2] = z; return o;
};
export const norm = (o, a = o) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  if (l > 1e-9) { o[0] = a[0] / l; o[1] = a[1] / l; o[2] = a[2] / l; } else { o[0] = 0; o[1] = 0; o[2] = 0; }
  return o;
};
export const mix3 = (o, a, b, t) => {
  o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o;
};
/** Remove from `a` its component along unit vector `n`. */
export const reject = (o, a, n) => { const d = dot(a, n); return addS(o, a, n, -d); };
/** Rotate `a` about unit `axis` by `ang` radians (right-handed). */
export const rotAxis = (o, a, axis, ang) => {
  const c = Math.cos(ang), s = Math.sin(ang), k = dot(a, axis) * (1 - c);
  const x = a[0] * c + (axis[1] * a[2] - axis[2] * a[1]) * s + axis[0] * k;
  const y = a[1] * c + (axis[2] * a[0] - axis[0] * a[2]) * s + axis[1] * k;
  const z = a[2] * c + (axis[0] * a[1] - axis[1] * a[0]) * s + axis[2] * k;
  o[0] = x; o[1] = y; o[2] = z; return o;
};
/** Rotate frame vectors `up` and `fwd` by the shortest arc that carries `up` onto `nup`. */
export const alignUp = (up, fwd, nup) => {
  const c = clamp(dot(up, nup), -1, 1);
  if (c < 0.9999999) {
    cross(_ax, up, nup);
    const l = len(_ax);
    if (l > 1e-7) { scale(_ax, _ax, 1 / l); rotAxis(fwd, fwd, _ax, Math.atan2(l, c)); }
    else if (c < 0) { /* opposite: keep fwd */ }
  }
  copy(up, nup);
  reject(fwd, fwd, up);
  if (len(fwd) < 1e-6) { set(fwd, up[2], up[0], up[1]); reject(fwd, fwd, up); }
  norm(fwd);
};
const _ax = [0, 0, 0];

/** Signed angle from `a` to `b` about unit `axis`. */
export const signedAngle = (a, b, axis) => {
  cross(_sa, a, b);
  return Math.atan2(dot(_sa, axis), dot(a, b));
};
const _sa = [0, 0, 0];

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp01((x - a) / (b - a));
export const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const smoothstep = (a, b, x) => smooth((x - a) / (b - a));
/** Exponential approach: frame-rate independent smoothing factor. */
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const approach = (x, target, step) => (x < target ? Math.min(target, x + step) : Math.max(target, x - step));
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

/** Deterministic random generator. */
export const rng = (seed = 1) => {
  let s = seed >>> 0 || 1;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  return f;
};
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise in [0,1]. */
export const noise2 = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
};
export const fbm2 = (x, y, oct = 4) => { let a = 0.5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; } return s / n; };

/**
 * Quaternion [x,y,z,w] of the frame whose local axes are X = up×fwd (rider's left when facing +Z), Y = up, Z = fwd.
 */
export const quatFromFrame = (o, up, fwd) => {
  cross(_l, up, fwd);
  const m00 = _l[0], m01 = up[0], m02 = fwd[0], m10 = _l[1], m11 = up[1], m12 = fwd[1], m20 = _l[2], m21 = up[2], m22 = fwd[2];
  const tr = m00 + m11 + m22;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); o[3] = 0.25 / s; o[0] = (m21 - m12) * s; o[1] = (m02 - m20) * s; o[2] = (m10 - m01) * s; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); o[3] = (m21 - m12) / s; o[0] = 0.25 * s; o[1] = (m01 + m10) / s; o[2] = (m02 + m20) / s; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); o[3] = (m02 - m20) / s; o[0] = (m01 + m10) / s; o[1] = 0.25 * s; o[2] = (m12 + m21) / s; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); o[3] = (m10 - m01) / s; o[0] = (m02 + m20) / s; o[1] = (m12 + m21) / s; o[2] = 0.25 * s; }
  return o;
};
const _l = [0, 0, 0];
export const quatSlerp = (o, a, b, t) => {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let c = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (c < 0) { c = -c; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let s0 = 1 - t, s1 = t;
  if (c < 0.9995) { const th = Math.acos(c), s = Math.sin(th); s0 = Math.sin((1 - t) * th) / s; s1 = Math.sin(t * th) / s; }
  o[0] = a[0] * s0 + bx * s1; o[1] = a[1] * s0 + by * s1; o[2] = a[2] * s0 + bz * s1; o[3] = a[3] * s0 + bw * s1;
  const l = Math.hypot(o[0], o[1], o[2], o[3]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; o[3] /= l; return o;
};
/** Heading helpers: yaw 0 faces +Z, positive yaw turns left (counter-clockwise seen from above). */
export const yawToDir = (o, yaw) => set(o, Math.sin(yaw), 0, Math.cos(yaw));
export const dirToYaw = (d) => Math.atan2(d[0], d[2]);
