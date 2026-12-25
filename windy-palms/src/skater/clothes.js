// Wardrobe: tops, bottoms, hair, hats and one hot dog costume, all built on a Figure.
import { S, lerp, ease, step, mixHex, FAB, B, SWAP } from './body.js';
import { ARM, PALM } from './rig.js';

const { sin, cos, PI, max, min, abs } = Math;
const dark = (c, t = 0.25) => mixHex(c, 0x241a30, t), lite = (c, t = 0.2) => mixHex(c, 0xfff4e0, t);
const FRONT = PI / 2, off = (th, a) => abs(((th - a + PI * 3) % (PI * 2)) - PI);          // angle between two directions

// ------------------------------------------------------------------ tops
/**
 * Torso and sleeves in one go. o: { c, m, hem, neck, len (sleeve end in metres), cuff, rib, loose, puff, stripe, side, zip }
 * Returns the torso part so that details can sit on it.
 */
export function top(F, o) {
  const { m, j } = F, b = F.bulk, w = F.wide, bel = F.belly, y0 = o.hem ?? j.hips[1] - 0.066, yN = j.neck[1], yS = j.armL[1], c = S(o.c, o.m ?? FAB.CLOTH, o.f ?? 0.6), rib = o.rib != null ? S(o.rib, FAB.RIB, 0.2) : null, lo = o.loose ?? 1, yc = j.chest[1];
  const keys = rib ? [{ p: [0, y0, 0], rx: 0.18, rz: 0.143, c: rib, n: 1 }, { p: [0, y0 + 0.043, 0], rx: 0.178, rz: 0.143, c, hard: true, n: 1 }, { p: [0, y0 + 0.06, 0], rx: 0.184, rz: 0.152 }] : [{ p: [0, y0, 0], rx: 0.18, rz: 0.142, c }, { p: [0, y0 + 0.05, 0], rx: 0.174, rz: 0.138 }];
  keys.push({ p: [0, lerp(y0, yc, 0.55), 0], rx: 0.164, rz: 0.13 }, { p: [0, yc, -0.004], rx: 0.17, rz: 0.13 }, { p: [0, yc + 0.11, -0.008], rx: 0.172, rz: 0.122, zb: 0.118 }, { p: [0, yS + 0.012, -0.012], rx: 0.142, rz: 0.098 }, { p: [0, yN - 0.012, -0.012], rx: 0.092, rz: 0.078 }, { p: [0, yN + 0.012, -0.008], rx: o.neck ?? 0.07, rz: o.neck ?? 0.07, n: 1 });
  for (const q of keys) { const t = step(yN, yS - 0.05, q.p[1]), bb = 1 + bel * 0.9 * Math.exp(-(((q.p[1] - j.spine[1] + 0.03) / 0.14) ** 2)); q.e = 2.5; q.rx *= lerp(1, lerp(b, w, step(j.spine[1], yc + 0.1, q.p[1])), t) * lerp(1, lo, t) * (1 + (bb - 1) * 0.4); q.zb = (q.zb ?? q.rz) * lerp(1, b, t) * lerp(1, lo, t); q.rz *= lerp(1, b, t) * lerp(1, lo, t) * bb; }
  const fold = o.puff ? 0 : 0.0045, torso = m.loft({ keys, seg: o.seg ?? 20, sub: o.puff ? 4 : 2, skin: (p) => { const t = F.trunk(p[1]), s = step(0.085, 0.17, abs(p[0])) * step(yS - 0.11, yS, p[1]) * 0.6; return s > 0.01 ? [...t.map(([q, a]) => [q, a * (1 - s)]), [p[0] > 0 ? B.clavL : B.clavR, s]] : t; }, shape: (p, th, k) => {
    const t = step(yN - 0.03, yc + 0.05, p[1]) * step(y0 + 0.02, y0 + 0.12, p[1]), q = fold * t * (sin(p[1] * 78 + sin(th * 2) * 2.1) + 0.6 * sin(p[1] * 41 + th * 3)); p[0] += cos(th) * q; p[2] += sin(th) * q; if (o.puff && k >= 1) { const f = abs(sin((p[1] - y0) * PI / 0.098)) ** 0.7 * 0.024 * step(yN + 0.02, yN - 0.09, p[1]); p[0] *= 1 + f * 4; p[2] *= 1 + f * 5; } if (o.shape) o.shape(p, th);
  }, paint: (k, th) => (o.paint ? o.paint(k, th, c) : undefined) });
  const L = F.armLen, W = F.wrist, end = o.len ?? W + 0.004, long = end > L + 0.1, sb = 0.55 + b * 0.45, K = [[-0.075, 0.05, 0.056], [-0.02, 0.066, 0.07], [0.05, 0.071, 0.075], [0.13, 0.067, 0.069]], root = [[-0.1, -0.03], [-0.034, -0.008]];
  if (long) { K.push([L - 0.03, 0.061, 0.061], [L + 0.03, 0.06, 0.06], [L + 0.1, 0.06, 0.058], [end - 0.075, 0.058, 0.057], [end - 0.046, 0.052, 0.052]); } else K.push([end - 0.02, 0.07, 0.071], [end, 0.071, 0.072]);
  const sk = K.map(([s, a, z], i) => ({ p: root[i] ? [j.armL[0] + root[i][0], j.armL[1] + root[i][1], 0] : F.arm(s, 0.002), rx: a * sb * (o.slim ?? 1), rz: z * sb * (o.slim ?? 1), c: S(o.sleeve ?? o.c, c.m, c.f), n: i === 0 ? 1 : 2 }));
  if (long) sk.push(...(rib ? [{ p: F.arm(end - 0.042), rx: 0.04, rz: 0.041, c: rib, hard: true, n: 1 }, { p: F.arm(end), rx: 0.0375, rz: 0.038, n: 1 }, { p: F.arm(end - 0.004), rx: 0.03, rz: 0.03 }] : [{ p: F.arm(end), rx: 0.047, rz: 0.047, n: 1 }, { p: F.arm(end - 0.008), rx: 0.032, rz: 0.032 }]));
  else sk.push({ p: F.arm(end - 0.001), rx: 0.071 * sb, rz: 0.072 * sb, c: S(o.trim ?? dark(o.c, 0.12), c.m, 0.2), hard: true, n: 1 }, { p: F.arm(end + 0.012), rx: 0.072 * sb, rz: 0.073 * sb, n: 1 }, { p: F.arm(end + 0.004), rx: 0.05, rz: 0.05, c: S(dark(o.c, 0.5), c.m, 0) });
  const a0 = F.arm(0), along = (p) => (p[0] - a0[0]) * ARM[0] + (p[1] - a0[1]) * ARM[1], sleeve = m.loft({ keys: sk, seg: 12, skin: (p, k) => F.armW(k < 2 ? K[0][0] + (K[2][0] - K[0][0]) * k / 2 : along(p)), shape: (p, th) => {
    const s = along(p), t = long ? Math.exp(-(((s - L) / 0.09) ** 2)) + 0.7 * step(end - 0.16, end - 0.07, s) * step(end - 0.04, end - 0.055, s) : 0, q = (o.puff ? abs(sin(s * PI / 0.092)) ** 0.7 * 0.016 * step(-0.02, 0.05, s) * step(end - 0.03, end - 0.07, s) - 0.004 : 0.0055 * t * sin(s * 118 + sin(th) * 1.4)), n = cos(th) * q; p[0] += PALM[0] * n; p[1] += PALM[1] * n; p[2] += sin(th) * q;
  }, paint: (k, th) => (o.stripe && k > 1.4 && k < sk.length - 3 && off(th, PI) < 0.36 ? S(o.stripe, c.m, 0.2) : undefined) });
  if (o.puff) { const seam = (h, w) => mixHex(o.seam, h, step(0, 0.55, abs(sin(w)))); torso.shade = (x, y, z, h) => (y > y0 + 0.06 && y < yN ? seam(h, (y - y0) * PI / 0.098) : h); sleeve.shade = (x, y, z, h) => { const s = along([abs(x), y]); return s > 0.02 && s < end - 0.06 ? seam(h, s * PI / 0.092) : h; }; }
  m.fuse(sleeve, torso, 0.055); const other = m.mirror(sleeve, SWAP); m.fuse(torso, other, 0.055);
  return torso;
}
/** Point on a torso loft: angle th, height y, pushed out. */
const on = (F, part, th, y, push = 0) => { const R = part.rings; let i = 0; while (i < R.length - 2 && R[i + 1].p[1] < y) i++; const a = R[i], b = R[i + 1], t = max(0, min(1, (y - a.p[1]) / (b.p[1] - a.p[1] || 1))), rx = lerp(a.rx, b.rx, t) + push, s = sin(th), z = (s > 0 ? lerp(a.rz, b.rz, t) : lerp(a.zb, b.zb, t)) + push, q = 2 / a.e, c = cos(th); return [Math.sign(c) * abs(c) ** q * rx, y, lerp(a.p[2], b.p[2], t) + Math.sign(s) * abs(s) ** q * z]; };
/** Flat patch lying on the torso between two angles and two heights. */
const patch = (F, part, th0, th1, ya, yb, st, { push = 0.006, rows = 4, cols = 7, edge = 0.004, bow = 0 } = {}) => F.m.grid({ rows: rows + 2, seg: cols + 2, open: true, ao: false, at: (i, k, o) => { const u = max(0, min(1, (k - 1) / (cols - 1))), v = max(0, min(1, (i - 1) / (rows - 1))), rim = i === 0 || k === 0 || i === rows + 1 || k === cols + 1, th = lerp(th1, th0, u) + (v - 0.5) * bow * (u - 0.5), p = on(F, part, th, lerp(ya, yb, v), rim ? -edge : push); o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; }, skin: (p) => F.trunk(p[1]), paint: () => st, uv: (i, k) => [k * 0.02, i * 0.03] });
const buttons = (F, part, ys, c, r = 0.0075, th = FRONT, m = FAB.RUBBER) => ys.forEach((y) => F.m.ball({ p: on(F, part, th, y, 0.007), r: [r, 0.004, r], along: [0, 0, 1], fwd: [0, 1, 0], seg: 7, rows: 3, c: S(c, m, 0), skin: (p) => F.trunk(p[1]), ao: false }));
/** Ring of cloth round the neck: collars and turtlenecks. */
const collar = (F, y0, y1, r0, r1, st, z = -0.01, inner) => F.m.loft({ seg: 16, sub: 1, keys: [{ p: [0, y0, z], rx: r0, rz: r0, c: st }, { p: [0, lerp(y0, y1, 0.5), z], rx: (r0 + r1) / 2 + 0.006, rz: (r0 + r1) / 2 + 0.006 }, { p: [0, y1, z + 0.004], rx: r1, rz: r1 }, { p: [0, y1 + 0.004, z + 0.004], rx: r1 - 0.01, rz: r1 - 0.01, c: inner || S(dark(st.c, 0.35), st.m, 0) }, { p: [0, y0 + 0.01, z], rx: r0 - 0.022, rz: r0 - 0.022 }], skin: (p) => F.trunk(p[1]) });

