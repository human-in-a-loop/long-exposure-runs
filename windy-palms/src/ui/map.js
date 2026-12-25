// The city map: a poster drawn once from the same numbers the city is built from.
import { ROADS, BLOCKS, PLOTS, EL, RIBBONS, DOME, LETTERS, PIER, WHEEL, DAM, RIVER, BEACH, CITY, BOUNDS, SOUTH, hillY } from '../world/layout.js';

const [X0, Z0, X1, Z1] = BOUNDS, W = X1 - X0, H = Z1 - Z0;
export const ASPECT = W / H;
/** World position to percent of the map's width and height. */
export const toMap = (x, z) => [Math.min(98, Math.max(2, (x - X0) / W * 100)), Math.min(98.5, Math.max(1.5, (z - Z0) / H * 100))];
/** Nudges crowded pins apart so every number can be read and tapped. Percent in, percent out; `gap` is in percent of the width. */
export function spread(pts, gap) {
  const out = pts.map(([x, y]) => [x, y / ASPECT]);
  for (let n = 0; n < 40; n++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) {
      const a = out[i], b = out[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d >= gap - 0.01) continue;
      const ux = d ? (a[0] - b[0]) / d : 1, uy = d ? (a[1] - b[1]) / d : 0, k = (gap - d) / 2; a[0] += ux * k; a[1] += uy * k; b[0] -= ux * k; b[1] -= uy * k; moved = true;
    }
    for (const q of out) { q[0] = Math.min(96, Math.max(4, q[0])); q[1] = Math.min(97 / ASPECT, Math.max(3 / ASPECT, q[1])); }
    if (!moved) break;
  }
  return out.map(([x, y]) => [x, y * ASPECT]);
}

const C = { lake: '#1f9e9b', deep: '#167f82', sand: '#f3d79a', land: '#efe6d2', block: '#dccfb6', roof: '#c9b99c', road: '#fffaf0', ink: '#26222e', pink: '#ff4f8b', mustard: '#f2ac2e', coral: '#ee8468', ditch: '#b9b3bd', green: '#8fae5a' };
const BANDS = [[236, 212, 158], [236, 198, 134], [236, 182, 114], [234, 164, 100], [230, 146, 94], [224, 128, 94], [214, 112, 98], [200, 98, 104]];

