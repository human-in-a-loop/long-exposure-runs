// The city map: a poster drawn once from the same numbers the city is built from.
import { PLACES } from '../packs/registry.js';
import { LANDS } from '../packs/lands.js';
import { ROADS, BLOCKS, PLOTS, EL, RIBBONS, DOME, LETTERS, PIER, WHEEL, DAM, RIVER, BEACH, CITY, BOUNDS, SOUTH, hillY } from '../world/layout.js';
import { FIELDS } from '../world/spud.js';
import { LINES, TRACKS } from '../world/rail.js';
import { WALK, CRATER } from '../world/farsea.js';
import { REACHES, reachX } from '../world/reaches.js';
import { MAPBOX, DOCK, CAVE, ISLES, isleRadius, beyond, shoreAt, seabed } from '../world/isle.js';
import { LAYERS, BRINE, CRACK } from '../world/seafloor.js';
import { DRAKE } from '../world/seas.js';
import { STREAM } from '../world/stream.js';

const [X0, Z0, X1, Z1] = MAPBOX, W = X1 - X0, H = Z1 - Z0;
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
    const wx = X0 + x * q, wz = Z0 + y * q; if (wx > CITY.x0 && wx < CITY.x1 && wz > CITY.z0 || wx < -300 || wz < BOUNDS[1] || wx > BOUNDS[2] || wz > BOUNDS[3]) continue; const gx = x * q / S, gz = y * q / S, e = at(gx, gz); if (e < 0.4) continue;
    const b = BANDS[Math.min(BANDS.length - 1, (e / 15) | 0)], s = 1 + Math.max(-0.22, Math.min(0.16, (at(Math.min(nx - 2, gx + 0.7), Math.min(nz - 2, gz + 0.7)) - e) * 0.02)), line = e % 15 < 0.9 ? 0.9 : 1, k = (y * w + x) * 4; D[k] = b[0] * s * line; D[k + 1] = b[1] * s * line; D[k + 2] = b[2] * s * line; D[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}