export function hoodie(F, o) {
  const t = top(F, { ...o, rib: o.rib ?? dark(o.c, 0.14) }), { m, j } = F, y = j.neck[1], c = S(o.c, FAB.CLOTH, 0.6), inn = S(o.lining ?? dark(o.c, 0.32), FAB.CLOTH, 0.3), W = (p) => { const k = step(-0.05, -0.11, p[2]); return [...F.trunk(min(p[1], y - 0.01)).map(([b, a]) => [b, a * (1 - k)]), [B.hood, k]]; };
  // the hood lies open on the shoulders: a fat ring that swells and sags at the back
  m.loft({ seg: 18, sub: 1, keys: [{ p: [0, y - 0.045, -0.012], rx: 0.095, rz: 0.088, zb: 0.1, c }, { p: [0, y - 0.02, -0.016], rx: 0.117, rz: 0.1, zb: 0.14 }, { p: [0, y + 0.012, -0.02], rx: 0.113, rz: 0.096, zb: 0.145 }, { p: [0, y + 0.034, -0.02], rx: 0.094, rz: 0.08, zb: 0.118 }, { p: [0, y + 0.026, -0.016], rx: 0.074, rz: 0.062, zb: 0.084, c: inn }, { p: [0, y - 0.02, -0.014], rx: 0.055, rz: 0.05, zb: 0.055 }], shape: (p, th, k) => { const back = max(0, -sin(th)), fr = max(0, sin(th)); p[1] += fr ** 3 * -0.036 - back ** 2 * 0.028 + (k > 2 ? back * 0.012 : -back * 0.022); }, skin: W });
  for (const s of [-1, 1]) { const a = FRONT + s * 0.32; m.tube({ pts: [[a, y - 0.05, 0.012], [a + s * 0.02, y - 0.1, 0.007], [a + s * 0.04, y - 0.165 + s * 0.012, 0.006]].map(([th, h, q]) => on(F, t, th, h, q)), r: 0.0052, seg: 5, c: S(o.cord ?? 0xf6f1e6, FAB.CLOTH, 0), skin: (p) => F.trunk(p[1]), ao: false }); }
  const hy = j.hips[1]; patch(F, t, FRONT - 0.82, FRONT + 0.82, hy - 0.01, hy + 0.125, S(dark(o.c, 0.1), FAB.CLOTH, 0.4), { push: 0.009, cols: 7, rows: 4, bow: -0.55 }); return t;
}
export function tee(F, o) { const t = top(F, { len: 0.2, slim: 0.92, ...o }), y = F.j.neck[1]; F.m.loft({ seg: 14, sub: 1, keys: [{ p: [0, y - 0.006, -0.01], rx: 0.08, rz: 0.075, c: S(o.trim ?? dark(o.c, 0.15), FAB.RIB, 0.1) }, { p: [0, y + 0.012, -0.007], rx: 0.069, rz: 0.069 }, { p: [0, y + 0.004, -0.007], rx: 0.055, rz: 0.055 }], shape: (p, th) => { p[1] -= max(0, sin(th)) * 0.014; }, skin: (p) => F.trunk(p[1]) }); F.bareArm(0.1); return t; }
/** Camp-collar bowling shirt with a contrast panel down each side of the buttons. */
export function bowling(F, o) {
  const panel = S(o.panel, FAB.CLOTH, 0.5), t = top(F, { len: 0.215, slim: 1.06, trim: o.panel, loose: 1.05, ...o, paint: (k, th) => { const a = off(th, FRONT); return k < 5 && a > 0.42 && a < 0.98 ? panel : undefined; } }), y = F.j.neck[1];
  patch(F, t, FRONT - 0.1, FRONT + 0.1, F.j.hips[1] - 0.075, y - 0.085, S(lite(o.c, 0.1), FAB.CLOTH, 0.2), { push: 0.003, cols: 3, rows: 8 }); buttons(F, t, [0, 1, 2, 3].map((i) => F.j.hips[1] - 0.02 + i * 0.088), o.button ?? 0xf2ac2e, 0.008);
  const cs = S(o.collar ?? o.c, FAB.CLOTH, 0.2); collar(F, y - 0.03, y + 0.016, 0.085, 0.073, cs);
  for (const s of [-1, 1]) F.m.grid({ rows: 4, seg: 5, open: true, ao: false, at: (i, k, q) => { const u = k / 4, v = i / 3, uu = s > 0 ? u : 1 - u, a = FRONT + s * lerp(0.95, 0.12, uu), p = on(F, t, a, lerp(y - 0.012, y - 0.05 - 0.05 * uu, 1 - v), lerp(0.016, 0.006, v) + (i === 0 || i === 3 ? 0 : 0.004)); q[0] = p[0]; q[1] = p[1]; q[2] = p[2] + 0.004; }, skin: (p) => F.trunk(p[1]), paint: () => cs });
  if (o.badge) pin(F, t, FRONT + -0.62, F.j.chest[1] + 0.055, o.badge); F.bareArm(0.1); return t;
}
/** Long-sleeved holiday shirt, worn untucked: white buttons, an open collar and a tail that dips front and back. */
export function holiday(F, { under, tuck } = {}) {
  const { m, j } = F, y = j.neck[1], y0 = under ? j.hips[1] - 0.02 : tuck ? j.hips[1] + 0.045 : j.hips[1] - 0.125, P = S(0xffffff, FAB.PRINT, 0.7), inn = S(0x7e1220, FAB.CLOTH, 0.2), edge = S(0xe9d9d2, FAB.PRINT, 0.2);
  const t = top(F, { c: 0xffffff, m: FAB.PRINT, f: 0.75, hem: y0, loose: under ? 0.8 : 1.04, seg: under ? 16 : 20, slim: 1.04, neck: 0.066, shape: (p, th) => { const k = under || tuck ? 0 : step(y0 + 0.13, y0, p[1]); p[1] += k * (0.066 * abs(cos(th)) ** 1.6 - 0.012); } }); if (under) return t;
  patch(F, t, FRONT - 0.085, FRONT + 0.085, tuck ? j.chest[1] + 0.03 : j.hips[1] - 0.115, y - 0.075, edge, { push: 0.0035, cols: 3, rows: 8, edge: 0.001 }); buttons(F, t, [0, 1, 2, 3, 4].map((i) => j.hips[1] - 0.075 + i * 0.083).filter((h) => !tuck || h > j.chest[1] + 0.05), 0xfbf6ea, 0.0082);
  collar(F, y - 0.03, y + 0.02, 0.086, 0.074, P, -0.012, inn);
  for (const s of [-1, 1]) m.grid({ rows: 5, seg: 6, open: true, ao: false, at: (i, k, q) => {      // the collar's two wings, folded down over the shoulders with their points towards the chest
    const u = k / 5, v = i / 4, uu = s > 0 ? u : 1 - u, a = FRONT + s * lerp(1.25, 0.1 + 0.22 * (1 - v), uu), p = on(F, t, a, lerp(y - 0.004, y - 0.045 - 0.07 * uu, 1 - v), lerp(0.02, 0.009, v) + (i === 0 || i === 4 ? 0 : 0.005)); q[0] = p[0]; q[1] = p[1]; q[2] = p[2] + 0.004; }, skin: (p) => F.trunk(p[1]), paint: (i, k) => (i === 0 || k === 0 || k === 4 ? S(0x8a1420, FAB.CLOTH, 0) : P), uv: (i, k) => [k * 0.022 + (s > 0 ? 0.31 : 0.07), i * 0.02 + 0.2] });
  return t;
}
/** Little bowling pin sewn on the chest. */
function pin(F, t, th, y, c) { const p = on(F, t, th, y, 0.006); F.m.loft({ seg: 7, sub: 1, capA: 0.004, capB: 0.006, keys: [[-0.026, 0.009], [-0.008, 0.012], [0.01, 0.006], [0.02, 0.0075]].map(([h, r]) => ({ p: [p[0], p[1] + h, p[2]], rx: r, rz: 0.005, c: S(c, FAB.CLOTH, 0) })), skin: (q) => F.trunk(q[1]), ao: false }); }
export function puffer(F, o) {
  const t = top(F, { m: FAB.NYLON, f: 0.7, puff: 1, loose: 1.1, slim: 1.16, rib: o.rib ?? dark(o.c, 0.35), ...o }), y = F.j.neck[1], st = S(o.c, FAB.NYLON, 0.5);
  F.m.loft({ seg: 18, sub: 2, keys: [{ p: [0, y - 0.05, -0.012], rx: 0.105, rz: 0.1, c: st }, { p: [0, y - 0.015, -0.012], rx: 0.108, rz: 0.105 }, { p: [0, y + 0.004, -0.01], rx: 0.09, rz: 0.09 }, { p: [0, y + 0.03, -0.01], rx: 0.099, rz: 0.099 }, { p: [0, y + 0.056, -0.008], rx: 0.088, rz: 0.09 }, { p: [0, y + 0.05, -0.006], rx: 0.074, rz: 0.076, c: S(o.lining ?? 0xa06cd5, FAB.CLOTH, 0.2) }, { p: [0, y - 0.01, -0.006], rx: 0.05, rz: 0.05 }], shape: (p, th) => { const s = max(0, sin(th)); p[1] -= s * s * 0.022; }, skin: (p) => F.trunk(min(p[1], y + 0.02)) });
  patch(F, t, FRONT - 0.075, FRONT + 0.075, F.j.hips[1] - 0.03, y - 0.05, S(o.zip ?? 0x8d5fd0, FAB.CLOTH, 0), { push: 0.024, cols: 2, rows: 20, edge: -0.004 }); return t;
}
export function trackTop(F, o) {
  const yoke = S(o.yoke ?? o.stripe, FAB.CLOTH, 0.4), t = top(F, { rib: o.rib ?? dark(o.c, 0.2), ...o, paint: (k) => (k > 4.9 ? yoke : undefined) }), y = F.j.neck[1]; collar(F, y - 0.035, y + 0.036, 0.09, 0.078, S(o.c, FAB.CLOTH, 0.3), -0.008, S(o.stripe, FAB.CLOTH, 0));
  patch(F, t, FRONT - 0.05, FRONT + 0.05, F.j.hips[1] - 0.07, y - 0.03, S(o.zip ?? 0xf6f1e6, FAB.CLOTH, 0), { push: 0.0095, cols: 2, rows: 14, edge: 0.003 }); return t;
}

