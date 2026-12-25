// The skeleton: bone ids, proportions per character, and allocation-free quaternion and limb maths on flat arrays.

const NAMES = 'hips spine chest neck head lids eyes hair hood clavL armL foreL handL fingL tipL clavR armR foreR handR fingR tipR thighL shinL footL toeL thighR shinR footR toeR'.split(' ');
export const B = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export const BONES = NAMES.length;
/** Bone id on the other side of the body. */
export const SWAP = NAMES.map((n) => (n.endsWith('L') ? B[n.slice(0, -1) + 'R'] : n.endsWith('R') ? B[n.slice(0, -1) + 'L'] : B[n]));
export const ARM = [Math.cos(0.87), -Math.sin(0.87), 0];      // the bind pose holds the left arm out and down at 50 degrees
export const PALM = [-Math.sin(0.87), -Math.cos(0.87), 0];    // way the left palm faces in the bind pose

/**
 * Joint positions of the bind pose: facing +Z, left is +X, soles at y = 0.
 * b: { h size, head, leg, torso, sh shoulder width, hip, arm } all about 1.
 */
export function makeRig({ h = 1, head = 1, leg = 1, torso = 1, sh = 1, hip = 1, arm = 1 } = {}) {
  const j = {}, set = (n, x, y, z = 0) => { j[n] = [x, y, z]; }, hipY = 0.09 + 0.735 * leg, pel = hipY + 0.035, neck = pel + 0.5 * torso, hd = neck + 0.05;
  set('hips', 0, pel); set('spine', 0, pel + 0.13 * torso); set('chest', 0, pel + 0.27 * torso); set('neck', 0, neck, -0.01); set('head', 0, hd, 0); set('hair', 0, hd + 0.16 * head, -0.02); set('hood', 0, neck - 0.02, -0.09);
  set('eyes', 0, hd + 0.135 * head, 0.09 * head); set('lids', 0, hd + 0.137 * head, 0.098 * head);
  const U = 0.25 * arm, F = 0.225 * arm, sx = 0.172 * sh, sy = neck - 0.052, on = (n, s, z = 0) => set(n, sx + ARM[0] * s, sy + ARM[1] * s, z);
  set('clavL', 0.03, sy + 0.01); on('armL', 0); on('foreL', U); on('handL', U + F); on('fingL', U + F + 0.09); on('tipL', U + F + 0.13);
  const ax = 0.098 * hip; set('thighL', ax * 0.95, hipY); set('shinL', ax, 0.09 + 0.36 * leg); set('footL', ax, 0.09); set('toeL', ax, 0.03, 0.125);
  for (const n of NAMES) if (n.endsWith('L')) { const p = j[n]; j[n.slice(0, -1) + 'R'] = [-p[0], p[1], p[2]]; }
  const bind = new Float64Array(BONES * 3); NAMES.forEach((n, i) => { for (let a = 0; a < 3; a++) bind[i * 3 + a] = j[n][a] * h; });
  return { j, bind, h, headS: head, leg, upper: U * h, fore: F * h, thigh: Math.hypot(ax * 0.05, 0.375 * leg) * h, shin: 0.36 * leg * h, ankle: 0.09 * h, palm: 0.075 * h, legLen: hipY * h, neckY: neck * h, hipY: hipY * h, dir: { arm: ARM, thigh: norm3([ax * 0.05, -0.375 * leg, 0]), shin: [0, -1, 0] } };
}
function norm3(a) { const l = Math.hypot(...a); return a.map((v) => v / l); }

