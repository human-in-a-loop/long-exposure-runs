// The cloth of the holiday shirt: a small repeat of trees, candy canes, presents and holly, drawn when the game starts.
import { CanvasTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from '../../vendor/three.min.js';

/** Metres of cloth one repeat covers. */
export const REPEAT = 0.4;
const RED = '#bd0f16', GREEN = '#0f4f40', LEAF = '#1d6b4c', CREAM = '#fbf1df', OLIVE = '#5c6b33', INK = '#4a1420', GOLD = '#e8bd62';

const poly = (x, pts) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); };
/** A fir in four ragged tiers, about 100 high, standing at the origin. */
function tree(x, c, trunk, dots) {
  x.fillStyle = trunk; x.fillRect(-5, -12, 10, 14); x.fillStyle = c; const L = [[-10, 36], [-34, 30], [-56, 23], [-76, 15]], left = [], right = [];
  for (const [y, w] of L) { left.push([-w, y], [-w * 0.72, y - 4], [-w * 0.42, y - 22]); right.push([w, y], [w * 0.72, y - 4], [w * 0.42, y - 22]); } poly(x, [...left, [0, -108], ...right.reverse()]); x.fill();
  if (dots) { x.fillStyle = dots; for (const [a, b] of [[-16, -18], [10, -20], [-4, -38], [15, -42], [-9, -60], [4, -78]]) { x.beginPath(); x.arc(a, b, 2.6, 0, 7); x.fill(); } }
}
function cane(x) {
  const path = () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -46); x.arc(13, -46, 13, Math.PI, Math.PI * 1.95); }; x.lineCap = 'round'; x.strokeStyle = INK; x.lineWidth = 11; path(); x.stroke(); x.strokeStyle = CREAM; x.lineWidth = 8; path(); x.stroke(); x.lineCap = 'butt'; x.strokeStyle = LEAF; x.setLineDash([5, 7]); path(); x.stroke(); x.setLineDash([]);
}
function present(x, c, band) {
  x.fillStyle = c; x.fillRect(-21, -34, 42, 34); x.fillStyle = band; x.fillRect(-4, -34, 8, 34); x.fillRect(-21, -21, 42, 6); x.strokeStyle = band; x.lineWidth = 4.5; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 9, -40, 9, 5, s * 0.5, 0, 7); x.stroke(); }
}
function holly(x) {
  for (const a of [-1.05, 0.25]) { x.save(); x.rotate(a); x.fillStyle = GREEN; x.beginPath(); x.moveTo(0, 0); for (const [px, py] of [[9, -9], [6, -15], [13, -22], [7, -29], [9, -36], [0, -46], [-9, -36], [-7, -29], [-13, -22], [-6, -15], [-9, -9]]) x.lineTo(px, py); x.closePath(); x.fill(); x.strokeStyle = LEAF; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -4); x.lineTo(0, -38); x.stroke(); x.restore(); }
  x.fillStyle = CREAM; for (const [a, b] of [[-3, 5], [7, 3], [2, -5]]) { x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); }
}
function sprig(x) { x.strokeStyle = OLIVE; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(6, -30, 0, -60); for (let i = 1; i < 8; i++) for (const s of [-1, 1]) { x.moveTo(3, -i * 7); x.lineTo(3 + s * (18 - i), -i * 7 - 12); } x.stroke(); }
function garland(x) { x.strokeStyle = INK; x.lineWidth = 2.4; x.beginPath(); for (let i = 0; i <= 70; i++) { const t = i / 70, a = t * Math.PI * 12, px = t * 120 - Math.sin(a) * 7, py = Math.cos(a) * 7 - Math.sin(t * Math.PI) * 14; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); }
function flake(x) { x.strokeStyle = CREAM; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; x.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); x.lineTo(-Math.cos(a) * 9, -Math.sin(a) * 9); } x.stroke(); }

const N = 512;
/** what, across, down, turned by (degrees), size */
const LAYOUT = [
  ['green', 70, 132, -4, 0.95], ['white', 196, 104, 68, 0.98], ['green', 318, 150, 8, 0.86], ['white', 430, 196, -58, 1], ['green', 128, 330, 6, 0.9], ['white', 262, 330, 172, 0.98], ['green', 402, 388, -6, 1], ['white', 52, 470, 96, 0.95], ['green', 246, 494, 3, 0.82],
  ['cane', 134, 208, 38, 0.72], ['cane', 372, 92, -30, 0.72], ['cane', 484, 330, 52, 0.72], ['cane', 196, 424, -42, 0.72], ['cane', 344, 506, 34, 0.7],
  ['box', 262, 58, 6, 0.86], ['box', 30, 268, -8, 0.86], ['box', 334, 262, 4, 0.86], ['box', 154, 506, -6, 0.8], ['gift', 476, 66, 14, 0.8], ['gift', 208, 246, -12, 0.8], ['gift', 322, 420, 10, 0.8], ['gift', 474, 456, -10, 0.78],
  ['holly', 136, 40, 20, 0.8], ['holly', 402, 292, -30, 0.8], ['holly', 82, 398, 70, 0.76], ['sprig', 20, 60, 60, 0.8], ['sprig', 250, 196, -70, 0.76], ['sprig', 500, 238, 24, 0.7], ['sprig', 200, 372, 110, 0.7], ['sprig', 418, 494, 80, 0.72],
  ['curl', 316, 26, 12, 0.72], ['curl', 34, 196, -14, 0.72], ['curl', 300, 208, 10, 0.72], ['curl', 292, 454, -12, 0.68], ['flake', 392, 24, 0, 1], ['flake', 168, 156, 0, 1], ['flake', 372, 220, 0, 1], ['flake', 20, 340, 0, 1], ['flake', 450, 282, 0, 0.9], ['flake', 270, 400, 0, 0.9], ['flake', 110, 260, 0, 0.9],
];
const DRAW = { green: (x) => tree(x, GREEN, INK, GOLD), white: (x) => tree(x, CREAM, OLIVE), cane, box: (x) => present(x, GREEN, GOLD), gift: (x) => present(x, CREAM, LEAF), holly, sprig, curl: garland, flake };

export function paint(x, n = N) {
  x.fillStyle = RED; x.fillRect(0, 0, n, n); x.scale(n / N, n / N); for (const [what, px, py, deg, size] of LAYOUT) for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (Math.abs(px + dx - N / 2) > N * 0.75 || Math.abs(py + dy - N / 2) > N * 0.75) continue; x.save(); x.translate(px + dx, py + dy); x.rotate(deg * Math.PI / 180); x.scale(size, size); DRAW[what](x); x.restore(); }
}
let made;
export function printTexture() {
  if (made !== undefined || typeof document === 'undefined') return made ?? null; const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); if (!x) return made = null; paint(x);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; t.colorSpace = NoColorSpace; return made = t;
}