// ------------------------------------------------------------------ bottoms
/** Trousers or shorts. o: { c, m, len (height of the hem), wide, stripe, cuff, stack, belt, pocket } */
export function bottoms(F, o) {
  const { m, j } = F, x = j.shinL[0], K = j.shinL[1], yh = j.hips[1], b = F.bulk * 0.6 + 0.4, w = o.wide ?? 1, hem = o.len ?? 0.07, st = S(o.c, o.m ?? FAB.DENIM, 0.6), long = hem < K - 0.1, bel = F.belly, dk = S(dark(o.c, 0.55), st.m, 0);
  const seat = m.loft({ seg: 18, sub: 1, keys: [{ p: [0, yh - 0.125, 0], rx: 0.07, rz: 0.07, c: st }, { p: [0, yh - 0.09, 0], rx: 0.135 * F.hipW, rz: 0.112 }, { p: [0, yh - 0.02, -0.004], rx: 0.153 * F.hipW, rz: 0.122 * b, zb: 0.13 * b }, { p: [0, yh + 0.06, -0.002], rx: 0.146 * lerp(1, b, 0.6), rz: 0.114 * b * (1 + bel * 0.4) }, { p: [0, yh + 0.07, -0.002], rx: 0.147 * lerp(1, b, 0.6), rz: 0.115 * b * (1 + bel * 0.4), c: S(o.belt ?? dark(o.c, 0.2), o.belt ? FAB.RUBBER : st.m, 0.2), hard: true, n: 1 }, { p: [0, yh + 0.1, -0.002], rx: 0.142 * lerp(1, b, 0.6), rz: 0.11 * b * (1 + bel * 0.4) }], capA: 0.02, skin: (p) => { const t = step(yh - 0.03, yh - 0.14, p[1]) * step(0.02, 0.07, abs(p[0])) * 0.65; return t > 0.01 ? [...F.trunk(p[1]).map(([q, a]) => [q, a * (1 - t)]), [p[0] > 0 ? B.thighL : B.thighR, t]] : F.trunk(p[1]); } });
  const keys = [{ p: [x * 0.78, yh - 0.0, -0.002], rx: 0.074, rz: 0.1, c: st }, { p: [x * 0.9, yh - 0.1, -0.002], rx: 0.079 * w, rz: 0.106 * lerp(1, w, 0.6) * b }];
  if (long) { const h = hem; keys.push({ p: [x, lerp(yh - 0.1, K, 0.5), 0.002], rx: 0.08 * w, rz: 0.09 * w }, { p: [x, K + 0.05, 0.006], rx: 0.074 * w, rz: 0.08 * w }, { p: [x, K - 0.04, 0.004], rx: 0.073 * w, rz: 0.077 * w }, { p: [x, lerp(K, h, 0.45), -0.004], rx: 0.073 * w, rz: 0.08 * w }); const e = o.taper ?? 1; keys.push({ p: [x, h + 0.075, 0], rx: 0.075 * w * e, rz: 0.083 * w * e, n: 4 }); if (o.cuff) keys.push({ p: [x, h + 0.048, 0.002], rx: 0.074 * w * e, rz: 0.081 * w * e, n: 1 }, { p: [x, h + 0.046, 0.002], rx: 0.082 * w * e, rz: 0.089 * w * e, c: S(o.cuff, st.m, 0.2), hard: true, n: 1 }, { p: [x, h, 0.004], rx: 0.083 * w * e, rz: 0.09 * w * e, n: 1 }); else keys.push({ p: [x, h, 0.005], rx: 0.076 * w * e, rz: 0.086 * w * e, n: 1 }); keys.push({ p: [x, h + 0.012, 0.003], rx: 0.055 * w * e, rz: 0.06 * w * e, c: dk }); }
  else keys.push({ p: [x * 1.02, lerp(yh - 0.1, hem, 0.6), 0], rx: 0.088 * w, rz: 0.1 * w }, { p: [x * 1.03, hem + 0.016, 0], rx: 0.091 * w, rz: 0.1 * w, n: 1 }, { p: [x * 1.03, hem + 0.015, 0], rx: 0.092 * w, rz: 0.101 * w, c: S(o.trim ?? dark(o.c, 0.15), st.m, 0.1), hard: true, n: 1 }, { p: [x * 1.03, hem, 0], rx: 0.094 * w, rz: 0.103 * w, n: 1 }, { p: [x * 1.03, hem + 0.02, 0], rx: 0.07 * w, rz: 0.076 * w, c: dk });
  const leg = m.loft({ keys, seg: 13, skin: (p) => F.legW(-p[1]), shape: (p, th) => { const y = p[1], t = Math.exp(-(((y - K) / 0.07) ** 2)) * 0.8 + (long && !o.cuff ? step(hem + 0.19, hem + 0.06, y) * step(hem + 0.005, hem + 0.03, y) * (o.stack ?? 1) : 0), q = 0.007 * t * sin(y * 105 + cos(th) * 1.2 + sin(th * 2) * 0.6); p[0] -= cos(th) * q; p[2] += sin(th) * q; }, paint: (k, th) => (o.stripe && off(th, PI) < 0.3 && k < keys.length - 1.5 ? S(o.stripe, st.m, 0.2) : undefined) });
  m.fuse(leg, seat, 0.05); const other = m.mirror(leg, SWAP); m.fuse(seat, other, 0.05);
  if (o.pocket) F.both(m.ball({ p: [x + 0.078 * w, lerp(yh, K, 0.62), 0.0], r: [0.02, 0.062, 0.058], e: 4.5, seg: 12, rows: 5, c: S(o.pocket, st.m, 0.5), skin: () => [[B.thighL, 1]] }));
  return seat;
}
export function kneePads(F, c, trim) {
  const { m, j } = F, x = j.shinL[0], K = j.shinL[1], W = (p) => { const t = step(K + 0.05, K - 0.05, p[1]) * 0.7 + 0.15; return [[B.thighL, 1 - t], [B.shinL, t]]; };
  F.both(m.ball({ p: [x, K + 0.002, 0.068], r: [0.06, 0.078, 0.04], e: 2.8, seg: 12, rows: 6, c: S(c, FAB.RUBBER, 0.1), skin: W })); F.both(m.ball({ p: [x, K + 0.002, 0.098], r: [0.034, 0.046, 0.019], e: 2.6, seg: 10, rows: 5, c: S(trim, FAB.RUBBER, 0), skin: W }));
  for (const d of [0.045, -0.045]) F.both(m.loft({ seg: 12, sub: 1, keys: [[d - 0.011, 0], [d - 0.009, 0.006], [d + 0.009, 0.006], [d + 0.011, 0]].map(([y, e]) => ({ p: [x, K + y, 0.003], rx: 0.079 + e, rz: 0.084 + e, c: S(dark(c, 0.3), FAB.CLOTH, 0) })), skin: W, ao: false }));
}
export function dungarees(F, o, torso) {
  const { j } = F, y = j.hips[1], st = S(o.c, FAB.DENIM, 0.6), ed = S(lite(o.c, 0.18), FAB.DENIM, 0.1), b = F.bulk; bottoms(F, { m: FAB.DENIM, ...o });
  F.m.loft({ seg: 20, sub: 1, keys: [{ p: [0, y - 0.05, 0], rx: 0.147, rz: 0.115, c: st }, { p: [0, y - 0.01, 0], rx: 0.172, rz: 0.138 }, { p: [0, y + 0.05, 0], rx: 0.189, rz: 0.152 }, { p: [0, y + 0.075, 0], rx: 0.187, rz: 0.15, c: ed, hard: true, n: 1 }, { p: [0, y + 0.078, 0], rx: 0.16, rz: 0.125, n: 1 }].map((k) => ({ ...k, rx: k.rx * b, rz: k.rz * b })), skin: (p) => F.trunk(p[1]) });
  patch(F, torso, FRONT - 1.0, FRONT + 1.0, y + 0.02, j.chest[1] + 0.055, st, { push: 0.011, cols: 9, rows: 6, bow: -0.5 }); patch(F, torso, FRONT - 0.55, FRONT + 0.55, j.chest[1] - 0.075, j.chest[1] + 0.015, ed, { push: 0.0165, cols: 5, rows: 3 }); patch(F, torso, -FRONT - 0.8, -FRONT + 0.8, y + 0.02, j.chest[1] - 0.02, st, { push: 0.011, cols: 7, rows: 4, bow: -0.8 });
  for (const s of [-1, 1]) {
    const pts = [[FRONT + s * 0.56, j.chest[1] + 0.045, 0.014], [FRONT + s * 0.62, j.chest[1] + 0.1, 0.007], [FRONT + s * 0.86, j.armL[1] + 0.006, 0.006], [FRONT + s * 1.25, j.armL[1] + 0.034, 0.008], [-FRONT - s * 0.95, j.armL[1] + 0.012, 0.007], [-FRONT - s * 0.58, j.chest[1] + 0.09, 0.006], [-FRONT - s * 0.3, j.chest[1] - 0.03, 0.013]].map(([th, h, q]) => on(F, torso, th, h, q));
    F.m.grid({ rows: pts.length * 2 - 1, seg: 4, open: true, ao: false, at: (i, k, q) => { const a = pts[i >> 1], b = pts[min(pts.length - 1, (i >> 1) + (i & 1))], u = (k - 1.5) / 1.5 * 0.019, up = k === 0 || k === 3 ? 0 : 0.004; for (let e = 0; e < 3; e++) q[e] = (a[e] + b[e]) / 2; q[0] += -u * s * -1; q[1] += i & 1 ? 0.002 + up : up; q[2] += (q[2] > 0 ? 1 : -1) * up * 0.6; }, skin: (p) => F.trunk(min(p[1], j.neck[1] - 0.03)), paint: () => st });
    F.m.ball({ p: on(F, torso, FRONT + s * 0.56, j.chest[1] + 0.035, 0.018), r: [0.0125, 0.005, 0.0125], along: [0, 0, 1], fwd: [0, 1, 0], seg: 8, rows: 3, c: S(o.button ?? 0xf2ac2e, FAB.METAL, 0), skin: (p) => F.trunk(p[1]), ao: false });
  }
}