export function drawMap(k = 1.3) {
  const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k); const g = cv.getContext('2d'); g.scale(k, k); g.translate(-X0, -Z0); g.lineJoin = g.lineCap = 'round';
  const rect = (x0, z0, x1, z1, c, r = 0) => { g.fillStyle = c; g.beginPath(); if (r && g.roundRect) g.roundRect(x0, z0, x1 - x0, z1 - z0, r); else g.rect(x0, z0, x1 - x0, z1 - z0); g.fill(); };
  const line = (pts, w, c, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.setLineDash([]); };
  const label = (t, x, z, size, c, { rot = 0, font = 'Bungee', halo = null, gap = 0 } = {}) => { g.save(); g.translate(x, z); g.rotate(rot); g.font = `${font === 'Bungee' ? 400 : 700} ${size}px ${font}, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = `${gap}px`; if (halo) { g.strokeStyle = halo; g.lineWidth = size * 0.36; g.strokeText(t, 0, 0); } g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); };

  // the sea, a few lazy waves, then the island standing in it with a rim of sand
  const coast = Array.from({ length: 180 }, (_, i) => shoreAt(i / 180 * Math.PI * 2)), outline = (c) => { g.fillStyle = c; g.beginPath(); coast.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  rect(X0, Z0, X1, Z1, C.lake); for (let i = 0; i < 150; i++) { const x = X0 + 10 + (i * 379) % (W - 40), z = Z0 + 14 + (i * 593) % (H - 24); if (beyond(x, z) > 34 && beyond(x + 26, z) > 34) line([[x, z], [x + 6, z - 3.5], [x + 12, z], [x + 18, z - 3.5], [x + 24, z]], 2.4, C.deep); }
  line([...coast, coast[0]], 30, '#5cc4b4'); line([...coast, coast[0]], 13, C.sand); outline(C.sand); g.save(); g.translate(30, -40); g.scale(0.94, 0.94); g.translate(-30, 40); outline('#d9b271'); g.restore();
  g.drawImage(hills(), X0, Z0, W, H); g.fillStyle = C.sand; g.fillRect(-376, CITY.z0, 76, BEACH.z1 - CITY.z0);
  rect(-303, CITY.z0, CITY.x1, CITY.z1, C.land); rect(SOUTH.x0 + 60, SOUTH.z0, BOUNDS[2], BOUNDS[3], C.land);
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
  // the dock with its boats, and where the squid's cave is
  rect(DOCK.x0, DOCK.z - 4, DOCK.x1, DOCK.z + 4, '#8a6242'); for (const [dx, dz] of [[20, -13], [52, 13], [84, -13]]) { g.fillStyle = C.road; g.beginPath(); g.ellipse(DOCK.x0 + dx, DOCK.z + dz, 10, 4.5, 0, 0, 7); g.fill(); }
  byRail(g, 9);
  g.fillStyle = 'rgba(16,44,70,.75)'; g.beginPath(); g.arc(CAVE.x, CAVE.z, 30, 0, 7); g.fill(); label('?', CAVE.x, CAVE.z + 1, 34, '#8ff0ff');
  label('Lake Pacifigan', -520, 40, 31, '#c9f0ea', { rot: -Math.PI / 2, gap: 2 }); label('The Ditch', -190, 338, 25, C.ink, { halo: '#cfc9d4' }); label('Halsted Hills', 160, -530, 27, C.ink);
  return cv;
}

/**
 * The boardwalk and the two train lines, on either map. w: how wide to draw a line, in metres of ground.
 * Solid over the sea, dashed where they run under it.
 */
function byRail(g, w) {
  const dot = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  g.strokeStyle = '#a9825c'; g.lineWidth = w * 0.8; g.beginPath(); g.moveTo(WALK.x0, WALK.z); g.lineTo(CHART[0], WALK.z); g.stroke();
  LINES.forEach((L, i) => {
    g.strokeStyle = L.id === 'blue' ? '#1877c9' : '#d4213c'; g.lineWidth = w;
    for (const under of [false, true]) {
      g.setLineDash(under ? [w * 2, w * 1.6] : []); g.beginPath(); let on = false;
      for (const q of TRACKS[i].pts) { if ((q.y < -4) !== under) { on = false; continue; } if (on) g.lineTo(q.x, q.z); else g.moveTo(q.x, q.z); on = true; }
      g.stroke();
    }
    g.setLineDash([]); for (const st of L.stations) { dot(st.at[0], st.at[1], w * 1.15, C.ink); dot(st.at[0], st.at[1], w * 0.75, '#fff4e2'); }
  });
}

/** The wider chart: the city's island and the four round it. */
const CHART = [-2900, -4500, 4400, 3650], GROWN = 1.95;      // how much bigger the sheet is than when the lettering was sized
export const CHART_ASPECT = (CHART[2] - CHART[0]) / (CHART[3] - CHART[1]);
export const toChart = (x, z) => [Math.min(97, Math.max(3, (x - CHART[0]) / (CHART[2] - CHART[0]) * 100)), Math.min(97, Math.max(3, (z - CHART[1]) / (CHART[3] - CHART[1]) * 100))];
/** Is this on the city map, or away across the water? */
export const inCity = (x, z) => x > MAPBOX[0] && x < MAPBOX[2] && z > MAPBOX[1] && z < MAPBOX[3];
const LOOK = { spud: ['#8fb055', '#8a5c38'], north: ['#8fae5e', '#c9b23c'], falls: ['#3f9446', '#1f6b3a'], frost: ['#eef4ff', '#9fb4d0'], moss: ['#4f8a3c', '#2f5c2c'], ember: ['#4a3c40', '#ff7a2a'], mesa: ['#c9744a', '#e8b877'], shell: ['#8aa84a', '#3f6a30'], glim: ['#584a7a', '#59f0d8'], bones: ['#e2d3ac', '#fff6e0'] };
export function drawChart(k = 0.22, { bare = false } = {}) {                  // bare: land only, no sea and no names
  const [x0, z0, x1, z1] = CHART, cv = document.createElement('canvas'); cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((z1 - z0) * k);
  const g = cv.getContext('2d'); g.scale(k, k); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
  if (!bare) { g.fillStyle = C.lake; g.fillRect(x0, z0, x1 - x0, z1 - z0); }
  const ring = (pts, fill, rim, w) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.strokeStyle = rim; g.lineWidth = w; g.stroke(); g.fillStyle = fill; g.fill(); };
  const disc = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  g.fillStyle = C.deep; g.fillRect(DRAKE.x0, DRAKE.z0, DRAKE.x1 - DRAKE.x0, DRAKE.z1 - DRAKE.z0); g.strokeStyle = 'rgba(233,246,255,.55)'; g.lineWidth = 14; for (let j = 0; j < 5; j++) { g.beginPath(); for (let x = DRAKE.x0; x <= DRAKE.x1; x += 60) { const z = DRAKE.z0 + 70 + j * 118 + Math.sin(x / 95 + j * 2) * 24; if (x === DRAKE.x0) g.moveTo(x, z); else g.lineTo(x, z); } g.stroke(); }
  ring(Array.from({ length: 140 }, (_, i) => shoreAt(i / 140 * Math.PI * 2)), C.land, '#5cc4b4', 80);
  g.fillStyle = C.block; g.fillRect(-300, CITY.z0, CITY.x1 + 300, BOUNDS[3] - CITY.z0); g.fillStyle = C.road; for (const r of ROADS) { const [ax, az, bx, bz] = r.axis === 'z' ? [r.c, r.a, r.c, r.b] : [r.a, r.c, r.b, r.c]; g.strokeStyle = C.road; g.lineWidth = 14; g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke(); }
  for (const I of ISLES) {
    const [fill, inner] = LOOK[I.id]; ring(Array.from({ length: 90 }, (_, i) => { const a = i / 90 * Math.PI * 2, r = isleRadius(I, a); return [I.x + Math.cos(a) * r, I.z + Math.sin(a) * r]; }), fill, C.sand, 55);
    if (I.id === 'frost') { disc(I.x, I.z - 40, 95, inner); disc(I.x, I.z - 40, 42, '#fff'); }
    else if (I.id === 'falls') { disc(I.x + 10, I.z - 130, 120, inner); disc(I.x - 150, I.z - 40, 70, inner); g.strokeStyle = '#8fe4ff'; g.lineWidth = 22; g.beginPath(); STREAM.forEach((q, i) => (i ? g.lineTo(q.x, q.z) : g.moveTo(q.x, q.z))); g.stroke(); for (const q of STREAM) if (q.name) disc(q.x, q.z, q.hw * 1.2, '#8fe4ff'); }
    else if (I.id === 'ember') { disc(I.x, I.z, 62, '#2b2428'); disc(I.x, I.z, 30, inner); }
    else if (I.id === 'moss') { for (let i = 0; i < 26; i++) disc(I.x + Math.cos(i * 2.4) * (30 + i * 6), I.z + Math.sin(i * 2.4) * (30 + i * 6), 24, inner); }
    else if (I.id === 'shell') { g.fillStyle = inner; g.beginPath(); g.ellipse(I.x, I.z, 64, 76, 0, 0, 7); g.fill(); disc(I.x + 96, I.z, 15, fill); for (const [dx, dz] of [[52, 72], [52, -72], [-50, 72], [-50, -72]]) disc(I.x + dx, I.z + dz, 17, fill); }
    else if (I.id === 'north') { g.fillStyle = inner; g.fillRect(I.x - 210, I.z - 262, 420, 190); g.fillStyle = '#d9c3a0'; g.fillRect(I.x - 150, I.z - 40, 300, 270); g.fillStyle = '#7d5a4a'; for (const [dx, dz] of [[-116, 14], [-58, 12], [34, 12], [112, 12], [-118, 70], [118, 72], [-118, 148], [118, 148]]) g.fillRect(I.x + dx - 18, I.z + dz - 12, 36, 24); g.fillStyle = '#0057b7'; g.fillRect(I.x - 46, I.z + 60, 92, 30); g.fillStyle = '#ffd700'; g.fillRect(I.x - 46, I.z + 90, 92, 30); }
    else if (I.id === 'spud') { g.fillStyle = inner; for (const [fx0, fz0, fx1, fz1] of FIELDS) g.fillRect(I.x + fx0, I.z + fz0, fx1 - fx0, fz1 - fz0); g.fillStyle = '#b0382c'; g.fillRect(I.x + 40, I.z - 62, 30, 34); disc(I.x - 92, I.z - 76, 16, '#e0b878'); }
    else if (I.id === 'glim') { disc(I.x, I.z, 26, '#332e54'); for (const [dx, dz] of [[-48, -40], [52, -44], [-58, 34], [20, 62], [-6, -66], [0, 0]]) disc(I.x + dx, I.z + dz, 11, inner); }
    else if (I.id === 'bones') { g.strokeStyle = inner; g.lineWidth = 9; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(I.x - 46 + i * 10, I.z - 40); g.lineTo(I.x - 46 + i * 10, I.z - 16); g.stroke(); } disc(I.x + 58, I.z - 28, 11, inner); g.strokeStyle = '#8a6a48'; g.lineWidth = 12; g.beginPath(); g.moveTo(I.x - 52, I.z + 32); g.lineTo(I.x + 48, I.z + 32); g.stroke(); }
    else { for (const [dx, dz, r] of [[40, -50, 40], [-60, -100, 26], [122, 42, 22], [-20, 128, 17], [92, -122, 14]]) disc(I.x + dx, I.z + dz, r, '#8f3f2e'); g.strokeStyle = inner; g.lineWidth = 18; g.beginPath(); g.moveTo(I.x - 34, I.z + 5); g.quadraticCurveTo(I.x - 70, I.z + 80, I.x + 20, I.z + 95); g.quadraticCurveTo(I.x + 40, I.z + 150, I.x - 22, I.z + 186); g.stroke(); }
  }
  // the add-on places: islands in their own colours, the realms in the sky as clouds
  for (const P of PLACES) {
    if (P.kind === 'island') { const S = LANDS.find((l) => l.id === P.id), [fill, inner] = P.look || ['#8aa84a', '#3f6a30']; ring(Array.from({ length: 90 }, (_, i) => { const a = i / 90 * Math.PI * 2, r = isleRadius(S, a); return [S.x + Math.cos(a) * r, S.z + Math.sin(a) * r]; }), fill, C.sand, 55); if (P.chart) P.chart(g, S, disc, inner); else disc(S.x, S.z, S.r * 0.34, inner); }
    else if (P.kind === 'sky') { for (const [dx, dz, r] of [[0, 0, 0.62], [-0.55, 0.14, 0.44], [0.55, 0.1, 0.46], [0.16, -0.32, 0.4]]) disc(P.x + dx * P.r, P.z + dz * P.r, r * P.r, 'rgba(255,255,255,.82)'); }
  }
  byRail(g, 60);
  g.fillStyle = 'rgba(16,44,70,.75)'; g.beginPath(); g.arc(CAVE.x, CAVE.z, 70, 0, 7); g.fill();
  const label = (t, x, z, size, c, font = 'Bungee') => { g.font = `${font === 'Bungee' ? 400 : 700} ${size}px ${font}, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * 0.28; g.strokeStyle = C.ink; g.strokeText(t, x, z); g.fillStyle = c; g.fillText(t, x, z); };
  if (bare) return cv;
  label('?', CAVE.x, CAVE.z + 2, 100, '#8ff0ff'); label('Windy Palms', 30, 700, 130 * GROWN, C.road); ['20 MILES', 'THIS WAY'].forEach((t, i) => label(t, CHART[0] + 470, WALK.z + 170 + i * 170, 80 * GROWN, '#ffe9b8', 'Barlow Condensed')); label('THE DRAKE PASSAGE', (DRAKE.x0 + DRAKE.x1) / 2, (DRAKE.z0 + DRAKE.z1) / 2, 130 * GROWN, '#e9f6ff');
  // the names sit low enough to clear the numbered pin that stands on each island
  // (these two go above instead, where a neighbour's pin would cover them)
  const ABOVE = { moss: 920, falls: 640, mesa: 900, shell: -660 }, BESIDE = { ember: 1350 };
  for (const I of ISLES) { const z = BESIDE[I.id] ? I.z : ABOVE[I.id] ? I.z - ABOVE[I.id] : I.z + Math.max(I.r * 1.12, 540); const size = (I.tribe ? 138 : 118) * GROWN, half = I.name.length * size * 0.38 + 60, x = Math.min(CHART[2] - half, Math.max(CHART[0] + half, I.x + (BESIDE[I.id] || 0)));      // never off the edge
    label(I.name, x, z, size, C.road); if (I.tribe) label(I.tribe, x, z + 124 * GROWN, 92 * GROWN, '#ffe9b8', 'Barlow Condensed'); }
  for (const P of PLACES) { if (P.kind === 'deep') continue; const S = P.kind === 'island' ? LANDS.find((l) => l.id === P.id) : P, size = 110 * GROWN, half = P.name.length * size * 0.38 + 60, x = Math.min(CHART[2] - half, Math.max(CHART[0] + half, S.x + (P.labelDx || 0))), z = P.labelAbove ? S.z - P.labelAbove : S.z + Math.max(S.r * 1.12, 500);
    label(P.name, x, z, size, P.kind === 'sky' ? '#e6f4ff' : C.road); if (P.kind === 'sky') label('IN THE SKY', x, z + 110 * GROWN, 80 * GROWN, '#cfe8ff', 'Barlow Condensed'); }
  return cv;
}

