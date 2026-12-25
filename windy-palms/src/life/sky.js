// Up above: the blimp with its banner, kites over the beach, and leaves on the wind.
import { rng, TAU } from '../core/math.js';
import { beachY } from '../world/layout.js';
import { LAMP, GLASS } from './shape.js';

// our own 5 x 7 block letters: one number per row, high bit on the left
const FONT = { A: [14, 17, 17, 31, 17, 17, 17], C: [15, 16, 16, 16, 16, 16, 15], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], G: [15, 16, 16, 19, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], L: [16, 16, 16, 16, 16, 16, 31], N: [17, 25, 25, 21, 19, 19, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 10, 10, 4], Y: [17, 17, 10, 4, 4, 4, 4], 2: [14, 17, 1, 6, 8, 16, 31], 4: [18, 18, 18, 31, 2, 2, 2], ' ': [0, 0, 0, 0, 0, 0, 0], ':': [0, 4, 4, 0, 4, 4, 0] };
/** Calls cell(u0, u1, v) for every run of ink; u runs right in reading direction, v down. */
function ink(text, cell) { [...text].forEach((ch, i) => FONT[ch].forEach((row, v) => { let a = -1; for (let k = 0; k <= 5; k++) { const on = k < 5 && row >> (4 - k) & 1; if (on && a < 0) a = k; if (!on && a >= 0) { cell(i * 6 + a, i * 6 + k, v); a = -1; } } })); return text.length * 6 - 1; }

