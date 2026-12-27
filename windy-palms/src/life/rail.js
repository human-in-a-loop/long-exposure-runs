// The trains and the tunnel, drawn. Silver cars with a band in the line's colour: two closed ones, and behind them an open
// back deck where you stand. The tunnel is glass with a lit rib every few metres, so the sea can be watched from inside it.
import { Mesh, Group, ShaderMaterial, GLSL3, DoubleSide } from '../../vendor/three.min.js';
import { G } from '../render/globals.js';
import { HEAD } from '../render/glsl.js';
import { Shape, shapeMaterial, LAMP, GLASS, CHROME, DARK } from './shape.js';
import { ink, inkWidth } from './letters.js';
import { Soup, sheetMesh } from './floor.js';
import { LINES, TRACKS, pointAt } from '../world/rail.js';
import { TAU } from '../core/math.js';

const SILVER = { c: 0xc3cbd4, gloss: 0.82 }, ROOF = { c: 0x848d99, gloss: 0.5 }, SEAT = { c: 0x2f3b52, gloss: 0.2 };

/** One closed car from z0 to z1. front: it leads, with a windscreen, lamps and the name of the line. */
function car(s, L, z0, z1, front) {
  const paint = { c: L.color, gloss: 0.6 }, nose = front ? z1 - 0.9 : z1;
  s.with(SILVER, () => s.body([[z0, 1.42, 0, 2.75, 1.34], [z0 + 0.35, 1.5, 0, 2.9, 1.42], [nose, 1.5, 0, 2.9, 1.42], ...(front ? [[z1, 1.3, 0.1, 2.55, 1.15]] : [])], { r: 0.28 }));
  s.with(ROOF, () => { s.box(-1.15, 2.88, z0 + 1, 1.15, 3.04, nose - 1); for (let z = z0 + 3; z < nose - 2; z += 4) s.box(-0.6, 3, z, 0.6, 3.22, z + 1.8); });
  for (const e of [-1, 1]) {
    s.with(paint, () => { s.box(e * 1.5 - 0.02, 0.62, z0 + 0.3, e * 1.5 + 0.02, 1.02, nose); s.box(e * 1.46 - 0.02, 2.55, z0 + 0.4, e * 1.46 + 0.02, 2.68, nose); });
    const doors = [z0 + 3.1, z1 - 4.4];
    for (let z = z0 + 0.7; z + 1.2 < nose - 0.2; z += 1.55) if (!doors.some((d) => z + 1.25 > d - 0.75 && z - 0.05 < d + 0.75)) s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => s.box(e * 1.505 - 0.02, 1.28, z, e * 1.505 + 0.02, 2.3, z + 1.2));
    for (const d of doors) { s.with(DARK, () => s.box(e * 1.5 - 0.015, 0.08, d - 0.7, e * 1.5 + 0.015, 2.42, d + 0.7)); for (const h of [-0.66, 0.05]) { s.with(CHROME, () => s.box(e * 1.515 - 0.012, 0.12, d + h, e * 1.515 + 0.012, 2.36, d + h + 0.61)); s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => s.box(e * 1.532 - 0.012, 1.15, d + h + 0.1, e * 1.532 + 0.012, 2.2, d + h + 0.51)); } }
  }
  bogies(s, z0, z1);
  if (!front) return;
  s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => s.box(-1.05, 1.25, z1 - 0.06, 1.05, 2.12, z1 + 0.02));
  s.with({ c: 0xfff6d8, lamp: LAMP.ALWAYS }, () => { for (const e of [-0.82, 0.82]) s.box(e - 0.2, 0.42, z1, e + 0.2, 0.66, z1 + 0.06); });
  // the name of the line over the windscreen
  s.with(paint, () => s.box(-1.0, 2.17, z1 - 0.03, 1.0, 2.52, z1 + 0.04));
  s.with({ c: 0xffffff, lamp: LAMP.ALWAYS }, () => {
    const word = L.id.toUpperCase(), size = 0.26 / 7, w = inkWidth(word) * size;
    ink(word, (u0, u1, v0, v1) => { const x0 = -w / 2 + u0 * size, x1 = -w / 2 + u1 * size, top = 2.475 - v0 * size, low = 2.475 - v1 * size; s.quad([x0, low, z1 + 0.05], [x1, low, z1 + 0.05], [x1, top, z1 + 0.05], [x0, top, z1 + 0.05]); });
  });
}
function bogies(s, z0, z1) {
  for (const z of [z0 + 2.4, z1 - 2.4]) { s.with(DARK, () => s.box(-1.1, -0.45, z - 1.3, 1.1, -0.02, z + 1.3)); s.with({ c: 0x454b56, gloss: 0.5 }, () => { for (const e of [-0.72, 0.72]) for (const d of [-0.75, 0.75]) s.at(e, -0.42, z + d, { roll: Math.PI / 2 }, () => s.cyl(-0.09, 0.09, 0.3, 0.3, 12)); }); }
}
/** The open deck you ride on, about the middle of which everything else is measured. */
function deck(s, L) {
  const paint = { c: L.color, gloss: 0.6 };
  s.with({ c: 0x565c66, gloss: 0.2 }, () => s.box(-1.6, -0.3, -6, 1.6, 0, 6));
  s.with(paint, () => { for (const e of [-1, 1]) s.box(e * 1.6 - 0.04, -0.3, -6, e * 1.6 + 0.04, -0.02, 6); s.box(-1.6, -0.3, -6.04, 1.6, -0.02, -6); });
  s.with({ c: 0xf2c230, gloss: 0.4 }, () => { for (const e of [-1.45, 1.45]) s.box(e - 0.07, 0, -5.9, e + 0.07, 0.012, 5.9); });
  // rails with gaps in the middle of each side, where one steps on and off
  s.with(CHROME, () => { for (const e of [-1.55, 1.55]) for (const [a, b] of [[-5.9, -1.4], [1.4, 5.9]]) { for (let z = a; z <= b + 0.01; z += (b - a) / 3) s.box(e - 0.03, 0, z - 0.03, e + 0.03, 1.02, z + 0.03); s.box(e - 0.045, 1.0, a, e + 0.045, 1.09, b); s.box(e - 0.02, 0.55, a, e + 0.02, 0.6, b); }
    for (let x = -1.55; x <= 1.56; x += 0.775) s.box(x - 0.03, 0, -5.93, x + 0.03, 1.02, -5.87); s.box(-1.57, 1.0, -5.95, 1.57, 1.09, -5.85); });
  s.with(SEAT, () => { for (const e of [-1.2, 1.2]) { s.box(e - 0.28, 0.42, -4.6, e + 0.28, 0.52, -2.2); s.box(e + Math.sign(e) * 0.24 - 0.04, 0.5, -4.6, e + Math.sign(e) * 0.24 + 0.04, 1.0, -2.2); s.box(e - 0.2, 0, -4.3, e + 0.2, 0.42, -4.1); s.box(e - 0.2, 0, -2.7, e + 0.2, 0.42, -2.5); } });
  s.with({ c: 0xff4438, lamp: LAMP.ALWAYS }, () => { for (const e of [-1.3, 1.3]) s.box(e - 0.14, -0.22, -6.08, e + 0.14, -0.06, -6.03); });
  bogies(s, -6, 6);
}
export function model(L) {
  const s = new Shape({ gloss: 0.6 }); deck(s, L); car(s, L, 6.5, 20.5, false); car(s, L, 21, 35, true);
  s.with(DARK, () => { s.box(-0.3, -0.25, 6, 0.3, 0, 6.5); s.box(-0.8, 0, 20.5, 0.8, 2.4, 21); });
  return s;
}