/** Hill colours in steps like a contour map, shaded from the north-west. */
function hills() {
  const S = 14, nx = Math.ceil(W / S) + 2, nz = Math.ceil(H / S) + 2, G = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) G[j * nx + i] = hillY(X0 + i * S, Z0 + j * S);
  const q = 2, w = Math.round(W / q), h = Math.round(H / q), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  const at = (x, y) => { const i = Math.min(nx - 2, x | 0), j = Math.min(nz - 2, y | 0), u = x - i, v = y - j, k = j * nx + i; return (G[k] * (1 - u) + G[k + 1] * u) * (1 - v) + (G[k + nx] * (1 - u) + G[k + nx + 1] * u) * v; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const wx = X0 + x * q, wz = Z0 + y * q; if (wx > CITY.x0 && wx < CITY.x1 && wz > CITY.z0) continue; const gx = x * q / S, gz = y * q / S, e = at(gx, gz); if (e < 0.4) continue;
    const b = BANDS[Math.min(BANDS.length - 1, (e / 15) | 0)], s = 1 + Math.max(-0.22, Math.min(0.16, (at(Math.min(nx - 2, gx + 0.7), Math.min(nz - 2, gz + 0.7)) - e) * 0.02)), line = e % 15 < 0.9 ? 0.9 : 1, k = (y * w + x) * 4; D[k] = b[0] * s * line; D[k + 1] = b[1] * s * line; D[k + 2] = b[2] * s * line; D[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}

export function drawMap(k = 1.3) {
  const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k); const g = cv.getContext('2d'); g.scale(k, k); g.translate(-X0, -Z0); g.lineJoin = g.lineCap = 'round';
  const rect = (x0, z0, x1, z1, c, r = 0) => { g.fillStyle = c; g.beginPath(); if (r && g.roundRect) g.roundRect(x0, z0, x1 - x0, z1 - z0, r); else g.rect(x0, z0, x1 - x0, z1 - z0); g.fill(); };
  const line = (pts, w, c, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.setLineDash([]); };
  const label = (t, x, z, size, c, { rot = 0, font = 'Bungee', halo = null, gap = 0 } = {}) => { g.save(); g.translate(x, z); g.rotate(rot); g.font = `${font === 'Bungee' ? 400 : 700} ${size}px ${font}, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = `${gap}px`; if (halo) { g.strokeStyle = halo; g.lineWidth = size * 0.36; g.strokeText(t, 0, 0); } g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); };

  rect(X0, Z0, X1, Z1, C.lake); g.drawImage(hills(), X0, Z0, W, H);
  // lake: a few lazy waves, then the sand
  rect(X0, CITY.z0, BEACH.x0 + 34, Z1, C.lake); for (let i = 0; i < 26; i++) { const x = X0 + 8 + (i * 47) % 60, z = Z0 + 130 + i * 34; if (z > CITY.z0 + 6) line([[x, z], [x + 5, z - 3], [x + 10, z], [x + 15, z - 3], [x + 20, z]], 2, C.deep); }
  g.fillStyle = C.sand; g.beginPath(); g.moveTo(BEACH.x1, CITY.z0); for (let z = CITY.z0; z <= BEACH.z1; z += 12) g.lineTo(-366 + Math.sin(z * 0.03) * 7 + Math.sin(z * 0.011) * 9, z); g.lineTo(BEACH.x1, BEACH.z1); g.fill();
  rect(-303, CITY.z0, CITY.x1, CITY.z1, C.land); rect(SOUTH.x0 + 60, SOUTH.z0, X1, Z1, C.land); rect(CITY.x1 - 1, 200, X1, SOUTH.z0, 'rgba(0,0,0,0)');
  // blocks, with a hint of roofs
  for (const b of BLOCKS) { rect(b.x0 + 1, b.z0 + 1, b.x1 - 1, b.z1 - 1, C.block, 4); const n = Math.round((b.x1 - b.x0) / 30); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const w = (b.x1 - b.x0 - 10) / n, d = (b.z1 - b.z0 - 10) / 2, q = ((i * 7 + j * 13 + b.x0 + b.z0) % 5 + 5) % 5; rect(b.x0 + 6 + i * w, b.z0 + 6 + j * d, b.x0 + 4 + (i + 1) * w - q, b.z0 + 4 + (j + 1) * d - (q * 3) % 7, C.roof, 2); } }
  // river and the Ditch
  rect(RIVER.x0 - 70, RIVER.z0, RIVER.x1, RIVER.z1, C.block); rect(RIVER.x0 - 70, RIVER.z0 + RIVER.walkW, RIVER.x1 - 2, RIVER.z1 - RIVER.walkW, C.lake, 3); const d = PLOTS.ditch; rect(d.x0 - 20, d.z0 + 5, d.x1, d.z1 - 5, C.ditch, 6); rect(d.x0 - 20, d.z0 + 30, d.x1, d.z1 - 30, '#a39cab'); line([[d.x0, 337], [d.x1, 337]], 4, C.lake);
  g.fillStyle = C.ditch; g.beginPath(); g.moveTo(DAM.footX - 2, d.z0 + 8); g.lineTo(DAM.crestX, DAM.z0); g.lineTo(DAM.crestX, DAM.z1); g.lineTo(DAM.footX - 2, d.z1 - 8); g.fill(); rect(DAM.crestX, DAM.z0 - 12, DAM.crestX + 8, DAM.z1 + 12, C.ink); g.fillStyle = C.lake; g.beginPath(); g.ellipse(DAM.crestX + 46, 337, 40, 44, 0, 0, 7); g.fill();
  // roads: ink edge, then paper
  const seg = (r) => (r.axis === 'z' ? [[r.c, r.a], [r.c, r.b]] : [[r.a, r.c], [r.b, r.c]]); for (const r of ROADS) line(seg(r), 14, '#b7a98f'); for (const r of ROADS) line(seg(r), 11, C.road);
  const j = ROADS.find((r) => r.jump); if (j) { rect(j.c - 9, -9, j.c + 9, 9, C.lake); line([[j.c - 8, -9], [j.c + 8, -9]], 3, C.pink); line([[j.c - 8, 9], [j.c + 8, 9]], 3, C.pink); }
  for (const [id, r] of Object.entries(RIBBONS)) { const p = r.pts.map((q) => [q[0], q[2]]); line(p, id === 'connector' ? 9 : 15, C.ink); line(p, id === 'connector' ? 5 : 10, id === 'serpent' ? '#d9483a' : id === 'gravity' ? C.pink : C.road); }
  // parks
  const tone = [C.coral, C.mustard, '#f58fb4', '#7fd3c6']; Object.entries(PLOTS).filter(([n]) => n !== 'ditch').forEach(([, p], i) => { rect(p.x0 + 2, p.z0 + 2, p.x1 - 2, p.z1 - 2, C.ink, 7); rect(p.x0 + 5, p.z0 + 5, p.x1 - 5, p.z1 - 5, tone[i % 4], 5); });
  // pier, wheel, observatory, the letters
  rect(PIER.x0, PIER.z0, PIER.x1, PIER.z1, '#a9825c'); for (let x = PIER.x0 + 6; x < PIER.x1; x += 8) line([[x, PIER.z0 + 2], [x, PIER.z1 - 2]], 1, '#80603f'); g.lineWidth = 4; g.strokeStyle = C.pink; g.beginPath(); g.arc(WHEEL.x, WHEEL.z, 13, 0, 7); g.stroke(); g.fillStyle = C.road; g.beginPath(); g.arc(WHEEL.x, WHEEL.z, 4, 0, 7); g.fill();
  g.fillStyle = C.ink; g.beginPath(); g.arc(DOME.x, DOME.z, 25, 0, 7); g.fill(); g.fillStyle = C.lake; g.beginPath(); g.arc(DOME.x, DOME.z, 20, 0, 7); g.fill(); g.fillStyle = C.road; g.beginPath(); g.arc(DOME.x, DOME.z, 20, -0.5, 0.9); g.lineTo(DOME.x, DOME.z); g.fill();
  label(LETTERS.text, (LETTERS.x0 + LETTERS.x1) / 2 + 50, LETTERS.z + 26, 21, C.road, { halo: C.ink });
  // the elevated railway, sleepers and all
  const E = [...EL.pts, EL.pts[0]].map((p) => [p[0], p[2]]); line(E, 8, C.ink); line(E, 4, '#fff', [2, 5]); for (const s of EL.stations) rect(s.x - (Math.abs(s.z) > 100 ? 14 : 7), s.z - (Math.abs(s.z) > 100 ? 7 : 14), s.x + (Math.abs(s.z) > 100 ? 14 : 7), s.z + (Math.abs(s.z) > 100 ? 7 : 14), C.ink, 4);
  // it is an island: sea all the way round, with a rim of sand
  const shore = [], inset = (t, k) => 13 + Math.sin(t * 0.043 + k) * 6 + Math.sin(t * 0.017 + k * 3) * 4;
  for (let x = X0; x < X1; x += 14) shore.push([x, Z0 + inset(x, 1)]); for (let z = Z0; z < Z1; z += 14) shore.push([X1 - inset(z, 2), z]); for (let x = X1; x > X0; x -= 14) shore.push([x, Z1 - inset(x, 3)]); for (let z = Z1; z > Z0; z -= 14) shore.push([X0 + inset(z, 4), z]);
  g.fillStyle = C.lake; g.beginPath(); g.rect(X0, Z0, W, H); shore.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill('evenodd'); line([...shore, shore[0]], 7, C.sand);
  label('Lake Pacifigan', -400, 150, 31, '#c9f0ea', { rot: -Math.PI / 2, gap: 2 }); label('The Ditch', -190, 338, 25, C.ink, { halo: '#cfc9d4' }); label('Halsted Hills', 160, -530, 27, C.ink);
  return cv;
}