// ---- quaternions [x,y,z,w] and vectors stored at an offset inside flat arrays
export const qMul = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };
export const qRot = (o, i, q, j, x, y, z) => { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx; };
/** Turn by yaw about Y, then pitch about X, then roll about Z (each about the axis carried by the ones before). */
export const qYPR = (o, i, yaw, pitch, roll) => {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2), cz = Math.cos(roll / 2), sz = Math.sin(roll / 2);
  o[i] = cy * sx * cz + sy * cx * sz; o[i + 1] = sy * cx * cz - cy * sx * sz; o[i + 2] = cy * cx * sz - sy * sx * cz; o[i + 3] = cy * cx * cz + sy * sx * sz;
};
export const qAxis = (o, i, x, y, z, ang) => { const s = Math.sin(ang / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = Math.cos(ang / 2); };
export const qSlerp = (o, i, a, j, b, k, t) => { let c = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3]; const s = c < 0 ? -1 : 1; c = Math.abs(c); let u = 1 - t, v = t; if (c < 0.9995) { const h = Math.acos(c), d = Math.sin(h); u = Math.sin(u * h) / d; v = Math.sin(v * h) / d; } v *= s; let l = 0; for (let q = 0; q < 4; q++) { const w = a[j + q] * u + b[k + q] * v; _t[q] = w; l += w * w; } l = Math.sqrt(l) || 1; for (let q = 0; q < 4; q++) o[i + q] = _t[q] / l; };
const _t = [0, 0, 0, 0];
/** Rotation whose columns are the orthonormal axes X, Y, Z. */
const qCols = (o, i, a, b, c, d, e, f, g, h, k) => {
  const tr = a + e + k; let s;                                    // rows: [a d g] [b e h] [c f k]
  if (tr > 0) { s = 0.5 / Math.sqrt(tr + 1); o[i + 3] = 0.25 / s; o[i] = (f - h) * s; o[i + 1] = (g - c) * s; o[i + 2] = (b - d) * s; }
  else if (a > e && a > k) { s = 2 * Math.sqrt(1 + a - e - k); o[i + 3] = (f - h) / s; o[i] = 0.25 * s; o[i + 1] = (d + b) / s; o[i + 2] = (g + c) / s; }
  else if (e > k) { s = 2 * Math.sqrt(1 + e - a - k); o[i + 3] = (g - c) / s; o[i] = (d + b) / s; o[i + 1] = 0.25 * s; o[i + 2] = (h + f) / s; }
  else { s = 2 * Math.sqrt(1 + k - a - e); o[i + 3] = (b - d) / s; o[i] = (g + c) / s; o[i + 1] = (h + f) / s; o[i + 2] = 0.25 * s; }
};
/** Rotation carrying the frame (d0, p0) onto (d, p): d exactly, p as near as it can. All in numbers to stay allocation free. */
const _f = new Float64Array(8);
export const qAim = (o, i, d0, p0, dx, dy, dz, px, py, pz) => {
  frame(_f, 0, d0[0], d0[1], d0[2], p0[0], p0[1], p0[2]); frame(_f, 4, dx, dy, dz, px, py, pz);
  const x = -_f[0], y = -_f[1], z = -_f[2], w = _f[3]; _g[0] = x; _g[1] = y; _g[2] = z; _g[3] = w; qMul(o, i, _f, 4, _g, 0);
};
const _g = new Float64Array(4);
const frame = (o, i, dx, dy, dz, px, py, pz) => {
  let l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let k = dx * px + dy * py + dz * pz; px -= dx * k; py -= dy * k; pz -= dz * k; l = Math.hypot(px, py, pz);
  if (l < 1e-6) { if (Math.abs(dx) < 0.8) { px = 1 - dx * dx; py = -dx * dy; pz = -dx * dz; } else { px = -dy * dx; py = 1 - dy * dy; pz = -dy * dz; } l = Math.hypot(px, py, pz); } px /= l; py /= l; pz /= l;
  qCols(o, i, dx, dy, dz, px, py, pz, dy * pz - dz * py, dz * px - dx * pz, dx * py - dy * px);
};

/**
 * Two-bone limb: places the middle joint. Root and target in P at offsets r, t; lengths a, b; (px,py,pz) is the way the joint should point.
 * Writes the joint at offset m and, when the target is out of reach, pulls it in. Returns how far out of reach it was.
 */
export const limb = (P, r, m, t, a, b, px, py, pz) => {
  let dx = P[t] - P[r], dy = P[t + 1] - P[r + 1], dz = P[t + 2] - P[r + 2], d = Math.hypot(dx, dy, dz) || 1e-6; const full = (a + b) * 0.9995, over = d - full; dx /= d; dy /= d; dz /= d;
  if (over > 0) { d = full; P[t] = P[r] + dx * d; P[t + 1] = P[r + 1] + dy * d; P[t + 2] = P[r + 2] + dz * d; }
  const x = Math.max(-a, Math.min(a, (a * a - b * b + d * d) / (2 * d))), h = Math.sqrt(Math.max(0, a * a - x * x)), k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; let l = Math.hypot(px, py, pz); if (l < 1e-5) { px = -dz; py = 0; pz = dx; l = Math.hypot(px, pz) || 1; }
  P[m] = P[r] + dx * x + px / l * h; P[m + 1] = P[r + 1] + dy * x + py / l * h; P[m + 2] = P[r + 2] + dz * x + pz / l * h; return over;
};