/** The tunnel of one line: the stretch of its track that goes below the platforms' level. */
export function tunnel(line) {
  const L = LINES[line], T = TRACKS[line], steel = new Soup(), pane = [], N = 14, R = 4.6, q = {}; if (!L.deep) return null;
  const ring = (s, r, lift = 1.8) => { const p = pointAt(T, s, q), nx = -p.tz, nz = p.tx, l = Math.hypot(nx, nz) || 1; return Array.from({ length: N }, (_, i) => { const a = i / N * TAU; return [p.x + nx / l * Math.cos(a) * r, p.y + lift + Math.sin(a) * r, p.z + nz / l * Math.cos(a) * r]; }); };
  let a = 0; while (a < T.length && pointAt(T, a, q).y > -0.05) a += 4; let b = T.length; while (b > 0 && pointAt(T, b, q).y > -0.05) b -= 4;
  const STEP = 6, n = Math.ceil((b - a) / STEP);
  for (let i = 0; i < n; i++) {
    const s0 = a + (b - a) * i / n, s1 = a + (b - a) * (i + 1) / n, A = ring(s0, R), B = ring(s1, R);
    for (let j = 0; j < N; j++) { const k = (j + 1) % N; if (j >= 9 && j <= 11) steel.put(flat([A[j], A[k], B[k], B[j]], 0x3a4452), 0, 0, 0); else pane.push([[A[j], [1, 0.5]], [A[k], [1, 0.5]], [B[k], [1, 0.5]]], [[A[j], [1, 0.5]], [B[k], [1, 0.5]], [B[j], [1, 0.5]]]); }
    // a floor to run on, and the two rails
    const f0 = ring(s0, 1, 0), f1 = ring(s1, 1, 0), across = (f, k, y) => { const c = f[0], d = f[N / 2], mx = (c[0] + d[0]) / 2, mz = (c[2] + d[2]) / 2; return [mx + (c[0] - d[0]) / 2 * k, c[1] + y, mz + (c[2] - d[2]) / 2 * k]; };
    steel.put(flat([across(f0, -2.6, -0.4), across(f0, 2.6, -0.4), across(f1, 2.6, -0.4), across(f1, -2.6, -0.4)], 0x2b313c), 0, 0, 0);
    for (const k of [-0.72, 0.72]) steel.put(flat([across(f0, k - 0.07, -0.12), across(f0, k + 0.07, -0.12), across(f1, k + 0.07, -0.12), across(f1, k - 0.07, -0.12)], 0xd8dde2), 0, 0, 0);
  }
  // ribs, every other one carrying a light in the line's colour; a thick frame at each mouth
  for (let i = 0; i <= n; i += 2) {
    const s0 = a + (b - a) * i / n, end = i === 0 || i >= n - 1, w = end ? 2.4 : 0.45, lit = i % 4 === 0 || end;
    const A = ring(s0, R + (end ? 0.9 : 0.12)), B = ring(Math.min(b, s0 + w), R + (end ? 0.9 : 0.12)), C = ring(s0, R - 0.18), D = ring(Math.min(b, s0 + w), R - 0.18);
    for (let j = 0; j < N; j++) { const k = (j + 1) % N; if (j >= 9 && j <= 11) continue;
      steel.put(flat([A[j], B[j], B[k], A[k]], end ? L.color : 0x6d7885), 0, 0, 0); steel.put(flat([C[j], C[k], D[k], D[j]], lit ? (i % 8 === 0 ? 0xfff2c8 : L.color) : 0x55606e, lit), 0, 0, 0); steel.put(flat([A[j], A[k], C[k], C[j]], end ? L.color : 0x6d7885), 0, 0, 0); }
  }
  return { steel, pane, a, b };
}
/** Four corners as something Soup.put understands; lit ones shine by themselves. */
const flat = ([a, b, c, d], col, lit) => ({ t: [{ p: [a, b, c], S: { c: col, lamp: lit ? 1 : 0 } }, { p: [a, c, d], S: { c: col, lamp: lit ? 1 : 0 } }] });

