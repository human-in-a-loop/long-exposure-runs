// The board: deck with concave and kicks, trucks, wheels, and original artwork painted onto a small canvas.
import { CanvasTexture, NoColorSpace, LinearMipmapLinearFilter } from '../../vendor/three.min.js';
import { Sculpt, FAB, mixHex } from './sculpt.js';

const { sin, cos, PI, abs, sqrt, max } = Math;
export const DECK = { half: 0.107, len: 0.41, top: 0.106, truck: 0.205, wheel: 0.029, wx: 0.079, mid: 0.092 };
export const BD = { deck: 0, truckF: 1, truckB: 2, wheels: 3, count: 7 };
/** Height of the grip above the wheels' contact plane at (x, z). */
export const deckY = (x, z) => { const k = max(0, abs(z) - 0.262) / 0.148; return DECK.top + 0.052 * k ** 1.45 + 0.007 * (x / DECK.half) ** 2 * (1 - k * 0.6); };
/** Half width of the deck at z. */
export const deckW = (z) => { const k = Math.min(1, max(0, abs(z) - 0.265) / (DECK.len - 0.265)); return DECK.half * sqrt(max(0, 1 - k ** 2.7)) * (1 - 0.02 * (abs(z) / DECK.len)); };

const S = (c, m = FAB.RUBBER, uv = 0) => ({ c, m, f: 0, uvMode: uv });
/** Mesh data for a look's board colours. */
export function boardMesh(b) {
  const m = new Sculpt(), only = (i) => () => [[i, 1]], zs = [-0.41, -0.406, -0.394, -0.372, -0.345, -0.312, -0.282, -0.255, -0.17, -0.06, 0.06, 0.17, 0.255, 0.282, 0.312, 0.345, 0.372, 0.394, 0.406, 0.41], cols = [-1, -0.72, -0.3, 0.3, 0.72, 1], T = 0.0155, n = cols.length;
  const grip = S(0xffffff, FAB.CLOTH, 1), art = S(0xffffff, FAB.RUBBER, 2), ply = S(b.ply), wood = S(0xe2b981);
  // cross-section runs over the top left to right, down the edge and back underneath
  const ring = [...cols.map((x) => [x, 0]).reverse(), [-1.012, 0.36], [-1.012, 0.68], ...cols.map((x) => [x, 1]), [1.012, 0.68], [1.012, 0.36]], N = ring.length;
  const at = (i, j, o) => { const [x, d] = ring[(N - j) % N], z = zs[i], w = i === 0 || i === zs.length - 1 ? 0.0 : deckW(z); o[0] = x * w; o[1] = deckY(o[0], z) - d * T; o[2] = z; };
  m.grid({ rows: zs.length, seg: N, at, skin: only(0), ao: false, paint: (i, j) => { const a = (N - j) % N, c = (N - j - 1 + N) % N, da = ring[a][1], dc = ring[c][1]; return da === 0 && dc === 0 ? grip : da === 1 && dc === 1 ? art : da > 0.3 && da < 0.7 && dc > 0.3 && dc < 0.7 ? ply : wood; }, uv: (i, j, st) => { const p = [0, 0, 0]; at(i, j, p); const u = (p[0] / DECK.half + 1) / 2, v = (p[2] / DECK.len + 1) / 2; return st.uvMode === 1 ? [0.505 + u * 0.44, v] : st.uvMode === 2 ? [0.005 + u * 0.49, v] : [0.985, 0.5]; } });
  const metal = S(b.truck, FAB.METAL), wt = S(b.wheel), core = S(0xf6f1e6), hubC = S(mixHex(b.truck, 0x241a30, 0.45), FAB.METAL), uv = () => [0.985, 0.5], add = (p) => { p.uv = uv; return p; };
  for (const s of [1, -1]) {
    const t = s > 0 ? 1 : 2, z = s * DECK.truck, sk = only(t);
    add(m.loft({ seg: 8, sub: 1, keys: [{ p: [0, 0.062, z], rx: 0.026, rz: 0.04, e: 5, c: metal }, { p: [0, 0.092, z], rx: 0.029, rz: 0.043, e: 5 }], capA: 0.002, skin: only(0) }));
    add(m.loft({ seg: 8, sub: 1, fwd: [0, 1, 0], keys: [[-0.056, 0.0105], [-0.04, 0.0125], [0, 0.021], [0.04, 0.0125], [0.056, 0.0105]].map(([x, r]) => ({ p: [x, 0.036 + (r - 0.01) * 0.9, z], rx: r, rz: r * 1.15, c: metal })), capA: 0.001, capB: 0.001, skin: sk }));
    for (const q of [0.019, -0.019]) for (const x of [0.02, -0.02]) add(m.ball({ p: [x, DECK.top + 0.0005, z + q * 1.6], r: [0.0045, 0.002, 0.0045], seg: 5, rows: 2, c: hubC, skin: only(0), ao: false }));
    for (const x of [1, -1]) {
      const id = BD.wheels + (s > 0 ? 0 : 2) + (x > 0 ? 0 : 1), cx = x * DECK.wx, R = DECK.wheel, prof = [[-0.018, 0], [-0.0165, 0.011], [-0.0182, 0.0125], [-0.018, R - 0.007], [-0.012, R], [0.012, R], [0.018, R - 0.007], [0.0182, 0.0125], [0.0165, 0.011], [0.018, 0]];
      add(m.loft({ seg: 14, sub: 1, fwd: [0, 1, 0], keys: prof.map(([d, r], i) => ({ p: [cx + d, R, z], rx: r, rz: r, e: 2, c: i === 0 || i === 8 ? hubC : i === 1 || i === 7 ? core : wt })), paint: (k, th) => (k > 1.5 && k < 6.6 && (k < 2.5 || k > 5.5) && Math.floor(th / PI * 3.5) % 2 ? S(mixHex(b.wheel, 0xffffff, 0.35)) : undefined), skin: only(id) }));
    }
  }
  return m.bake();
}