const BL = 21, BR = 6.6;                                   // half length and radius of the hull
function blimp(s) {
  const N = 20, st = [[-1, 0.04], [-0.94, 0.3], [-0.8, 0.56], [-0.55, 0.82], [-0.25, 0.97], [0.05, 1], [0.35, 0.95], [0.62, 0.78], [0.82, 0.55], [0.95, 0.28], [1, 0.03]], col = [0xff7f5a, 0xff7f5a, 0xf6b04a, 0xf8efdc, 0xf8efdc, 0xf8efdc, 0xf8efdc, 0xf6b04a, 0xff7f5a, 0xff7f5a];
  const P = (z, r) => Array.from({ length: N }, (_, i) => { const a = TAU * i / N; return [Math.cos(a) * r * BR, Math.sin(a) * r * BR, z * BL]; }); for (let i = 0; i < st.length - 1; i++) s.with({ c: col[i], gloss: 0.35 }, () => s.loft([P(...st[i]), P(...st[i + 1])], { caps: false }));
  const rad = (z) => { z /= BL; for (let i = 0; i < st.length - 1; i++) if (z <= st[i + 1][0]) { const t = (z - st[i][0]) / (st[i + 1][0] - st[i][0]); return BR * (st[i][1] + (st[i + 1][1] - st[i][1]) * t); } return 0; };
  const u = 0.375, on = (d, z, y) => { const r = rad(z) + 0.2; return [d * Math.sqrt(Math.max(0, r * r - y * y)), y, z]; }, W = 11 * 6 - 1;
  s.with({ c: 0x5b2f63, gloss: 0.2, lamp: 0 }, () => { for (const d of [1, -1]) ink('NOT A CLOUD', (a, b, v) => { for (let k = a; k < b; k++) { const z = (q) => d * (W / 2 - q) * u, y0 = 0.3 - v * u - u, y1 = y0 + u; s.poly([on(d, z(k), y1), on(d, z(k), y0), on(d, z(k + 1), y0), on(d, z(k + 1), y1)]); } }); });
  for (let i = 0; i < 4; i++) s.at(0, 0, 0, { roll: i * TAU / 4 + TAU / 8 }, () => s.with({ c: i % 2 ? 0x25c0b7 : 0x1b9d96, gloss: 0.3 }, () => s.loft([[-21.5, 3.6, 8.2], [-19, 2.6, 8.4], [-13.5, 4.2, 4.6]].map(([z, a, b]) => [[0.12, a, z], [0.08, b, z], [-0.08, b, z], [-0.12, a, z]]))));
  s.with({ c: 0x25c0b7, gloss: 0.5 }, () => s.at(0, -BR - 0.75, 1, () => s.body([[-3.6, 0.7, -0.4, 0.9], [-3, 1.1, -0.9, 1], [2.6, 1.1, -0.9, 1], [3.6, 0.7, -0.5, 0.9]], { r: 0.3 }))); s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => { for (const d of [1, -1]) for (let i = 0; i < 4; i++) { const z = -1.7 + i * 1.4, p = [[z + 1.1, -BR - 0.9], [z, -BR - 0.9], [z, -BR - 0.2], [z + 1.1, -BR - 0.2]].map(([a, y]) => [d * 1.12, y, a]); s.poly(d > 0 ? p : p.reverse()); } }); s.with({ c: 0x4a4652 }, () => s.rod([0, -4, -16], [0, -1, -24], 0.05));
}
const LINES = ['GRAVITY:', 'OPEN 24 HOURS'], PX = 0.52;
function banner(s) {                                      // hangs behind its own origin, towards -z
  const W = LINES[1].length * 6 - 1, len = (W + 6) * PX, cols = 14, top = 5.2, bot = -5.2; s.with({ slot: 2, gloss: 0.05 }, () => {
    s.with({ c: 0x4a4652 }, () => { s.rod([0, 0, 6], [0, top, 0], 0.05); s.rod([0, 0, 6], [0, bot, 0], 0.05); s.box(-0.08, bot, -0.1, 0.08, top, 0.1); });
    s.with({ c: 0xf8efdc }, () => { for (let i = 0; i < cols; i++) { const a = -len * i / cols, b = -len * (i + 1) / cols; s.leaf([[0, bot, a], [0, top, a], [0, top, b], [0, bot, b]]); } }); s.with({ c: 0xff4f8b }, () => { for (let i = 0; i < cols; i++) { const a = -len * i / cols, b = -len * (i + 1) / cols; for (const [y0, y1] of [[top - 0.5, top], [bot, bot + 0.5]]) for (const d of [1, -1]) { const p = [[d * 0.2, y0, a], [d * 0.2, y1, a], [d * 0.2, y1, b], [d * 0.2, y0, b]]; s.poly(d > 0 ? p.reverse() : p); } } });
    LINES.forEach((L, row) => { const w = L.length * 6 - 1; for (const d of [1, -1]) s.with({ c: row ? 0x1b8f89 : 0x5b2f63 }, () => ink(L, (a, b, v) => { const z = (q) => -len / 2 + d * (w / 2 - q) * PX, y1 = (row ? -0.35 : 4.2) - v * PX, y0 = y1 - PX; s.poly([[d * 0.3, y1, z(a)], [d * 0.3, y0, z(a)], [d * 0.3, y0, z(b)], [d * 0.3, y1, z(b)]]); })); });
  });
}
function kite(s, a, b, tail) {
  s.with({ gloss: 0 }, () => { const T = [0, 1.15, 0], B = [0, -1.5, 0], L = [0.95, 0.3, -0.22], R = [-0.95, 0.3, -0.22]; for (const [p, c] of [[[T, L, [0, 0.3, 0]], a], [[T, [0, 0.3, 0], R], b], [[[0, 0.3, 0], L, B], b], [[[0, 0.3, 0], B, R], a]]) s.with({ c }, () => s.leaf(p)); });
  for (let i = 0; i < 6; i++) s.with({ slot: 1, c: i % 2 ? tail : a, gloss: 0 }, () => { const y = -1.5 - i * 0.55; s.leaf([[-0.09, y, 0], [0.09, y, 0], [0.07, y - 0.55, 0], [-0.07, y - 0.55, 0]]); });
}
/** Where the kite flyers stand on the sand. crowd.js puts a person there. */
export const FLYERS = [[-338, -62], [-333, 232]].map(([x, z]) => ({ x, z, y: beachY(x) }));