// ------------------------------------------------------------------ hair and hats
const hairline = (front, side, back, sharp = 1) => (th) => { const a = off(th, FRONT) / PI; return a < 0.5 ? lerp(front, side, ease(a / 0.5) ** sharp) : lerp(side, back, ease((a - 0.5) / 0.35)); };
export const HAIR = {
  curls(F, o = {}) {
    const k = F.k, c = S(F.hairC.c, FAB.HAIR, 0.1), line = hairline(0.62, -0.12, -0.62, 1.4), hi = o.tip ?? lite(c.c, 0.16), W = (p) => (p[1] > F.hc[1] ? [[B.head, 0.45], [B.hair, 0.55]] : [[B.head, 1]]), shade = (x, y, z, h) => mixHex(h, hi, max(0, min(1, (y - F.hc[1] - 0.02) * 6)) * 0.6);
    F.shell({ line, puff: (th, t) => k * (0.02 + 0.03 * sin(PI * min(1, 0.2 + t * 0.6))), rows: 5, seg: 16, c, skin: W }).shade = shade;
    for (let i = 0; i < 64; i++) { const y = 1 - (i + 0.5) / 64 * 1.72, th = i * 2.399963; if (y < line(th) + 0.1) continue; const r = (0.034 + 0.013 * ((i * 7) % 5) / 4) * k; F.m.ball({ p: F.onHead(th, y, (0.04 + 0.012 * ((i * 3) % 4) / 3) * k), r: [r, r * 0.95, r], seg: 6, rows: 4, c, shade, skin: W }); }
  },
  buzz(F) { const c = F.hairC; F.shell({ line: hairline(0.5, 0.0, -0.55, 1.6), puff: (th, t) => 0.003 + 0.007 * t, rows: 7, seg: 26, c }).shade = (x, y, z, h) => { const e = F.hc, r = (y - e[1]) / F.hs[1]; return mixHex(F.skin.c, h, 0.1 + 0.62 * step(-0.35, 0.6, r)); }; },
  bob(F, o = {}) {
    const c = F.hairC, k = F.k, line = (th) => { const a = off(th, FRONT); return a < 0.62 ? 0.36 + 0.02 * cos(a * 9) : a < 0.95 ? lerp(0.36, -0.86, ease((a - 0.62) / 0.33)) : lerp(-0.86, -0.8, a / PI); };
    F.shell({ line, puff: (th, t) => { const a = off(th, FRONT), side = step(0.6, 1.1, a); return k * (0.012 + 0.012 * sin(PI * min(1, t * 1.1 + 0.15)) + side * 0.026 * (1 - t) ** 1.5 + 0.002 * sin(th * 16)); }, rows: 9, seg: 30, c, skin: (p) => { const t = step(F.hc[1] - 0.02, F.hc[1] - 0.14, p[1]) * 0.7; return [[B.head, 1 - t], [B.hair, t]]; } });
    if (o.clip) F.m.ball({ p: F.onHead(FRONT - 0.72, 0.4, 0.024 * k), r: [0.022, 0.011, 0.01], seg: 8, rows: 4, c: S(o.clip, FAB.RUBBER, 0), skin: () => [[B.head, 1]], ao: false });
  },
  bun(F, o = {}) {
    const c = F.hairC, k = F.k; F.shell({ line: hairline(0.4, -0.02, -0.5), puff: (th, t) => k * (0.011 + 0.014 * sin(PI * min(1, t + 0.12)) + 0.0025 * sin(th * 13)), rows: 8, seg: 30, c });
    const p = [0, F.hc[1] + 0.155 * k, F.hc[2] - 0.075 * k], W = () => [[B.head, 0.35], [B.hair, 0.65]]; F.m.ball({ p, r: [0.066 * k, 0.056 * k, 0.064 * k], along: [0, 0.8, -0.6], fwd: [0, 0.6, 0.8], seg: 14, rows: 8, c, skin: W }); F.m.tube({ pts: Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI * 2; return [p[0] + cos(a) * 0.053 * k, p[1] - 0.026 * k + sin(a) * -0.028 * k, p[2] + 0.022 * k + sin(a) * 0.042 * k]; }), r: 0.0105, seg: 6, sub: 1, cap: 0, fwd: [0, 1, 0], c: S(o.tie ?? 0xff4f8b, FAB.CLOTH, 0.2), skin: W, ao: false });
    if (o.sticks) for (const s of [-1, 1]) F.m.tube({ pts: [[-s * 0.085, -0.045, 0], [s * 0.095, 0.07, 0]].map((q) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2]]), r: 0.0048, seg: 5, sub: 1, c: S(o.sticks, FAB.RUBBER, 0), skin: W, ao: false });
  },
  slick(F) { const c = F.hairC, k = F.k; F.shell({ line: (th) => { const a = off(th, FRONT); return a < 1.75 ? lerp(0.56 - 0.2 * Math.exp(-((a / 0.3) ** 2)), 0.02, ease(a / 1.3)) - (a > 1.2 && a < 1.62 ? 0.42 * ease(1 - abs(a - 1.42) / 0.2) : 0) : lerp(0.0, -0.66, ease((a - 1.75) / 0.6)); }, puff: (th, t) => k * (0.007 + 0.016 * sin(PI * min(1, t * 0.9 + 0.12)) + 0.0024 * sin(th * 15)), rows: 8, seg: 36, c }); },
};
export const HATS = {
  headphones(F, o) {
    const { m, k, hc, hs } = F, H = () => [[B.head, 1]], c = S(o.c, FAB.RUBBER, 0.1), pad = S(o.pad, FAB.CLOTH, 0.2), x = hs[0] + 0.03 * k, y = hc[1] - 0.02 * k, z = hc[2] - 0.012 * k;
    m.tube({ pts: Array.from({ length: 9 }, (_, i) => { const a = i / 8 * PI; return [cos(a) * (x + 0.008), y + 0.03 + sin(a) * (hs[1] + 0.022 * k), z]; }), r: 0.0155 * k, flat: 1.5, seg: 8, sub: 1, cap: 0, fwd: [0, 0, 1], c, skin: H, ao: false });
    F.both(m.loft({ seg: 14, sub: 1, fwd: [0, 1, 0], keys: [[0, 0.045, pad], [0.012, 0.056], [0.024, 0.053], [0.024, 0.06, c, 1], [0.045, 0.062], [0.058, 0.054], [0.058, 0.036, S(o.dot, FAB.RUBBER, 0), 1], [0.063, 0.03]].map(([d, r, st, hard]) => ({ p: [x - 0.028 * k + d * k, y, z], rx: r * k, rz: r * 1.12 * k, c: st, hard: !!hard })), capB: 0.004, skin: H }));
  },
  visor(F, o) {
    const { m, k } = F, H = () => [[B.head, 1]], c = S(o.c, FAB.CLOTH, 0.3), ring = (y, out) => (th) => F.onHead(th, y + 0.1 * -sin(th) * 0.5, out * k);
    const a = ring(0.36, 0.031), b = ring(0.62, 0.034), a2 = ring(0.36, 0.008), b2 = ring(0.62, 0.008); m.grid({ rows: 4, seg: 26, at: (i, j, o2) => { const p = [a2, a, b, b2][i](j / 26 * PI * 2); o2[0] = p[0]; o2[1] = p[1]; o2[2] = p[2]; }, skin: H, paint: () => c, uv: (i, j) => [j * 0.02, i * 0.03] });
    const brim = S(o.brim, FAB.RUBBER, 0.1); m.grid({ rows: 6, seg: 13, open: true, face: [0, 1, 0], probe: 1, at: (i, j, q) => { const u = 1 - j / 12, th = lerp(0.18, PI - 0.18, u), p = a(th), r = [0, 0.6, 1, 1, 0.6, 0][i], low = i > 2 ? 0.006 : 0, out = r * 0.085 * k * sin(th) ** 0.55; q[0] = p[0] * (1 + r * 0.06); q[1] = p[1] + (0.012 - low) - r * r * 0.02 * k - (cos(th) ** 2) * 0.03 * r; q[2] = p[2] + out - 0.004; }, skin: H, paint: (i) => (i < 2 ? brim : S(dark(o.brim, 0.3), FAB.RUBBER, 0)), uv: (i, j) => [j * 0.02, i * 0.02], ao: false });
  },
  band(F, o) { const a = (y, d) => (th) => F.onHead(th, y - 0.09 * sin(th) * -1, d * F.k); const r = [a(0.36, 0.004), a(0.36, 0.022), a(0.56, 0.026), a(0.56, 0.006)]; F.m.grid({ rows: 4, seg: 26, at: (i, j, q) => { const p = r[i](j / 26 * PI * 2); q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; }, skin: () => [[B.head, 1]], paint: () => S(o.c, FAB.RIB, 0.2), uv: (i, j) => [j * 0.024, i * 0.02] }); },
  glasses(F, o) {
    const { m, k, hs, hc } = F, H = () => [[B.head, 1]], st = S(o.c, FAB.RUBBER, 0), x = 0.046 * k, p = F.onFace(x, 0), z = p[2] + (o.out ?? 0.02) * k, y = F.j.lids[1] - 0.004 * k, R = (o.r ?? 0.04) * k, sq = o.e ?? 2.6;
    F.both(m.tube({ pts: Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI * 2, c = cos(a), s = sin(a), q = 2 / sq; return [x + Math.sign(c) * abs(c) ** q * R * (o.wide ?? 1.08) * (1), y + Math.sign(s) * abs(s) ** q * R * (o.tall ?? 0.88), z - max(0, c) * 0.012 * k]; }), r: (o.t ?? 0.0055) * k, seg: 5, sub: 1, cap: 0, fwd: [0, 0, 1], c: st, skin: H, ao: false }));
    if (o.lens) F.both(m.ball({ p: [x, y, z - 0.006 * k], r: [R * (o.wide ?? 1.08), R * (o.tall ?? 0.88), 0.009 * k], e: sq, seg: 14, rows: 6, c: S(o.lens, FAB.NYLON, 0), skin: H, ao: false }));
    m.tube({ pts: [[-0.01, 0.006], [0, 0.011], [0.01, 0.006]].map(([a, b]) => [a * k, y + b * k, z + 0.002]), r: 0.005 * k, seg: 5, sub: 1, c: st, skin: H, ao: false }); F.both(m.tube({ pts: [[x + R * 1.04, y + 0.01 * k, z - 0.014 * k], [hs[0] * 1.04, y + 0.012 * k, hc[2] + 0.05 * k], [hs[0] * 1.06, y + 0.008 * k, hc[2] - 0.01 * k]], r: 0.0042 * k, seg: 5, sub: 1, c: st, skin: H, ao: false }));
  },
  hoops(F, o) { const { m, k, hs, hc } = F, r = 0.021 * k, p = [hs[0] * 1.06, hc[1] - 0.056 * k - r, hc[2] - 0.01 * k]; F.both(m.tube({ pts: Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI * 2; return [p[0], p[1] + cos(a) * r, p[2] + sin(a) * r]; }), r: 0.0036 * k, seg: 5, sub: 1, cap: 0, fwd: [1, 0, 0], c: S(o.c, FAB.METAL, 0), skin: () => [[B.head, 1]], ao: false })); },
};