// ------------------------------------------------------------------ artwork: 256 x 1024 deck graphic, grip next to it, plain white in the corner
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const ART = {
  orbit(x, a, b, c) {
    for (let i = 0; i < 70; i++) { x.fillStyle = i % 5 ? '#fff' : c; x.globalAlpha = 0.5 + (i * 37 % 50) / 100; x.beginPath(); x.arc(i * 97 % 256, i * 211 % 1024, 1.5 + i % 3, 0, 7); x.fill(); } x.globalAlpha = 1;
    x.save(); x.translate(128, 420); x.rotate(-0.42); ring(x, c, 26, Math.PI, 0); x.fillStyle = b; circle(x, 0, 0, 104); x.save(); x.beginPath(); x.arc(0, 0, 104, 0, 7); x.clip(); x.fillStyle = '#ffb48a'; for (const [y, h] of [[-62, 22], [-8, 13], [40, 30]]) { x.beginPath(); x.ellipse(0, y, 140, h, 0.08, 0, 7); x.fill(); } x.fillStyle = 'rgba(43,20,70,.32)'; x.beginPath(); x.arc(48, 34, 130, 0, 7); x.arc(-26, -22, 124, 0, 7, true); x.fill(); x.restore(); ring(x, c, 26, 0, Math.PI); x.restore();
    x.fillStyle = '#25c0b7'; circle(x, 190, 770, 34); x.fillStyle = '#1d948e'; circle(x, 200, 780, 14); x.fillStyle = c; circle(x, 62, 150, 20);
    x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(40, 900); x.quadraticCurveTo(110, 700, 74, 620); x.stroke();
  },
  dots(x, a, b, c) { const R = [40, 26, 54, 18, 34]; for (let r = 0, i = 0; r < 13; r++) for (let q = 0; q < 3; q++, i++) { x.fillStyle = [b, c, '#f6cf5a', '#2a2433'][(i * 7 + r) % 4]; circle(x, 44 + q * 86 + (r & 1) * 42, 42 + r * 80, R[i * 3 % 5]); if (i % 4 === 0) { x.fillStyle = a; circle(x, 44 + q * 86 + (r & 1) * 42, 42 + r * 80, R[i * 3 % 5] * 0.45); } } },
  pins(x, a, b, c) {
    x.fillStyle = '#5c1420'; for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(0, i * 100); x.lineTo(256, i * 100 + 128); x.lineTo(256, i * 100 + 178); x.lineTo(0, i * 100 + 50); x.fill(); }
    const pin = (px, py, r, s) => { x.save(); x.translate(px, py); x.rotate(r); x.scale(s, s); x.fillStyle = b; x.beginPath(); x.moveTo(0, -120); x.bezierCurveTo(34, -120, 34, -78, 20, -48); x.bezierCurveTo(8, -20, 52, 0, 48, 54); x.bezierCurveTo(46, 92, 30, 112, 26, 118); x.lineTo(-26, 118); x.bezierCurveTo(-30, 112, -46, 92, -48, 54); x.bezierCurveTo(-52, 0, -8, -20, -20, -48); x.bezierCurveTo(-34, -78, -34, -120, 0, -120); x.fill(); x.fillStyle = '#cf3b25'; x.fillRect(-20, -52, 40, 9); x.fillRect(-15, -36, 30, 9); x.restore(); };
    pin(70, 250, -0.5, 1.15); pin(186, 330, 0.45, 1.15); pin(128, 175, 0.05, 1.2); x.fillStyle = '#1f9c93'; circle(x, 128, 690, 104); x.fillStyle = '#2fc4b8'; circle(x, 98, 652, 56); x.fillStyle = '#12343a'; for (const [u, v] of [[118, 640], [158, 652], [130, 690]]) circle(x, u, v, 13); x.strokeStyle = c; x.lineWidth = 12; for (const d of [0, 34, 68]) { x.beginPath(); x.moveTo(70 + d * 1.7, 830); x.lineTo(70 + d * 1.7, 960 - abs(34 - d)); x.stroke(); }
  },
  rings(x, a, b, c) { for (let i = 13; i > 0; i--) { x.strokeStyle = i % 3 ? (i % 2 ? b : '#6b4fc0') : c; x.lineWidth = i === 1 ? 24 : 13; x.beginPath(); x.arc(128, 400, i * 42, 0, 7); x.stroke(); } x.fillStyle = c; circle(x, 128, 400, 26); x.fillStyle = a; x.fillRect(0, 846, 256, 14); x.fillRect(0, 880, 256, 8); },
  flames(x, a, b, c) {
    const f = (col, h, p, w) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 1024); for (let i = 0; i <= 4; i++) { const u = i * 64, top = h + (i * 5 + p) % 3 * 120; x.bezierCurveTo(u - 34, top + 300, u - 6 - w, top + 180, u + 14, top); x.bezierCurveTo(u + 26, top + 170, u + 58, top + 220, u + 40, top + 360); } x.lineTo(256, 1024); x.fill(); }; f('#c72b6c', 190, 1, 6); f(b, 330, 2, 4); f(c, 560, 0, 2);
    x.fillStyle = '#fff4e0'; circle(x, 128, 210, 62); x.fillRect(92, 230, 72, 62); x.fillStyle = a; circle(x, 104, 212, 17); circle(x, 152, 212, 17); x.beginPath(); x.moveTo(128, 232); x.lineTo(118, 252); x.lineTo(138, 252); x.fill(); x.fillRect(110, 268, 5, 24); x.fillRect(126, 268, 5, 24); x.fillRect(142, 268, 5, 24); x.fillStyle = '#f3eee6'; circle(x, 128, 136, 30); x.strokeStyle = '#25c0b7'; x.lineWidth = 7; for (const u of [104, 152]) { x.beginPath(); x.arc(u, 212, 25, 0, 7); x.stroke(); }
  },
  mustard(x, a, b, c) { x.strokeStyle = '#b02a1c'; x.lineWidth = 60; zig(x, 10); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = b; x.lineWidth = 40; zig(x, 0); x.strokeStyle = '#ffe07a'; x.lineWidth = 9; zig(x, -9); x.fillStyle = c; for (const [u, v, r] of [[48, 140, 0.4], [204, 470, -0.5], [54, 800, 0.9]]) { x.save(); x.translate(u, v); x.rotate(r); x.fillStyle = '#4f8a3a'; x.beginPath(); x.ellipse(0, 0, 44, 36, 0, 0, 7); x.fill(); x.fillStyle = '#b9d98a'; x.beginPath(); x.ellipse(0, 0, 35, 28, 0, 0, 7); x.fill(); x.fillStyle = '#eaf3c6'; for (let i = 0; i < 6; i++) circle(x, cos(i) * 18, sin(i) * 14, 5); x.restore(); } },
};
const circle = (x, u, v, r) => { x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); };
const ring = (x, c, w, a, b) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.ellipse(0, 0, 168, 40, 0, a, b); x.stroke(); };
const zig = (x, d) => { x.beginPath(); for (let i = 0; i <= 9; i++) x[i ? 'lineTo' : 'moveTo'](i & 1 ? 206 : 50, 40 + i * 105 + d); x.stroke(); };
/** Paint the artwork. Returns null outside a browser. */
export function boardTexture(b) {
  if (typeof document === 'undefined') return null; const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const x = cv.getContext('2d'); if (!x) return null;
  x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 1024); x.save(); x.beginPath(); x.rect(0, 0, 256, 1024); x.clip(); x.fillStyle = hex(b.a); x.fillRect(0, 0, 256, 1024); (ART[b.art] || ART.rings)(x, hex(b.a), hex(b.b), hex(b.c)); x.restore();
  x.fillStyle = '#35313c'; x.fillRect(256, 0, 232, 1024); for (let i = 0; i < 2600; i++) { x.fillStyle = i & 1 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.22)'; x.fillRect(256 + i * 7919 % 230, i * 104729 % 1024, 2, 2); } x.fillStyle = hex(b.b); x.fillRect(256, 300, 232, 9); x.fillStyle = hex(b.wheel); x.fillRect(256, 316, 232, 5);
  const t = new CanvasTexture(cv); t.colorSpace = NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