// ------------------------------------------------------------------ the Long Walk, all of it, at one scale
/** From past the crater at the far end to the east edge of the chart: twenty miles with the town and islands beside it. */
const LONG = [CRATER.x - CRATER.outer - 320, CHART[1], CHART[2], CHART[3]];
export const LONG_ASPECT = (LONG[2] - LONG[0]) / (LONG[3] - LONG[1]);
export const toLong = (x, z) => [Math.min(99, Math.max(1, (x - LONG[0]) / (LONG[2] - LONG[0]) * 100)), Math.min(97, Math.max(3, (z - LONG[1]) / (LONG[3] - LONG[1]) * 100))];
/** Where the ruler lies, south of everything on the walk. */
export const RULER_Z = 3150;

/** What each stretch is drawn with on the long map. s: half its size in metres. */
const MOTIFS = {
  clams(g, x, z, s) { g.fillStyle = '#fffaf0'; g.strokeStyle = '#a8703f'; g.lineWidth = s * 0.09; g.beginPath(); g.moveTo(x, z + s * 0.6); g.arc(x, z + s * 0.6, s * 1.2, Math.PI * 1.22, Math.PI * 1.78); g.closePath(); g.fill(); g.stroke(); for (let i = 1; i < 5; i++) { const a = Math.PI * (1.22 + i * 0.112); g.beginPath(); g.moveTo(x, z + s * 0.6); g.lineTo(x + Math.cos(a) * s * 1.2, z + s * 0.6 + Math.sin(a) * s * 1.2); g.stroke(); } },
  oysters(g, x, z, s) { const egg = (rx, rz, c, dx = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx, z, rx, rz, -0.4, 0, 7); g.fill(); }; egg(s, s * 0.72, '#57534c'); egg(s * 0.74, s * 0.5, '#e9e4f0'); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + s * 0.2, z, s * 0.2, 0, 7); g.fill(); },
  lobster(g, x, z, s) { g.strokeStyle = g.fillStyle = '#8f1d14'; g.lineWidth = s * 0.14; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(x, z - s * 0.2); g.lineTo(x + e * s * 0.6, z - s * 0.6); g.stroke(); g.beginPath(); g.ellipse(x + e * s * 0.68, z - s * 0.8, s * 0.24, s * 0.38, e * 0.5, 0, 7); g.fill(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, z + i * s * 0.2); g.lineTo(x + e * s * 0.66, z + i * s * 0.34); g.stroke(); } } g.beginPath(); g.ellipse(x, z + s * 0.15, s * 0.34, s * 0.7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x, z + s * 0.7); g.lineTo(x + s * 0.44, z + s * 1.1); g.lineTo(x - s * 0.44, z + s * 1.1); g.closePath(); g.fill(); },
  urchins(g, x, z, s) { g.strokeStyle = '#3b1660'; g.lineWidth = s * 0.12; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(x, z); g.lineTo(x + Math.cos(a) * s, z + Math.sin(a) * s); g.stroke(); } g.fillStyle = '#5e2a8e'; g.beginPath(); g.arc(x, z, s * 0.52, 0, 7); g.fill(); },
  shrimp(g, x, z, s) { g.strokeStyle = '#d6405e'; g.lineWidth = s * 0.46; g.beginPath(); g.arc(x, z, s * 0.62, Math.PI * 0.85, Math.PI * 2.2); g.stroke(); g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(x - s * 0.62, z + s * 0.3); g.quadraticCurveTo(x - s * 1.3, z - s * 0.4, x - s * 0.5, z - s); g.stroke(); g.fillStyle = C.ink; g.beginPath(); g.arc(x - s * 0.62, z + s * 0.12, s * 0.12, 0, 7); g.fill(); },
  tuna(g, x, z, s) { g.fillStyle = '#10244e'; g.beginPath(); g.ellipse(x, z, s, s * 0.46, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + s * 0.8, z); g.lineTo(x + s * 1.45, z - s * 0.55); g.lineTo(x + s * 1.45, z + s * 0.55); g.closePath(); g.fill(); g.fillStyle = '#dbe6f0'; g.beginPath(); g.ellipse(x - s * 0.08, z + s * 0.17, s * 0.7, s * 0.18, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x - s * 0.6, z - s * 0.08, s * 0.1, 0, 7); g.fill(); },
  crab(g, x, z, s) { g.strokeStyle = g.fillStyle = '#b3261e'; g.lineWidth = s * 0.14; for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, z + i * s * 0.12); g.lineTo(x + e * s * 0.8, z - s * 0.2 + i * s * 0.34); g.lineTo(x + e * s * 1.05, z + i * s * 0.42); g.stroke(); } g.beginPath(); g.moveTo(x, z); g.lineTo(x + e * s * 0.55, z - s * 0.65); g.stroke(); g.beginPath(); g.arc(x + e * s * 0.6, z - s * 0.74, s * 0.24, 0, 7); g.fill(); } g.beginPath(); g.ellipse(x, z + s * 0.1, s * 0.66, s * 0.46, 0, 0, 7); g.fill(); },
};