// the steelwork: daylight above the water, the tunnel's own lamps below it
const VERT = /* glsl */`precision highp float; precision highp int; in vec4 dye; out vec3 vP, vN, vCol; out float vGlow;
void main() { vP = position; vN = normal; vCol = pow(dye.rgb, vec3(2.2)); vGlow = dye.a > .93 ? 1. : 0.; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const FRAG = HEAD + /* glsl */`in vec3 vP, vN, vCol; in float vGlow; out vec4 outCol;
void main() {
  vec3 n = normalize(vN), V = normalize(uEye - vP); if (dot(n, V) < 0.) n = -n;
  float dark = smoothstep(-6., -20., vP.y), l = length(vP - uEye);
  vec3 above = uAmbSky * (.62 + .3 * n.y) + uSunCol * .3 * max(dot(n, uSunDir), 0.), inside = vec3(.2, .28, .36) * (.6 + .4 * n.y);
  vec3 c = vCol * mix(above, inside, dark) + vCol * vGlow * 1.6;
  if (uEye.y < -6.15) c = mix(c, deepCol(uEye.y), (1. - exp(-l * .004 * uMurk)) * (1. - .7 * vGlow));
  outCol = vec4(tone(c), 1.);
}`;

export class RailView {
  constructor(scene, material) {
    this.material = material || shapeMaterial({ name: 'train', body: 'if (part.z > 5.5) vEmit = vDye.rgb * .9; else if (part.z > 4.5) vEmit = vec3(1., .78, .45) * uNight * .8;', double: true });
    this.cars = LINES.map((L) => { const g = model(L).geometry(40), m = new Mesh(g, this.material); m.frustumCulled = false; scene?.add(m); return m; });
    this.tube = new Group(); scene?.add(this.tube); this.mouths = [];
  }
  /** Built when somebody first comes near, so that it costs nothing until then. */
  _dig() {
    const lit = new ShaderMaterial({ name: 'tunnel', glslVersion: GLSL3, uniforms: G, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide });
    for (let i = 0; i < LINES.length; i++) {
      const t = tunnel(i); if (!t) continue;
      this.tube.add(t.steel.mesh(lit));
      this.tube.add(sheetMesh(t.pane, 0x9fe4ff, 0.1, 0.35));
    }
  }
  /** Tell the sea where the two mouths of the tunnel are. */
  holes() {
    const T = TRACKS[1], U = [G.uHole0.value, G.uHole1.value];
    [[T.stops[0], 1], [T.stops[1], -1]].forEach(([at, dir], k) => { const a = pointAt(T, at + 70 * dir, {}), b = pointAt(T, at + 260 * dir, {}), l = Math.hypot(b.x - a.x, b.z - a.z); U[k].x = a.x; U[k].y = a.z; U[k].z = (b.x - a.x) / l; U[k].w = (b.z - a.z) / l; });
  }
  /** rail: core/rail.js. eye: the camera. rider: the view being drawn, when it is aboard one, so that train and rider move as one. */
  update(rail, eye, rider) {
    if (!this.holed) { this.holed = true; this.holes(); }
    rail.list.forEach((h, i) => {
      const m = this.cars[i]; m.visible = Math.hypot(h.p[0] - eye.x, h.p[2] - eye.z) < 1400; if (!m.visible) return;
      const on = rider?.mount === h.id, P = on ? rider.p : h.p, t = on ? rider.f : h.t;
      m.position.set(P[0], P[1], P[2]); m.rotation.set(-Math.atan2(t[1], Math.hypot(t[0], t[2])), Math.atan2(t[0], t[2]), 0, 'YXZ');
    });
    if (!this.dug && near(eye)) { this.dug = true; this._dig(); }
    this.tube.visible = near(eye);
  }
}
const MID = (() => { const T = TRACKS[1], a = pointAt(T, T.length / 2, {}); return [a.x, a.z, T.length / 2]; })();
const near = (eye) => Math.hypot(eye.x - MID[0], eye.z - MID[1]) < MID[2] + 900;