export class Sky {
  constructor(rig) {
    this.rig = rig; this.r = rng(21); this.leafT = 0; this.blimp = rig.piece(blimp); this.banner = rig.piece(banner); this.a = 2.2; this.b = [0, 0, 0, 0];
    this.kites = FLYERS.map((f, i) => ({ f, p: i * 2.7, body: rig.piece((s) => (i ? kite(s, 0x25c0b7, 0xf2ac2e, 0xff4f8b) : kite(s, 0xff4f8b, 0xf6f1e6, 0x5a6fd8))), line: rig.piece((s) => s.with({ c: 0xf6f1e6 }, () => s.box(-0.012, -0.012, 0, 0.012, 0.012, 1))) }));
  }
  update(dt, t, p, particles) {
    // a slow lap round downtown; low enough to read, high enough to clear the towers
    this.a = (this.a + dt * 0.022) % TAU; const at = (a, o) => { o[0] = Math.cos(a) * 205 - 25; o[2] = Math.sin(a) * 175 + 35; }; at(this.a, _p); at(this.a + 0.02, _n); const yaw = Math.atan2(_n[0] - _p[0], _n[2] - _p[2]), y = 118 + Math.sin(t * 0.21) * 3, s = Math.sin(yaw), c = Math.cos(yaw);
    this.rig.pose(this.blimp, _p[0], y, _p[2], yaw, Math.sin(t * 0.27) * 0.035, Math.sin(t * 0.33) * 0.03); this.b[0] = _p[0]; this.b[1] = y; this.b[2] = _p[2]; this.b[3] = yaw; at(this.a - 0.33, _n); this.rig.pose(this.banner, _p[0] - s * 32, y - 2, _p[2] - c * 32, Math.atan2(_p[0] - s * 32 - _n[0], _p[2] - c * 32 - _n[2]));
    for (const k of this.kites) {
      const q = t * 0.55 + k.p, x = k.f.x + 15 + Math.sin(q) * 5, ky = k.f.y + 21 + Math.sin(q * 2) * 2.4 + Math.sin(t * 0.31 + k.p) * 2, z = k.f.z + Math.sin(q * 0.6 + 1) * 7, hx = k.f.x + 0.3, hy = k.f.y + 1.75, hz = k.f.z, dx = x - hx, dy = ky - hy, dz = z - hz, l = Math.hypot(dx, dy, dz);
      this.rig.pose(k.body, x, ky, z, Math.atan2(-dx, -dz), 0.5, Math.cos(q) * 0.5); this.rig.pose(k.line, hx, hy, hz, Math.atan2(dx, dz), -Math.asin(dy / l), 0, l);
    }
    // the odd dry frond scrap or paper cup lid tumbling past on the sea breeze
    if (particles && (this.leafT -= dt) < 0) { this.leafT = 0.5 + this.r(); const a = this.r() * TAU, d = 3 + this.r() * 9; _n[0] = p[0] + Math.cos(a) * d - 3; _n[1] = p[1] + 1.2 + this.r() * 3.5; _n[2] = p[2] + Math.sin(a) * d; particles.burst('leaf', _n, WIND, 1, this.r() < 0.35 ? PAPER : FROND); }
  }
  seen(seen) { if (seen(this.b[0], this.b[2], 80)) return true; for (const f of FLYERS) if (seen(f.x, f.z, 30)) return true; return false; }
  glows(put, t) { const [x, y, z, a] = this.b, s = Math.sin(a), c = Math.cos(a), on = t % 1.6 < 0.2; if (on) put(x, y - BR - 2, z, 0xff3b30, 5); put(x + s * 20.6, y, z + c * 20.6, 0xfff1d2, 2.4); put(x - s * 19 + c * 8, y, z - c * 19 - s * 8, 0x5dff9a, 1.8); put(x - s * 19 - c * 8, y, z - c * 19 + s * 8, 0xff5a4a, 1.8); }
}
const _p = [0, 0, 0], _n = [0, 0, 0], WIND = [2.6, 0.5, 0.5], FROND = { spread: 0.5, size: 1 }, PAPER = { spread: 0.8, size: 0.9, color: 0xf1ead8 };