export function drawWalk(k = 0.11) {
  const [x0, z0, x1, z1] = LONG, cv = document.createElement('canvas'); cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((z1 - z0) * k);
  const g = cv.getContext('2d'); g.scale(k, k); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
  const line = (ax, az, bx, bz, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke(); };
  const disc = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  g.fillStyle = C.lake; g.fillRect(x0, z0, x1 - x0, z1 - z0);
  // each stretch in its own colour, with what lives in it
  const HALF = 1300;
  for (const R of REACHES) {
    const a = reachX(R.to), b = reachX(R.from); g.fillStyle = R.chart; g.fillRect(a, WALK.z - HALF, b - a, HALF * 2);
    const many = Math.round((R.to - R.from) * 2.4);
    for (let i = 0; i < many; i++) for (const side of [-1, 1]) { const x = a + (b - a) * (i + 0.5 + side * 0.18) / many, z = WALK.z + side * (700 + ((i * 5 + (side > 0 ? 2 : 0)) % 3) * 170); MOTIFS[R.id](g, x, z, 215); }
  }
  // the town and the islands at the very same scale
  g.drawImage(drawChart(k, { bare: true }), CHART[0], CHART[1], CHART[2] - CHART[0], CHART[3] - CHART[1]);
  // the crater at the end, then the planks over everything, a tick at every mile
  disc(CRATER.x, WALK.z, CRATER.outer, '#1d5a78'); disc(CRATER.x, WALK.z, CRATER.rim, '#0c2a47'); disc(CRATER.x, WALK.z, CRATER.floorR, '#04101f');
  line(WALK.x0, WALK.z, WALK.x1, WALK.z, 170, C.ink); line(WALK.x0, WALK.z, WALK.x1, WALK.z, 100, '#e0a56a');
  for (let m = 1; m <= WALK.miles; m++) line(reachX(m), WALK.z - 190, reachX(m), WALK.z + 190, m % 5 ? 45 : 85, C.ink);
  disc(WALK.x1, WALK.z, 210, C.ink); disc(WALK.x1, WALK.z, 130, C.pink);
  // the ruler: twenty miles, marked off
  line(WALK.x0, RULER_Z, WALK.x1, RULER_Z, 60, '#fff4e2');
  for (let m = 0; m <= WALK.miles; m++) line(reachX(m), RULER_Z - (m % 5 ? 110 : 230), reachX(m), RULER_Z, m % 5 ? 45 : 80, '#fff4e2');
  return cv;
}