/** Sausage, bun, mustard and a proud face. */
export function hotdog(F, o) {
  const { m, j } = F, yh = j.hips[1], y1 = F.hc[1] + 0.235 * F.k, y0 = yh - 0.19, sa = S(o.sausage, FAB.FOOD, 0.4), bun = S(o.bun, FAB.FOOD, 0.8), crumb = S(o.crumb, FAB.FOOD, 0.5);
  const W = (p) => { const low = step(yh + 0.02, y0, p[1]) * 0.6, t = F.trunk(p[1]); return low > 0.01 ? [...t.map(([b, a]) => [b, a * (1 - low)]), [p[0] > 0 ? B.thighL : B.thighR, low * step(-0.02, 0.05, abs(p[0]))], [B.hips, low * (1 - step(-0.02, 0.05, abs(p[0])))]] : t; };
  const dog = m.loft({ seg: 22, sub: 3, capA: 0.09, capB: 0.12, keys: [[y0, 0.128, 0.13, 0], [yh, 0.158, 0.15, 0.002], [j.chest[1], 0.166, 0.15, 0], [j.neck[1], 0.156, 0.132, -0.012], [F.hc[1] - 0.02, 0.146, 0.117, -0.022], [y1 - 0.06, 0.13, 0.12, -0.02]].map(([y, a, b, z]) => ({ p: [0, y, z], rx: a, rz: b, zb: b + 0.02, e: 2.1, c: sa })), skin: W, shape: (p, th) => { const q = 0.004 * sin(p[1] * 60 + sin(th * 2)) * step(yh, y0, p[1]); p[2] += sin(th) * q; } });
  // two halves of the bun hug the sausage from the sides and the back
  const side = m.loft({ seg: 16, sub: 3, capA: 0.075, capB: 0.09, keys: [[y0 + 0.01, 0.07, 0.115, 0.135], [yh, 0.088, 0.14, 0.158], [j.chest[1], 0.094, 0.15, 0.168], [j.neck[1] + 0.02, 0.09, 0.145, 0.158], [y1 - 0.09, 0.07, 0.115, 0.134]].map(([y, a, b, x]) => ({ p: [x, y, -0.05], rx: a, rz: b, e: 2.2, c: bun })), skin: W, paint: (k, th) => { const a = off(th, FRONT + 0.75); return a < 0.5 ? crumb : undefined; } }); F.both(side);
  m.fuse(dog, side, 0.03); const yy = (t) => lerp(F.hc[1] - 0.22 * F.k, yh - 0.1, t), N = 48; m.tube({ pts: Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return on(F, dog, FRONT + 0.42 * sin(t * PI * 8.5) * min(1, 4 * t + 0.3), yy(t), 0.019); }), r: 0.0175, seg: 6, sub: 1, c: S(o.mustard, FAB.FOOD, 0), skin: W, ao: false });
  const rim = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * PI * 2; rim.push([cos(a) * 0.098 * F.k, F.hc[1] - 0.01 + sin(a) * 0.137 * F.k, F.hc[2] + 0.068 * F.k - 0.02 * abs(cos(a)) ** 2]); } m.tube({ pts: rim, r: 0.0165 * F.k, seg: 7, sub: 1, cap: 0, fwd: [0, 0, 1], c: S(dark(o.sausage, 0.16), FAB.FOOD, 0), skin: () => [[B.head, 1]], ao: false });
  return dog;
}