/** How deep the water is, palest where it is shallow. */
const DEPTHS = [[6, 112, 214, 206], [16, 76, 176, 196], [34, 50, 136, 180], [60, 36, 100, 154], [88, 28, 72, 124], [104, 25, 60, 108], [150, 30, 30, 78], [240, 16, 10, 38]];
function deepColour(d) {
  let i = 1; while (i < DEPTHS.length - 1 && d > DEPTHS[i][0]) i++; const a = DEPTHS[i - 1], b = DEPTHS[i], t = Math.min(1, Math.max(0, (d - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t);
}
/** The same sheet of sea with the water drained off it, near enough: the bed shaded by depth, the lie of it lit from the north-west. */
export function drawBed(k = 0.22) {
  const [x0, z0, x1, z1] = CHART, W2 = Math.round((x1 - x0) * k), H2 = Math.round((z1 - z0) * k), cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
  const g = cv.getContext('2d'), step = 2, w = Math.ceil(W2 / step) + 1, h = Math.ceil(H2 / step) + 1, Y = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) Y[j * w + i] = seabed(x0 + i * step / k, z0 + j * step / k);
  const img = g.createImageData(w - 1, h - 1), D = img.data;
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const y = Y[j * w + i], lit = Math.max(-0.45, Math.min(0.45, (Y[j * w + i] - Y[(j + 1) * w + i + 1]) * 0.035)), c = deepColour(-6 - y), o = (j * (w - 1) + i) * 4, line = Math.floor(y / 20) !== Math.floor(Y[j * w + i + 1] / 20) || Math.floor(y / 20) !== Math.floor(Y[(j + 1) * w + i] / 20) ? 1.16 : 1;
    for (let m = 0; m < 3; m++) D[o + m] = Math.max(0, Math.min(255, c[m] * (1 + lit) * line)); D[o + 3] = 255;
  }
  const small = document.createElement('canvas'); small.width = w - 1; small.height = h - 1; small.getContext('2d').putImageData(img, 0, 0); g.drawImage(small, 0, 0, (w - 1) * step, (h - 1) * step);
  g.scale(k, k); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round';
  const ring = (pts, fill, rim, wd) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.strokeStyle = rim; g.lineWidth = wd; g.stroke(); g.fillStyle = fill; g.fill(); };
  ring(Array.from({ length: 140 }, (_, i) => shoreAt(i / 140 * Math.PI * 2)), '#b9a98a', C.sand, 30);
  for (const I of ISLES) ring(Array.from({ length: 90 }, (_, i) => { const a = i / 90 * Math.PI * 2, r = isleRadius(I, a); return [I.x + Math.cos(a) * r, I.z + Math.sin(a) * r]; }), '#b9a98a', C.sand, 30);
  for (const S of LANDS) ring(Array.from({ length: 90 }, (_, i) => { const a = i / 90 * Math.PI * 2, r = isleRadius(S, a); return [S.x + Math.cos(a) * r, S.z + Math.sin(a) * r]; }), '#b9a98a', C.sand, 30);
  for (const [px, pz, r] of BRINE.pools) { g.fillStyle = '#8fe0c0'; g.beginPath(); g.arc(BRINE.x + px, BRINE.z + pz, r * 0.8, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(16,44,70,.85)'; g.beginPath(); g.arc(CAVE.x, CAVE.z, 62, 0, 7); g.fill();
  const label = (t, x, z, size, c, font = 'Bungee') => { size *= GROWN; g.font = `${font === 'Bungee' ? 400 : 700} ${size}px ${font}, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * 0.28; g.strokeStyle = C.ink; g.strokeText(t, x, z); g.fillStyle = c; g.fillText(t, x, z); };
  label('Candy Reef', -900, 1130, 100, '#ffd0dc'); label('11 m', -900, 1230, 76, '#cfeff0', 'Barlow Condensed');
  label('Long Crack', 1190, 560, 100, '#d9c0ff'); label('226 m', 1200, 660, 76, '#cfeff0', 'Barlow Condensed');
  label('Drowned Sisters', 40, 1760, 100, '#cfd8ff'); label('20 m at the top', 40, 1852, 70, '#cfeff0', 'Barlow Condensed');
  label('Mirror Pools', BRINE.x, BRINE.z - 320, 100, '#baf5dc'); label('100 m', BRINE.x, BRINE.z - 220, 76, '#cfeff0', 'Barlow Condensed');
  label('Cave', CAVE.x, CAVE.z + 130, 92, '#8ff0ff'); label('Windy Palms', 30, -40, 130, '#fff4e2');
  for (const I of ISLES) label(I.name, I.x, I.z, 92, '#fff4e2');
  for (const P of PLACES) { if (P.kind === 'island') { const S = LANDS.find((l) => l.id === P.id); label(P.name, S.x, S.z, 92, '#fff4e2'); } else if (P.kind === 'deep') label(P.name, P.x, P.z, 92, '#baf5dc'); }
  return cv;
}
